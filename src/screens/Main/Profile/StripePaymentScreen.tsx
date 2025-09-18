// Stripe 결제 관리 화면
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  TextInput,
  BackHandler,
} from "react-native";
import {
  StripeProvider,
  CardField,
  useStripe,
  CardFieldInput,
} from "@stripe/stripe-react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useUserContext } from "../../../contexts/UserContext";
import { useFocusEffect } from "@react-navigation/native";
import { useAppNavigation, Routes } from "../../../libs/navigation";
import axios from "axios";
import { APP_IP, APP_PORT } from "../../../../App";

interface PaymentMethod {
  id: string;
  type: 'card';
  card?: {
    brand: string;
    last4: string;
    exp_month: number;
    exp_year: number;
  };
  created: number;
  is_default?: boolean;
  allow_redisplay?: 'always' | 'limited' | 'unspecified';
  saved_by?: string;
  saved_at?: string;
  user_name?: string;
}


const StripePaymentScreen: React.FC = () => {
  const { language } = useLanguage();
  const { createPaymentMethod } = useStripe();
  const { userInfo, setUserInfo } = useUserContext();
  const { navigation } = useAppNavigation();

  const [loading, setLoading] = useState(false);
  const [cardDetails, setCardDetails] = useState<CardFieldInput.Details>();
  const [savedCards, setSavedCards] = useState<PaymentMethod[]>([]);
  const [loadingCards, setLoadingCards] = useState(true);
  const [showAddCard, setShowAddCard] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [customerId, setCustomerId] = useState<string | null>((userInfo as any).stripeCustomerId || null);

  // 안드로이드 하드웨어 백 버튼 처리
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        navigation.goBack();
        return true; // Prevent default behavior
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);

      return () => {
        subscription.remove();
      };
    }, [navigation])
  );



  // 새 결제 수단 생성 및 저장
  const handlePaymentMethodCreation = async () => {
    if (!cardDetails?.complete) {
      Alert.alert(
        language === "en" ? "Incomplete Details" : "정보 미완성",
        language === "en"
          ? "Please fill in all card details"
          : "모든 카드 정보를 입력해주세요"
      );
      return;
    }

    setLoading(true);
    try {
      const billingDetails = {
        email: userInfo.email,
        phone: userInfo.phoneNumber || "+1234567890",
        address: {
          city: userInfo.city || "Houston",
          country: "US",
          line1: userInfo.address || "1459 Circle Drive",
          postalCode: "77063",
        },
      };

      const { paymentMethod, error } = await createPaymentMethod({
        paymentMethodType: "Card",
        paymentMethodData: {
          billingDetails,
        },
      });

      if (error) {
        Alert.alert(
          language === "en" ? "Error" : "오류",
          error.message
        );
      } else if (paymentMethod) {
        try {
          const saveResponse = await axios.post(
            `http://${APP_IP}:${APP_PORT}/PaymentSave/save-payment-method`,
            {
              email: userInfo.email,
              paymentMethodId: paymentMethod.id,
              userInfo: {
                name: `${userInfo.firstName} ${userInfo.lastName}`,
                phone: userInfo.phoneNumber,
                address: userInfo.address,
                city: userInfo.city,
                postalCode: userInfo.zipCode,
              },
              language: language,
            },
            {
              headers: {
                "Content-Type": "application/json",
              },
            }
          );

          if (saveResponse.data.customerId) {
            setCustomerId(saveResponse.data.customerId);
            setUserInfo(prev => ({ ...prev, stripeCustomerId: saveResponse.data.customerId }));
          }

          Alert.alert(
            language === "en" ? "Success" : "성공",
            language === "en"
              ? "Payment method added successfully"
              : "결제 수단이 성공적으로 추가되었습니다",
            [
              {
                text: "OK",
                onPress: async () => {
                  await fetchSavedCards();
                  setShowAddCard(false);
                  setCardDetails(undefined);
                },
              },
            ]
          );
        } catch (error: any) {
          if (error.response?.status === 409) {
            const errorData = error.response.data;
            Alert.alert(
              language === "en" ? "Duplicate Card" : "중복된 카드",
              errorData.error || (
                language === "en" 
                  ? "This card is already saved" 
                  : "이미 등록된 카드입니다"
              ),
              [
                {
                  text: "OK",
                  onPress: () => {
                    setShowAddCard(false);
                    setCardDetails(undefined);
                  },
                },
              ]
            );
          } else {
            Alert.alert(
              language === "en" ? "Error" : "오류",
              error.response?.data?.error || (
                language === "en"
                  ? "Failed to save payment method"
                  : "결제 수단 저장에 실패했습니다"
              )
            );
          }
        }
      }
    } catch (err) {
      Alert.alert(
        language === "en" ? "Error" : "오류",
        language === "en"
          ? "An unexpected error occurred"
          : "예기치 않은 오류가 발생했습니다"
      );
    } finally {
      setLoading(false);
    }
  };

  // 저장된 결제 수단 가져오기
  const fetchSavedCards = useCallback(async () => {
    try {
      const response = await axios.get(
        `http://${APP_IP}:${APP_PORT}/PaymentSave/get-payment-methods`,
        {
          params: { email: userInfo.email },
        }
      );
      const { paymentMethods, customerId: responseCustomerId } = response.data;
      setSavedCards(paymentMethods || []);
      
      if (responseCustomerId && responseCustomerId !== customerId) {
        setCustomerId(responseCustomerId);
        setUserInfo(prev => ({ ...prev, stripeCustomerId: responseCustomerId }));
      }
    } catch (error: any) {
      console.error("Failed to fetch saved cards:", error);
      
      if (error.response?.status === 404) {
        console.log("Payment methods endpoint not implemented yet");
        setSavedCards([]);
      } else if (error.response?.status === 400) {
        console.error("Email is required for fetching payment methods");
      } else {
        if (!refreshing) {
          Alert.alert(
            language === "en" ? "Error" : "오류",
            language === "en" 
              ? "Failed to load saved cards" 
              : "저장된 카드를 불러올 수 없습니다"
          );
        }
      }
    } finally {
      setLoadingCards(false);
      setRefreshing(false);
    }
  }, [userInfo.email, language, customerId, refreshing, setUserInfo]);


  const handleDeleteCard = async (paymentMethodId: string) => {
    Alert.alert(
      language === "en" ? "Delete Card" : "카드 삭제",
      language === "en"
        ? "Are you sure you want to delete this card?"
        : "이 카드를 삭제하시겠습니까?",
      [
        {
          text: language === "en" ? "Cancel" : "취소",
          style: "cancel",
        },
        {
          text: language === "en" ? "Delete" : "삭제",
          style: "destructive",
          onPress: async () => {
            try {
              await axios.post(
                `http://${APP_IP}:${APP_PORT}/PaymentSave/delete-payment-method`,
                {
                  email: userInfo.email,
                  paymentMethodId,
                },
                {
                  headers: {
                    "Content-Type": "application/json",
                  },
                }
              );
              Alert.alert(
                language === "en" ? "Success" : "성공",
                language === "en"
                  ? "Card deleted successfully"
                  : "카드가 성공적으로 삭제되었습니다"
              );
              await fetchSavedCards();
            } catch (error) {
              Alert.alert(
                language === "en" ? "Error" : "오류",
                language === "en"
                  ? "Failed to delete card"
                  : "카드 삭제에 실패했습니다"
              );
            }
          },
        },
      ]
    );
  };

  // 기본 결제 수단으로 설정
  const setDefaultCard = async (paymentMethodId: string) => {
    try {
      await axios.post(
        `http://${APP_IP}:${APP_PORT}/PaymentSave/set-default-payment-method`,
        {
          email: userInfo.email,
          paymentMethodId,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
      Alert.alert(
        language === "en" ? "Success" : "성공",
        language === "en"
          ? "Default payment method updated"
          : "기본 결제 수단이 변경되었습니다"
      );
      await fetchSavedCards();
    } catch (error) {
      Alert.alert(
        language === "en" ? "Error" : "오류",
        language === "en"
          ? "Failed to update default payment method"
          : "기본 결제 수단 변경에 실패했습니다"
      );
    }
  };

  // 화면 포커스 시 카드 새로고침
  useFocusEffect(
    useCallback(() => {
      setLoadingCards(true);
      fetchSavedCards();
      return () => {
        setShowAddCard(false);
        setCardDetails(undefined);
      };
    }, [fetchSavedCards, customerId])
  );

  // 당기기 새로고침 기능
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchSavedCards();
  }, [fetchSavedCards, customerId]);



  const renderCard = ({ item }: { item: PaymentMethod }) => (
    <View style={styles.cardItem}>
      <View style={styles.cardInfo}>
        {item.card && (
          <>
            <View style={styles.cardBrandRow}>
              <Image
                source={require('../../../assets/CardIcon.png')}
                style={styles.cardIcon}
              />
              <Text style={styles.cardBrand}>
                {item.card.brand.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.cardNumber}>•••• {item.card.last4}</Text>
            <Text style={styles.cardExpiry}>
              {String(item.card.exp_month).padStart(2, '0')}/{item.card.exp_year}
            </Text>
          </>
        )}
      </View>
      <View style={styles.cardActions}>
        {!item.is_default && (
          <TouchableOpacity
            style={styles.setDefaultButton}
            onPress={() => setDefaultCard(item.id)}
          >
            <Text style={styles.setDefaultButtonText}>
              {currentTexts.setDefault}
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDeleteCard(item.id)}
        >
          <Text style={styles.deleteButtonText}>{currentTexts.delete}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // 다국어 텍스트
  const texts = {
    en: {
      title: "Payment Information",
      subtitle: "Enter your card details",
      cardNumber: "Card Number",
      expiryDate: "MM/YY",
      cvc: "CVC",
      postalCode: "Postal Code",
      saveCard: "Save this card for future payments",
      submitButton: "Add Payment Method",
      secureText: "Your payment info is stored securely",
      savedCards: "Saved Payment Methods",
      noCards: "No saved payment methods",
      addNewCard: "+ Add Payment Method",
      cancel: "Cancel",
      delete: "Delete",
      setDefault: "Set Default",
    },
    ko: {
      title: "결제 정보",
      subtitle: "카드 정보를 입력하세요",
      cardNumber: "카드 번호",
      expiryDate: "MM/YY",
      cvc: "CVC",
      postalCode: "우편번호",
      saveCard: "향후 결제를 위해 이 카드 저장",
      submitButton: "결제 수단 추가",
      secureText: "결제 정보는 안전하게 저장됩니다",
      savedCards: "저장된 결제 수단",
      noCards: "저장된 결제 수단이 없습니다",
      addNewCard: "+ 결제 수단 추가",
      cancel: "취소",
      delete: "삭제",
      setDefault: "기본 설정",
    },
    es: {
      title: "Información de Pago",
      subtitle: "Ingrese los detalles de su tarjeta",
      cardNumber: "Número de Tarjeta",
      expiryDate: "MM/AA",
      cvc: "CVC",
      postalCode: "Código Postal",
      saveCard: "Guardar esta tarjeta para pagos futuros",
      submitButton: "Agregar Método de Pago",
      secureText: "Su información de pago se almacena de forma segura",
      savedCards: "Métodos de Pago Guardados",
      noCards: "No hay métodos de pago guardados",
      addNewCard: "+ Agregar Método de Pago",
      cancel: "Cancelar",
      delete: "Eliminar",
      setDefault: "Predeterminado",
    },
    jp: {
      title: "支払い情報",
      subtitle: "カード情報を入力してください",
      cardNumber: "カード番号",
      expiryDate: "MM/YY",
      cvc: "CVC",
      postalCode: "郵便番号",
      saveCard: "今後の支払いのためにこのカードを保存",
      submitButton: "支払い方法を追加",
      secureText: "お支払い情報は安全に保管されます",
      savedCards: "保存された支払い方法",
      noCards: "保存された支払い方法はありません",
      addNewCard: "+ 支払い方法を追加",
      cancel: "キャンセル",
      delete: "削除",
      setDefault: "デフォルト設定",
    },
  };

  const currentTexts = texts[language] || texts.en;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mainContainer}>
        <KeyboardAwareScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#01B6CD"
            />
          }
        >
          <View style={styles.content}>
          {loadingCards && !refreshing ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#01B6CD" />
            </View>
          ) : (
            <>

              {savedCards.length > 0 ? (
                <View style={styles.section}>
                  <FlatList
                    data={savedCards}
                    renderItem={renderCard}
                    keyExtractor={(item) => item.id}
                    scrollEnabled={false}
                  />
                </View>
              ) : (
                <View style={styles.noCardsContainer}>
                  <Image
                    source={require('../../../assets/NoPaymentIcon.png')}
                    style={styles.noPaymentIcon}
                  />
                  <Text style={styles.noCardsText}>
                    {currentTexts.noCards}
                  </Text>
                </View>
              )}

              {showAddCard && (
                <View style={styles.addCardSection}>
                  <View style={styles.addCardHeader}>
                    <Text style={styles.subtitle}>
                      {currentTexts.subtitle}
                    </Text>
                    <TouchableOpacity onPress={() => {
                      setShowAddCard(false);
                    }}>
                      <Text style={styles.cancelButton}>{currentTexts.cancel}</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.cardContainer}>
                    <CardField
                    postalCodeEnabled={true}
                    placeholders={{
                      number: "4242 4242 4242 4242",
                      postalCode: currentTexts.postalCode,
                    }}
                    cardStyle={{
                      backgroundColor: "#FFFFFF",
                      textColor: "#000000",
                      borderWidth: 1,
                      borderColor: "#E0E0E0",
                      borderRadius: 8,
                    }}
                    style={styles.cardField}
                    onCardChange={(cardDetails) => {
                      console.log("Card details", cardDetails);
                      setCardDetails(cardDetails);
                    }}
                    />
                  </View>

                  <Text style={styles.secureText}>{currentTexts.secureText}</Text>

                  <TouchableOpacity
                    style={[
                      styles.submitButton,
                      (!cardDetails?.complete || loading) && styles.submitButtonDisabled,
                    ]}
                    onPress={handlePaymentMethodCreation}
                    disabled={!cardDetails?.complete || loading}
                  >
                    {loading ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text style={styles.submitButtonText}>
                        {currentTexts.submitButton}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>
      </KeyboardAwareScrollView>

      {!showAddCard && (
        <TouchableOpacity
          style={styles.addCardButton}
          onPress={() => navigation.navigate(Routes.AddPaymentMethod)}
        >
          <Text style={styles.addCardButtonText}>{currentTexts.addNewCard}</Text>
        </TouchableOpacity>
      )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F1F9FC",
  },
  mainContainer: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
    marginBottom: 20,
  },
  cardContainer: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 20,
  },
  cardField: {
    width: "100%",
    height: 50,
  },
  secureText: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    marginBottom: 30,
  },
  submitButton: {
    backgroundColor: "#01B6CD",
    borderRadius: 25,
    padding: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  submitButtonDisabled: {
    backgroundColor: "#B0B0B0",
  },
  submitButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
    marginBottom: 15,
  },
  cardItem: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardInfo: {
    flex: 1,
  },
  cardBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardIcon: {
    width: 24,
    height: 24,
    marginRight: 8,
  },
  cardBrand: {
    fontSize: 16,
    fontFamily: 'Figtree-Regular',
    color: "#2F3637",
    lineHeight: 20,
  },
  cardNumber: {
    fontSize: 16,
    fontFamily: 'Figtree-Regular',
    color: "#2F3637",
    marginBottom: 2,
    lineHeight: 20,
  },
  cardExpiry: {
    fontSize: 12,
    color: "#999",
  },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  defaultBadge: {
    backgroundColor: "#01B6CD",
    color: "white",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: "600",
  },
  setDefaultButton: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  setDefaultButtonText: {
    color: "#01B6CD",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
  deleteButton: {
    width: 50,
    height: 30,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteButtonText: {
    color: "#839699",
    fontSize: 11,
    fontFamily: 'Figtree-Regular',
    lineHeight: 15,
  },
  noCardsContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  noPaymentIcon: {
    width: 57,
    height: 57,
    marginBottom: 20,
  },
  noCardsText: {
    textAlign: "center",
    color: "#999",
    fontSize: 16,
    fontFamily: "Figtree-Regular",
  },
  addCardButton: {
    backgroundColor: "#01B6CD",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginHorizontal: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  addCardButtonText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontFamily: "Figtree-Regular",
    lineHeight: 24,
  },
  addCardSection: {
    marginTop: 20,
  },
  addCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  cancelButton: {
    color: "#FF3B30",
    fontSize: 16,
    fontWeight: "600",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 50,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
  },
});

export default StripePaymentScreen;