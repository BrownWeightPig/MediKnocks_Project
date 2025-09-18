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

  const handleAddPaymentMethod = async () => {
    if (!cardDetails?.complete) {
      Alert.alert(
        language === 'en' ? 'Incomplete Details' : '정보 미완성',
        language === 'en'
          ? 'Please enter complete card details'
          : '카드 정보를 모두 입력해주세요'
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
          language === 'en' ? 'Error' : '오류',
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
          language === 'en' ? 'Success' : '성공',
          language === 'en'
            ? 'Payment method added successfully'
            : '결제 수단이 성공적으로 추가되었습니다',
          [
            {
              text: 'OK',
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
          language === 'en' ? 'Duplicate Card' : '중복된 카드',
          language === 'en'
            ? 'This card is already saved'
            : '이미 등록된 카드입니다',
          [
            {
              text: 'OK',
              onPress: () => {
                navigation.goBack();
              },
            },
          ]
        );
      } else {
        Alert.alert(
          language === 'en' ? 'Error' : '오류',
          language === 'en'
            ? 'Failed to add payment method'
            : '결제 수단 추가에 실패했습니다'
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
          <Text style={styles.enterCardDetailsText}>Enter Card Details</Text>

          <View style={styles.cardFieldContainer}>
            <CardField
              postalCodeEnabled={false}
              placeholders={{
                number: '4242 4242 4242 4242',
                expiry: 'MM/YY',
                cvc: 'CVC',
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
              <Text style={styles.addCardButtonText}>+ Add Payment Method</Text>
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
  },
  addCardButtonDisabled: {
    opacity: 0.6,
  },
});

export default AddPaymentMethod;