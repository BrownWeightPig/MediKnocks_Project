// 요금제 선택 및 에스크로 결제 화면
import React, { useState, useContext, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, ScrollView, Alert, ActivityIndicator, Dimensions, PixelRatio } from 'react-native';
import { useStripe } from '@stripe/stripe-react-native';
import axios from 'axios';
import { UserContext, UserContextType } from '../../../contexts/UserContext';
import { useAppNavigation, Routes } from '../../../libs/navigation';
import { useLanguage } from '../../../contexts/LanguageContext';
import { APP_IP, AUTH_PORT } from '../../../../App'
import WebSocketManager from '../../../services/WebSocketManager';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = (size: number) => Math.round(PixelRatio.roundToNearestPixel(size * (SCREEN_WIDTH / 390)));

const BeforePayment: React.FC = () => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [finalPrice, setFinalPrice] = useState<number | null>(null);
  const { userInfo, setUserInfo } = useContext(UserContext) as UserContextType;
  const { navigation } = useAppNavigation();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [loading, setLoading] = useState(false);
  const { language } = useLanguage();
  const [customerId, setCustomerId] = useState<string | null>((userInfo as any).stripeCustomerId || null);
  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null);
  const [medicalHistoryId, setMedicalHistoryId] = useState<string | null>(null);
  const [currentPaymentIntentId, setCurrentPaymentIntentId] = useState<string | null>(null);

  // WebSocket 메시지 핸들러
  const handleWebSocketMessage = useCallback((message: any) => {
    console.log('BeforePayment - WebSocket message received:', message);
    if (message.type === 'STATUS_UPDATE' && message.success) {
      const data = message.data;
      if (data.medical_history_id) {
        console.log('BeforePayment - Received medical_history_id:', data.medical_history_id);
        setMedicalHistoryId(data.medical_history_id);
      }
    }
  }, []);

  // WebSocket 연결 설정
  useEffect(() => {
    console.log('🟢 BeforePayment WebSocket setup - email:', userInfo?.email);
    if (userInfo?.email) {
      // WebSocket 연결
      WebSocketManager.connect(userInfo.email);

      // 메시지 핸들러 추가
      WebSocketManager.addMessageHandler(handleWebSocketMessage);

      // 초기 상태 요청
      setTimeout(() => {
        WebSocketManager.send({
          type: 'GET_STATUS',
          userEmail: userInfo.email
        });
      }, 1000);
    }

    // Cleanup
    return () => {
      console.log('🔴 Removing WebSocket handler for BeforePayment');
      WebSocketManager.removeMessageHandler(handleWebSocketMessage);
    };
  }, [userInfo?.email, handleWebSocketMessage]);

  // 플랜 선택 처리
  const handleOptionSelect = (option: string, price: number) => {
    setSelectedOption(option);
    setFinalPrice(price);
  };


  // 저장된 결제 수단 불러오기
  const fetchSavedCards = async () => {
    try {
      const response = await axios.get(
        `http://${APP_IP}:${AUTH_PORT}/PaymentSave/get-payment-methods`,
        {
          params: { email: userInfo.email },
        }
      );
      const { paymentMethods, customerId: responseCustomerId } = response.data;
      setSavedCards(paymentMethods || []);
      
      // 기본 결제 수단 자동 선택
      const defaultMethod = paymentMethods?.find((pm: any) => pm.is_default);
      if (defaultMethod) {
        setSelectedPaymentMethod(defaultMethod.id);
      } else if (paymentMethods?.length > 0) {
        setSelectedPaymentMethod(paymentMethods[0].id);
      }
      
      if (responseCustomerId && responseCustomerId !== customerId) {
        setCustomerId(responseCustomerId);
        setUserInfo(prev => ({ ...prev, stripeCustomerId: responseCustomerId }));
      }
    } catch (error: any) {
      console.error('Failed to fetch saved cards:', error);
      // 저장된 카드가 없어도 계속 진행
    }
  };

  // 에스크로 결제를 위한 파라미터 가져오기 (2.99달러)
  const fetchPaymentSheetParams = async () => {
    const fullUrl = `http://${APP_IP}:${AUTH_PORT}/PaymentSave/create-escrow-payment`;
    console.log('========== ESCROW PAYMENT PARAMS ==========');
    console.log('Creating escrow payment for $2.99');
    console.log('Request URL:', fullUrl);
    console.log('User Email:', userInfo.email);
    console.log('Amount:', 299);

    try {
      const response = await axios.post(
        fullUrl,
        {
          email: userInfo.email,
          amount: 299, // $2.99를 센트로 변환
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.data) {
        throw new Error('No response from server');
      }

      const data = response.data;
      console.log('Server response data:', data);

      const { paymentIntent, ephemeralKey, customerId: responseCustomerId, paymentIntentId } = data;

      if (responseCustomerId && responseCustomerId !== customerId) {
        setCustomerId(responseCustomerId);
        setUserInfo(prev => ({ ...prev, stripeCustomerId: responseCustomerId }));
      }

      setUserInfo((prevUserInfo) => ({
        ...prevUserInfo,
        paymentIntentId: paymentIntentId,
      }));

      console.log('========== ESCROW PAYMENT SUCCESS ==========');
      return { paymentIntent, ephemeralKey, customer: responseCustomerId || customerId, paymentIntentId };
    } catch (error: any) {
      console.log('========== ESCROW PAYMENT ERROR ==========');
      console.error('Escrow Payment Error:', error);
      
      // API가 없는 경우 기존 payment-sheet 엔드포인트 사용
      if (error.response?.status === 404) {
        console.log('Escrow endpoint not found, falling back to regular payment-sheet');
        return fetchRegularPaymentSheet();
      }
      
      let detailedErrorMessage = error.response?.data?.error || error.message ||
        (language === 'en' 
          ? 'Failed to process payment'
          : '결제 처리에 실패했습니다');
      
      Alert.alert(
        language === 'en' ? 'Error' : '오류',
        detailedErrorMessage
      );
      console.log('==========================================');
      return null;
    }
  };

  // 기존 payment-sheet 엔드포인트 (폴백용)
  const fetchRegularPaymentSheet = async () => {
    try {
      const response = await fetch(`http://${APP_IP}:${AUTH_PORT}/payment-sheet`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: 299,
          email: userInfo.email,
        }),
      });

      const responseText = await response.text();
      
      if (!response.ok) {
        throw new Error(`Server responded with status: ${response.status}`);
      }

      const data = JSON.parse(responseText);
      const { paymentIntent, ephemeralKey, customer, paymentIntentId } = data;

      setUserInfo((prevUserInfo) => ({
        ...prevUserInfo,
        paymentIntentId: paymentIntentId,
      }));

      // 현재 컴포넌트의 state에도 저장
      setCurrentPaymentIntentId(paymentIntentId);
      console.log('BeforePayment - PaymentIntentId saved:', paymentIntentId);

      return { paymentIntent, ephemeralKey, customer, paymentIntentId };
    } catch (error) {
      console.error('Regular payment sheet error:', error);
      return null;
    }
  };

  // 에스크로 결제 처리 (저장된 카드 사용)
  const handleEscrowPayment = async () => {
    if (!selectedOption) {
      Alert.alert(
        language === 'en' ? 'Select Plan' : '플랜 선택',
        language === 'en' ? 'Please select a payment plan' : '요금제를 선택해주세요'
      );
      return;
    }

    setLoading(true);
    try {
      // 저장된 카드가 없으면 먼저 로드
      if (savedCards.length === 0) {
        await fetchSavedCards();
      }

      const params = await fetchPaymentSheetParams();
      if (!params) {
        setLoading(false);
        return;
      }

      const { paymentIntent, ephemeralKey, customer, paymentIntentId } = params;

      // Store paymentIntentId immediately after getting it
      if (paymentIntentId) {
        setCurrentPaymentIntentId(paymentIntentId);
        console.log('BeforePayment - PaymentIntentId from params:', paymentIntentId);
      }

      // Store paymentIntentId in a local variable to avoid closure issues
      const localPaymentIntentId = paymentIntentId;

      const { error: initError } = await initPaymentSheet({
        customerId: customer || customerId,
        customerEphemeralKeySecret: ephemeralKey,
        paymentIntentClientSecret: paymentIntent,
        merchantDisplayName: 'MediKnocks',
        googlePay: { merchantCountryCode: 'US' },
        applePay: { merchantCountryCode: 'US' },
        style: 'automatic',
        returnURL: 'MediKnocks://stripe-redirect',
        defaultBillingDetails: {
          email: userInfo.email,
        },
      });

      if (initError) {
        throw new Error(initError.message);
      }

      const { error: presentError } = await presentPaymentSheet();

      if (presentError) {
        if (presentError.code !== 'Canceled') {
          throw new Error(presentError.message);
        }
      } else {
        // 결제 성공 - 사용자 데이터 전송
        await sendUserData();

        // payment-complete로 보낼 데이터 로깅
        console.log('=== Payment Intent ID 디버깅 ===');
        console.log('localPaymentIntentId:', localPaymentIntentId);
        console.log('currentPaymentIntentId:', currentPaymentIntentId);
        console.log('userInfo.paymentIntentId:', userInfo.paymentIntentId);
        console.log('=================================');

        const paymentCompleteData = {
          email: userInfo.email,
          paymentIntentId: localPaymentIntentId || currentPaymentIntentId || userInfo.paymentIntentId, // local 변수 우선 사용
          medical_history_id: medicalHistoryId // WebSocket에서 받은 값
        };

        console.log('=== payment-complete 요청 데이터 ===');
        console.log('email:', paymentCompleteData.email);
        console.log('paymentIntentId:', paymentCompleteData.paymentIntentId);
        console.log('medical_history_id:', paymentCompleteData.medical_history_id);
        console.log('================================');

        // 결제 완료 API 호출
        await axios.post(`http://${APP_IP}:${AUTH_PORT}/payment-complete`, {
          email: paymentCompleteData.email,
          paymentIntentId: paymentCompleteData.paymentIntentId,
          medical_history_id: paymentCompleteData.medical_history_id
        }, {
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        Alert.alert(
          language === 'en' ? 'Success' : '성공',
          language === 'en'
            ? '$2.99 has been placed on hold for your consultation'
            : '상담을 위해 $2.99가 홀드되었습니다',
          [
            {
              text: 'OK',
              onPress: () => {
                navigation.navigate(Routes.CompletePayment);
              },
            },
          ]
        );
      }
    } catch (error: any) {
      console.error('Escrow payment error:', error);
      Alert.alert(
        language === 'en' ? 'Error' : '오류',
        error.message || 
          (language === 'en' 
            ? 'Failed to process payment'
            : '결제 처리에 실패했습니다')
      );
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



  // Next 버튼 처리
  const handlePayment = async () => {
    handleEscrowPayment();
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
    jp: {
      header: 'Payment Plan',
      subHeader: 'Please choose the right payment plan for you.',
      price1: { title: '1 time', amount: '$ 2.99', originalAmount: '$ 35.00',  period: '' },
      price5: { title: '5 times', amount: '$ 171.50', originalAmount: '$ 175.00', discount: '2% OFF', period: '(6 months of use)' },
      price10: { title: '10 times', amount: '$ 332.50', originalAmount: '$ 350.00', discount: '5% OFF', period: '(12 months of use)' },
      continue: 'Next',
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
    marginTop: scale(60),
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