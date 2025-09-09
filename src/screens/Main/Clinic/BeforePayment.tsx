// Payment plan selection screen for clinic services
import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, ScrollView, Alert, ActivityIndicator, Dimensions, PixelRatio } from 'react-native';
import { useStripe } from '@stripe/stripe-react-native';
import axios from 'axios';
import { UserContext, UserContextType } from '../../../contexts/UserContext';
import { useAppNavigation, Routes } from '../../../libs/navigation';
import { useLanguage } from '../../../contexts/LanguageContext';
import { APP_IP, AUTH_PORT } from '../../../../App'

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = (size: number) => Math.round(PixelRatio.roundToNearestPixel(size * (SCREEN_WIDTH / 390)));

const BeforePayment: React.FC = () => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [finalPrice, setFinalPrice] = useState<number | null>(null);
  const { userInfo, setUserInfo } = useContext(UserContext) as UserContextType;
  const { navigation } = useAppNavigation();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [loading, setLoading] = useState(false);
  const [paymentSheetEnabled, setPaymentSheetEnabled] = useState(false);
  const { language } = useLanguage();

  // Handle payment option selection
  const handleOptionSelect = (option: string, price: number) => {
    setSelectedOption(option);
    setFinalPrice(price);
  };

  // Fetch payment sheet parameters from server
  const fetchPaymentSheetParams = async () => {
    let endpoint = '/payment-sheet';

    if (selectedOption === '요금5') {
      endpoint = '/payment-sheet-5';
    } else if (selectedOption === '요금10') {
      endpoint = '/payment-sheet-10';
    }

    const fullUrl = `http://${APP_IP}:${AUTH_PORT}${endpoint}`;
    console.log('Attempting to fetch payment sheet params from:', fullUrl);

    try {
      const response = await fetch(fullUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: finalPrice,
          email: userInfo.email,
        }),
      });
      const responseText = await response.text();
      console.log('Raw server response text:', responseText);

      if (!response.ok) {
        let errorMessage = `Server responded with status: ${response.status}.`;
        try {
          const errorData = JSON.parse(responseText);
          errorMessage += ` ${errorData.error || errorData.message || 'No specific error message.'}`;
        } catch (e) {
          errorMessage += ` Could not parse error response as JSON. Raw: ${responseText}`;
        }
        Alert.alert('Error', errorMessage);
        return null;
      }

      const data = JSON.parse(responseText);
      console.log('Server response data:', data);

      if (data.error) {
        Alert.alert('Error', data.error);
        return null;
      }

      const { paymentIntent, ephemeralKey, customer, paymentIntentId } = data;

      setUserInfo((prevUserInfo) => ({
        ...prevUserInfo,
        paymentIntentId: paymentIntentId,
      }));

      return { paymentIntent, ephemeralKey, customer, paymentIntentId };
    } catch (error: any) {
      console.error('Fetch Payment Sheet Params Error:', error);
      let detailedErrorMessage = '결제 정보를 가져오는 데 실패했습니다.';
      if (error.message) {
        detailedErrorMessage += ` (Error: ${error.message})`;
      }
      if (error.toString().includes('Network request failed')) {
        detailedErrorMessage += ' Please check your network connection and server address.';
      }
      Alert.alert('Error', detailedErrorMessage);
      return null;
    }
  };

  // Initialize Stripe payment sheet
  const initialisePaymentSheet = async () => {
    setLoading(true);
    try {
      const params = await fetchPaymentSheetParams();
      if (!params) return;

      const { paymentIntent, ephemeralKey, customer } = params;
      const { error } = await initPaymentSheet({
        customerId: customer,
        customerEphemeralKeySecret: ephemeralKey,
        paymentIntentClientSecret: paymentIntent,
        merchantDisplayName: 'MediKnocks',
        googlePay: { merchantCountryCode: 'US' },
        applePay: { merchantCountryCode: 'US' },
        style: 'automatic',
        returnURL: 'MediKnocks://stripe-redirect',
      });

      if (!error) {
        setPaymentSheetEnabled(true);
      } else {
        console.log(`Error code: ${error}`);
      }
    } catch (error) {
      Alert.alert('Error', '결제 창 초기화에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // Send user data to server after payment
  const sendUserData = async () => {
    try {
      await axios.post(`http://${APP_IP}:${AUTH_PORT}/MedicationDepCall`, {
        userEmail: userInfo.email,
        SelectMedicalDepName: userInfo.SelectMedicalDepName,
        writeSymptom: userInfo.writeSymptom,
        amount: finalPrice,
        paymentIntentId: userInfo.paymentIntentId,
      }, {
        headers: {
          'Content-Type': 'application/json',
        },
      });
      console.log('fdsafdafd: ',userInfo.paymentIntentId)
    } catch (error) {
      
    }
  };

  // Open payment sheet and handle payment completion
  const openPaymentSheet = async () => {
    setLoading(true);
    try {
      const { error } = await presentPaymentSheet();
      if (error) {
        console.log(`Error code: ${error.code}`, error.message);
      } else {
        await sendUserData();

        console.log('payment-complete start');
        
        // Call payment completion API
        await axios.post(`http://${APP_IP}:${AUTH_PORT}/payment-complete`, {
          email: userInfo.email,
          paymentIntentId: userInfo.paymentIntentId
        }, {
          headers: {
            'Content-Type': 'application/json',
          },
        });
        console.log('payment-complete end');
        navigation.navigate(Routes.CompletePayment);
      }
    } catch (error) {
      console.error('Payment completion error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Initialize payment sheet when price is selected
  useEffect(() => {
    if (finalPrice) {
      initialisePaymentSheet();
    }
  }, [finalPrice]);

  // Handle payment button press
  const handlePayment = async () => {
    openPaymentSheet();
  };

  const isButtonDisabled = !selectedOption || loading;

  const texts = {
    en: {
      header: 'Payment Plan',
      subHeader: 'Please choose the right payment plan for you.',
      price1: { title: '1 time', amount: '$ 2.99', originalAmount: '$ 35.00',  period: '' },
      price5: { title: '5 times', amount: '$ 171.50', originalAmount: '$ 175.00', discount: '2% OFF', period: '(6 months of use)' },
      price10: { title: '10 times', amount: '$ 332.50', originalAmount: '$ 350.00', discount: '5% OFF', period: '(12 months of use)' },
      continue: 'Next',
    },
    es: {
      header: 'Plan de Pago',
      subHeader: 'Elija el plan de pago adecuado para usted.',
      price1: { title: '1 vez', amount: '$ 2.99', originalAmount: '$ 35.00', period: ''  },
      price5: { title: '5 veces', amount: '$ 171.50', originalAmount: '$ 175.00', discount: '2% OFF', period: '(6 meses de uso)' },
      price10: { title: '10 veces', amount: '$ 332.50', originalAmount: '$ 350.00', discount: '5% OFF', period: '(12 meses de uso)' },
      continue: 'Siguiente',
    },
    ko: {
      header: '요금제',
      subHeader: '원하는 요금제을 선택해 주세요.',
      price1: { title: '1회', amount: '$ 2.99', originalAmount: '$ 35.00',  period: '' },
      price5: { title: '5회', amount: '$ 171.50', originalAmount: '$ 175.00', discount: '2% 할인', period: '(6개월 사용 가능)' },
      price10: { title: '10회', amount: '$ 332.50', originalAmount: '$ 350.00', discount: '5% 할인', period: '(12개월 사용 가능)' },
      continue: '다음',
    },
  };

  const currentTexts = texts[language];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.headerText}>{currentTexts.header}</Text>
        <Text style={styles.subHeaderText}>{currentTexts.subHeader}</Text>

        <TouchableOpacity
          style={[
            styles.card,
            selectedOption === '요금1' && styles.selectedCard,
          ]}
          onPress={() => handleOptionSelect('요금1', 2.99)}
        >
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{currentTexts.price1.title}</Text>
            <View>
              <Text style={styles.originalPrice}>{currentTexts.price1.originalAmount}</Text>
              <Text style={[styles.cardPrice, {color: 'red'}]}>{currentTexts.price1.amount}</Text>
            </View>
          </View>
          <Text style={[styles.cardSubtitle, {marginTop: -scale(15)}]}>{currentTexts.price1.period}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.card,
            selectedOption === '요금5' && styles.selectedCard,
            { opacity: 0.5 },
          ]}
          disabled={true}
        >
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{currentTexts.price5.title}</Text>
            <View>
              <Text style={styles.originalPrice}>{currentTexts.price5.originalAmount}</Text>
              <Text style={styles.cardPrice}>{currentTexts.price5.amount}</Text>
              <Text style={styles.discount}>{currentTexts.price5.discount}</Text>
            </View>
          </View>
          <Text style={[styles.cardSubtitle, {marginTop: -scale(15)}]}>{currentTexts.price5.period}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.card,
            selectedOption === '요금10' && styles.selectedCard,
            { opacity: 0.5 },
          ]}
          disabled={true}
        >
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>{currentTexts.price10.title}</Text>
            <View>
              <Text style={styles.originalPrice}>{currentTexts.price10.originalAmount}</Text>
              <Text style={styles.cardPrice}>{currentTexts.price10.amount}</Text>
              <Text style={styles.discount}>{currentTexts.price10.discount}</Text>
            </View>
          </View>
          <Text style={[styles.cardSubtitle, {marginTop: -scale(15)}]}>{currentTexts.price10.period}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.paymentTouchable,
            isButtonDisabled && styles.paymentButtonDisabled,
          ]}
          disabled={isButtonDisabled || loading}
          onPress={handlePayment}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Text style={styles.paymentButtonText}>{currentTexts.continue}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#ffffff" />
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    padding: scale(20),
  },
  headerText: {
    fontSize: scale(40),
    textAlign: 'left',
    marginBottom: scale(3),
    color: '#2F3637',
    fontFamily: 'Figtree-Regular',
    lineHeight: scale(43),
  },
  subHeaderText: {
    fontSize: scale(14),
    lineHeight: scale(16),
    textAlign: 'left',
    marginBottom: scale(60),
    color: '#2F3637',
    fontFamily: 'Figtree-Regular',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: scale(8),
    padding: scale(20),
    marginBottom: scale(20),
    borderWidth: 1,
    borderColor: '#ddd',
  },
  selectedCard: {
    borderColor: '#01B6CD',
    borderWidth: 2,
  },
  cardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    height: scale(60),
  },
  cardTitle: {
    fontSize: scale(25),
    lineHeight: scale(30),
    fontFamily: 'Figtree-Bold',
    color: '#000',
  },
  originalPrice: {
    textDecorationLine: 'line-through',
    fontSize: scale(15),
    lineHeight: scale(18),
    color: '#6B6B6B',
    textAlign: 'right',
    fontFamily: 'Figtree-Regular',
  },
  cardPrice: {
    fontSize: scale(25),
    lineHeight: scale(30),
    fontFamily: 'Figtree-Bold',
    color: '#000',
    textAlign: 'right',
  },
  discount: {
    fontSize: scale(15),
    lineHeight: scale(18),
    color: 'red',
    textAlign: 'right',
    fontFamily: 'Figtree-Bold',
  },
  cardSubtitle: {
    fontSize: scale(14),
    lineHeight: scale(16),
    fontFamily: 'Figtree-Regular',
    color: '#6B6B6B',
    marginTop: scale(8),
  },
  paymentTouchable: {
    backgroundColor: '#00B6CD',
    borderRadius: scale(50),
    width: '100%',
    height: scale(60),
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: scale(120),
  },
  paymentButtonDisabled: {
    backgroundColor: '#ddd',
  },
  paymentButtonText: {
    color: '#fff',
    fontSize: scale(24),
    lineHeight: scale(37),
    fontFamily: 'Figtree-Bold',
  },
  loadingIndicator: {
    marginTop: scale(140),
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 999,
  },
});

export default BeforePayment;