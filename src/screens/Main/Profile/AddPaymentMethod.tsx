import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useStripe, CardField } from '@stripe/stripe-react-native';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useUserContext } from '../../../contexts/UserContext';
import { useAppNavigation } from '../../../libs/navigation';
import axios from 'axios';
import { APP_IP, APP_PORT } from '../../../../App';

const { width: screenWidth } = Dimensions.get('window');

const AddPaymentMethod: React.FC = () => {
  const { createPaymentMethod } = useStripe();
  const { language } = useLanguage();
  const { userInfo, setUserInfo } = useUserContext();
  const { navigation } = useAppNavigation();

  const [cardDetails, setCardDetails] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // 다국어 텍스트
  const texts = {
    en: {
      enterCardDetails: "Enter Card Details",
      cardPlaceholder: "4242 4242 4242 4242",
      expiryPlaceholder: "MM/YY",
      cvcPlaceholder: "CVC",
      addPaymentMethod: "+ Add Payment Method",
      incompleteTitle: "Incomplete Details",
      incompleteMessage: "Please enter complete card details",
      error: "Error",
      success: "Success",
      successMessage: "Payment method added successfully",
      duplicateTitle: "Duplicate Card",
      duplicateMessage: "This card is already saved",
      failedMessage: "Failed to add payment method",
      ok: "OK",
    },
    ko: {
      enterCardDetails: "카드 정보 입력",
      cardPlaceholder: "4242 4242 4242 4242",
      expiryPlaceholder: "MM/YY",
      cvcPlaceholder: "CVC",
      addPaymentMethod: "+ 결제 수단 추가",
      incompleteTitle: "정보 미완성",
      incompleteMessage: "카드 정보를 모두 입력해주세요",
      error: "오류",
      success: "성공",
      successMessage: "결제 수단이 성공적으로 추가되었습니다",
      duplicateTitle: "중복된 카드",
      duplicateMessage: "이미 등록된 카드입니다",
      failedMessage: "결제 수단 추가에 실패했습니다",
      ok: "확인",
    },
    es: {
      enterCardDetails: "Ingrese Detalles de Tarjeta",
      cardPlaceholder: "4242 4242 4242 4242",
      expiryPlaceholder: "MM/AA",
      cvcPlaceholder: "CVC",
      addPaymentMethod: "+ Agregar Método de Pago",
      incompleteTitle: "Detalles Incompletos",
      incompleteMessage: "Por favor ingrese todos los detalles de la tarjeta",
      error: "Error",
      success: "Éxito",
      successMessage: "Método de pago agregado exitosamente",
      duplicateTitle: "Tarjeta Duplicada",
      duplicateMessage: "Esta tarjeta ya está guardada",
      failedMessage: "Error al agregar método de pago",
      ok: "OK",
    },
    jp: {
      enterCardDetails: "カード情報を入力",
      cardPlaceholder: "4242 4242 4242 4242",
      expiryPlaceholder: "MM/YY",
      cvcPlaceholder: "CVC",
      addPaymentMethod: "+ 支払い方法を追加",
      incompleteTitle: "不完全な詳細",
      incompleteMessage: "カード情報をすべて入力してください",
      error: "エラー",
      success: "成功",
      successMessage: "支払い方法が正常に追加されました",
      duplicateTitle: "重複したカード",
      duplicateMessage: "このカードはすでに保存されています",
      failedMessage: "支払い方法の追加に失敗しました",
      ok: "OK",
    },
  };

  const currentTexts = texts[language] || texts.en;

  const handleAddPaymentMethod = async () => {
    if (!cardDetails?.complete) {
      Alert.alert(
        currentTexts.incompleteTitle,
        currentTexts.incompleteMessage
      );
      return;
    }

    setLoading(true);

    try {
      const billingDetails = {
        email: userInfo.email,
        name: `${userInfo.firstName} ${userInfo.lastName}`,
        phone: userInfo.phoneNumber || '',
        address: {
          line1: userInfo.address || '1459 Circle Drive',
          city: userInfo.city || 'Houston',
          state: userInfo.state || 'TX',
          country: 'US',
          postalCode: userInfo.zipCode || '77063',
        },
      };

      // Create payment method using CardField
      const { paymentMethod, error } = await createPaymentMethod({
        paymentMethodType: 'Card',
        paymentMethodData: {
          billingDetails,
        },
      });

      if (error) {
        Alert.alert(
          currentTexts.error,
          error.message
        );
        setLoading(false);
        return;
      }

      if (paymentMethod) {
        // Send payment method to backend
        const saveResponse = await axios.post(
          `http://${APP_IP}:${APP_PORT}/PaymentSave/save-payment-method`,
          {
            email: userInfo.email,
            paymentMethodId: paymentMethod.id,
            userInfo: {
              name: `${userInfo.firstName} ${userInfo.lastName}`,
              phone: userInfo.phoneNumber || '',
              address: userInfo.address || '',
              city: userInfo.city || '',
              postalCode: userInfo.zipCode || '',
            },
            language: language,
          },
          {
            headers: {
              'Content-Type': 'application/json',
            },
          }
        );

        if (saveResponse.data.customerId) {
          setUserInfo(prev => ({ ...prev, stripeCustomerId: saveResponse.data.customerId }));
        }

        Alert.alert(
          currentTexts.success,
          currentTexts.successMessage,
          [
            {
              text: currentTexts.ok,
              onPress: () => {
                navigation.goBack();
              },
            },
          ]
        );
      }
    } catch (error: any) {
      if (error.response?.status === 409) {
        Alert.alert(
          currentTexts.duplicateTitle,
          currentTexts.duplicateMessage,
          [
            {
              text: currentTexts.ok,
              onPress: () => {
                navigation.goBack();
              },
            },
          ]
        );
      } else {
        Alert.alert(
          currentTexts.error,
          currentTexts.failedMessage
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.cardDetailsContainer}>
          <Text style={styles.enterCardDetailsText}>{currentTexts.enterCardDetails}</Text>

          <View style={styles.cardFieldContainer}>
            <CardField
              postalCodeEnabled={false}
              placeholders={{
                number: currentTexts.cardPlaceholder,
                expiry: currentTexts.expiryPlaceholder,
                cvc: currentTexts.cvcPlaceholder,
              }}
              cardStyle={{
                backgroundColor: '#FFFFFF',
                textColor: '#2F3637',
                placeholderColor: '#C0C0C0',
                borderWidth: 0,
                fontSize: 16,
                fontFamily: 'Figtree-Regular',
              }}
              style={styles.cardField}
              onCardChange={(cardDetails) => {
                setCardDetails(cardDetails);
              }}
            />
          </View>
        </View>

        <View style={styles.bottomContainer}>
          <TouchableOpacity
            style={[styles.addCardButton, loading && styles.addCardButtonDisabled]}
            onPress={handleAddPaymentMethod}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.addCardButtonText}>{currentTexts.addPaymentMethod}</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  cardDetailsContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 25,
  },
  enterCardDetailsText: {
    fontSize: 16,
    color: '#2F3637',
    fontFamily: 'Figtree-Regular',
    marginBottom: 20,
    lineHeight: 20,
  },
  cardFieldContainer: {
    borderWidth: 2,
    borderColor: '#E7E7E7',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  cardField: {
    width: '100%',
    height: 40,
  },
  bottomContainer: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
  },
  addCardButton: {
    backgroundColor: '#01B6CD',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  addCardButtonText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontFamily: 'Figtree-Regular',
    lineHeight: 24,
  },
  addCardButtonDisabled: {
    opacity: 0.6,
  },
});

export default AddPaymentMethod;