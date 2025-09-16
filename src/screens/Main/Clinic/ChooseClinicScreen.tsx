// Main clinic selection screen handling doctor matching and pre-examination flow
import React, { useEffect, useState, useContext, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Dimensions,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  Platform,
  ActivityIndicator,
  PixelRatio,
  Modal,
  TouchableWithoutFeedback,
  Animated,
  BackHandler,
  ToastAndroid,
  StatusBar,
} from 'react-native';
import axios from 'axios';
import FastImage from 'react-native-fast-image';
import { useFocusEffect } from '@react-navigation/native';
import { UserContext } from '../../../contexts/UserContext';
import { useLanguage, Language } from '../../../contexts/LanguageContext';
import { SendbirdCalls } from '@sendbird/calls-react-native';
import { useAppNavigation, Routes } from '../../../libs/navigation';
import messaging from '@react-native-firebase/messaging';
import RNVoipPushNotification from 'react-native-voip-push-notification';
import { AppLogger } from '../../../libs/logger';
import TokenManager from '../../../libs/TokenManager';
import { APP_IP, APP_PORT } from '../../../../App';
import { Shadow } from 'react-native-shadow-2';
import FloatingChatButton from '../../../components/FloatingChatButton';
import WebSocketManager from '../../../services/WebSocketManager';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const BASE_WIDTH = 412;
const BASE_HEIGHT = 915;

export function normalize(size: number): number {
  return Math.round((size * SCREEN_WIDTH) / BASE_WIDTH);
}

export function normalizeHeight(size: number): number {
  return Math.round((size * SCREEN_HEIGHT) / BASE_HEIGHT);
}

export function normalizeFont(size: number): number {
  const scale = SCREEN_WIDTH / BASE_WIDTH;
  const newSize = size * scale;
  return Math.round(PixelRatio.roundToNearestPixel(newSize));
}

const ChooseClinicScreen = () => {
  const { userInfo } = useContext(UserContext)!;
  const { language, setLanguage } = useLanguage();
  const [isLanguageModalVisible, setIsLanguageModalVisible] = useState(false);
  const languageSlideAnim = useRef(new Animated.Value(0)).current;
  const { navigation } = useAppNavigation();

  // Language modal animation
  useEffect(() => {
    if (isLanguageModalVisible) {
      Animated.timing(languageSlideAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      languageSlideAnim.setValue(0);
    }
  }, [isLanguageModalVisible, languageSlideAnim]);

  const [hasPreChannel, setHasPreChannel] = useState(false);
  const [channelUrl, setChannelUrl] = useState<string | null>(null);
  const [mainConsultationChannelUrl, setMainConsultationChannelUrl] = useState<string | null>(null);
  const [isFullConsultation, setIsFullConsultation] = useState(false); // true for 상담, false for 사전 상담

  const [isLoading, setIsLoading] = useState(false);
  const [isButtonLoading, setIsButtonLoading] = useState(false);
  const [isModalButtonLoading, setIsModalButtonLoading] = useState(false);

  const currentUserName = `${userInfo.firstName} ${userInfo.lastName}`.trim();
  const [isAwaitingPrePayment, setIsAwaitingPrePayment] = useState(false);
  const [paymentDueTime, setPaymentDueTime] = useState<string | null>(null);

  const backPressCountRef = useRef(0);
  const backPressTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [showPreExamRecordModal, setShowPreExamRecordModal] = useState(false);
  const [preExamRecordInfo, setPreExamRecordInfo] = useState<{
    date: string | null;
    channelUrl: string | null;
    mhId?: string | null;
    isFollowUpAvailable: boolean;
  }>({
    date: null,
    channelUrl: null,
    mhId: null,
    isFollowUpAvailable: false,
  });
  const [_isActualModalVisible, _setActualModalVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  
  const [isMatchingInProgress, setIsMatchingInProgress] = useState(false);
  const [currentConsultationStatus, setCurrentConsultationStatus] = useState<string>('IDLE');
  const [matchingInfo, setMatchingInfo] = useState<{
    status: string;
    department: string;
    estimatedTime: string;
  }>({
    status: '',
    department: '',
    estimatedTime: '',
  });

  // Format date string for modal display
  const formatDateForModal = (dateString: string): string => {
    try {
      const dateObj = new Date(dateString);
      const month = dateObj.getMonth() + 1;
      const day = dateObj.getDate();
      const year = dateObj.getFullYear();
      const hours = dateObj.getHours().toString().padStart(2, '0');
      const minutes = dateObj.getMinutes().toString().padStart(2, '0');
      return `${month}/${day}, ${year} at ${hours}:${minutes}`;
    } catch (e) {
      console.error("Error formatting date:", e);
      return language === 'ko' ? '이전' : language === 'es' ? 'anterior' : 'previous';
    }
  };

  // Handle back button - double tap to exit on Android
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (Platform.OS === 'android') {
          if (backPressCountRef.current === 0) {
            backPressCountRef.current = 1;

            const toastMessage = language === 'ko' ? '한 번 더 누르면 종료됩니다.'
                               : language === 'es' ? 'Presione de nuevo para salir.'
                               : 'Press back again to exit.';
            ToastAndroid.show(toastMessage, ToastAndroid.SHORT);

            if (backPressTimeoutRef.current) {
              clearTimeout(backPressTimeoutRef.current);
            }

            backPressTimeoutRef.current = setTimeout(() => {
              backPressCountRef.current = 0;
            }, 2000);

            console.log('[ChooseClinicScreen] Back press: First tap on Android. Exit app on next.');
            return true;
          } else if (backPressCountRef.current === 1) {
            console.log('[ChooseClinicScreen] Back press: Second tap on Android. Exiting app.');
            BackHandler.exitApp();
            return true;
          }
        }

        console.log('[ChooseClinicScreen] Back press: Default navigation prevented (iOS or fallback).');
        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      console.log('[ChooseClinicScreen] Back press handler ADDED (modified to prevent back navigation).');

      return () => {
        subscription.remove();
        if (backPressTimeoutRef.current) {
          clearTimeout(backPressTimeoutRef.current);
          backPressTimeoutRef.current = null;
        }
        backPressCountRef.current = 0;
        console.log('[ChooseClinicScreen] Back press handler REMOVED.');
      };
    }, [language])
  );

  // Handle WebSocket messages - useRef to keep stable reference
  const processStatusUpdateRef = useRef<((res: any) => void) | null>(null);

  const handleWebSocketMessage = useCallback((message: any) => {
    console.log('ChooseClinicScreen - WebSocket message received:', message);
    if (message.type === 'STATUS_UPDATE' && message.success) {
      console.log('ChooseClinicScreen - WebSocket STATUS_UPDATE data:', message.data);
      const res = { data: message.data };
      if (processStatusUpdateRef.current) {
        processStatusUpdateRef.current(res);
      } else {
        console.warn('processStatusUpdateRef.current is not set yet');
      }
    }
  }, []);

  // Function to process all status flags and update UI state
  const processAllStatuses = useCallback((
    status: string,
    isOpenPreChannel: string,
    isPre: string,
    channelUrl: string,
    createdAt: string,
    consultationInfo: any,
    isOpenPreHistory: string,
    mhId: string,
    waitPayStatus: string,
    paymentDueTime: string,
    isWaitingDoctor: string,
    user_followUp: string,
    consultationStatus: string,
    mainConsultationChannelUrl: string,
    consultationFreeStatus: string,
    prePaymentStatus: string,
    roomId: string,
    userSelectMedicalDep: any
  ) => {
    console.log('🔴 processAllStatuses CALLED!');
    console.log('====================');
    console.log('Status flags:');
    console.log('status:', status);
    console.log('isOpenPreChannel:', isOpenPreChannel);
    console.log('isPre:', isPre);
    console.log('channelUrl:', channelUrl);
    console.log('createdAt:', createdAt);
    console.log('isOpenPreHistory:', isOpenPreHistory);
    console.log('mhId:', mhId);
    console.log('waitPayStatus:', waitPayStatus);
    console.log('paymentDueTime:', paymentDueTime);
    console.log('isWaitingDoctor:', isWaitingDoctor);
    console.log('consultationStatus:', consultationStatus);
    console.log('mainConsultationChannelUrl:', mainConsultationChannelUrl);
    console.log('consultationFreeStatus:', consultationFreeStatus);
    console.log('prePaymentStatus:', prePaymentStatus);
    console.log('roomId:', roomId);
    console.log('user_followUp:', user_followUp);
    console.log('consultationInfo:', consultationInfo);
    console.log('userSelectMedicalDep:', userSelectMedicalDep);
    console.log('====================');

    // Check status using the new status field from server
    const isPreExamInProgress = status === 'PRE_EXAMINATION_IN_PROGRESS';
    const isWaitingForDoctor = status === 'WAITING_FOR_DOCTOR';
    const isMainConsultation = status === 'MAIN_CONSULTATION_IN_PROGRESS';
    const isMainConsultationWait = status === 'MAIN_CONSULTATION_WAIT';

    // Update current consultation status
    setCurrentConsultationStatus(status || 'IDLE');

    // Fallback to old field checks for compatibility
    // Server may send boolean or 'Y'/'N' string values
    const isAwaitingPayment = waitPayStatus === 'Y' || (typeof waitPayStatus === 'boolean' && waitPayStatus === true);
    const hasPreChannel = isPreExamInProgress || isOpenPreChannel === 'Y' || (typeof isOpenPreChannel === 'boolean' && isOpenPreChannel === true);

    // Check status first - if already in progress, ignore payment status
    if (isPreExamInProgress) {
      console.log('💬 예진 진행 중 - 매칭 화면 표시');
      console.log('Before setIsMatchingInProgress(true)');
      setIsMatchingInProgress(true);
      console.log('After setIsMatchingInProgress(true)');
      setHasPreChannel(false);
      setChannelUrl(channelUrl || null);
      setIsAwaitingPrePayment(false);
      setPaymentDueTime(null);

      // Set matching info for pre-examination
      console.log('Setting matchingInfo for PRE_EXAMINATION_IN_PROGRESS');
      setMatchingInfo({
        status: 'PRE_EXAMINATION_IN_PROGRESS',
        department: 'Pre-examination',
        estimatedTime: '',
      });
    } else if (hasPreChannel) {
      console.log('💬 예진 채널이 있음 - 채팅 화면으로 이동');
      setHasPreChannel(true);
      setChannelUrl(channelUrl || null);
      setIsFullConsultation(isPre === 'Y');
      setIsMatchingInProgress(false);
      setIsAwaitingPrePayment(false);
      setPaymentDueTime(null);
      setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false });
    } else if (isWaitingForDoctor) {
      console.log('⏳ 매칭 진행 중 - 매칭 화면 표시');
      setIsMatchingInProgress(true);
      setHasPreChannel(false);
      setChannelUrl(null);
      setIsAwaitingPrePayment(false);
      setPaymentDueTime(null);

      let departmentName = 'General';
      // Check userSelectMedicalDep directly first, then consultationInfo
      if (userSelectMedicalDep) {
        if (Array.isArray(userSelectMedicalDep) && userSelectMedicalDep.length > 0) {
          departmentName = userSelectMedicalDep[0];
          console.log('Using first department from userSelectMedicalDep array:', departmentName);
        } else if (typeof userSelectMedicalDep === 'string') {
          departmentName = userSelectMedicalDep;
          console.log('Using userSelectMedicalDep string:', departmentName);
        }
      } else if (consultationInfo?.userSelectMedicalDep) {
        const dep = consultationInfo.userSelectMedicalDep;
        if (Array.isArray(dep) && dep.length > 0) {
          departmentName = dep[0];
          console.log('Using department from consultationInfo:', departmentName);
        } else if (typeof dep === 'string') {
          departmentName = dep;
        }
      } else {
        console.log('No userSelectMedicalDep found, using default: General');
      }

      setMatchingInfo({
        status: 'WAITING_FOR_DOCTOR',
        department: departmentName,
        estimatedTime: '5-10 minutes',
      });
    } else if (isMainConsultation || isMainConsultationWait) {
      console.log(isMainConsultation ? '🔄 본진 진행 중 - 매칭 화면 + FloatingChatButton 표시' : '⏳ 본진 매칭 대기 중');

      // userSelectMedicalDep의 첫 번째 진료과 사용
      let departmentForMatching = 'General';
      if (userSelectMedicalDep) {
        if (Array.isArray(userSelectMedicalDep) && userSelectMedicalDep.length > 0) {
          departmentForMatching = userSelectMedicalDep[0];
          console.log('Using first department from userSelectMedicalDep:', departmentForMatching);
        } else if (typeof userSelectMedicalDep === 'string') {
          departmentForMatching = userSelectMedicalDep;
          console.log('Using userSelectMedicalDep string:', departmentForMatching);
        }
      } else {
        console.log('No userSelectMedicalDep found, using default: General');
      }

      setMatchingInfo({
        status: status,
        department: departmentForMatching,
        estimatedTime: '5-10 minutes',
      });
      setIsMatchingInProgress(true);
      setMainConsultationChannelUrl(mainConsultationChannelUrl || null);
      setHasPreChannel(false);
      setChannelUrl(null);
      setIsAwaitingPrePayment(false);
      setPaymentDueTime(null);
    } else if (isAwaitingPayment && !isPreExamInProgress && !isMainConsultation) {
      // Only show payment screen if not already in a consultation
      console.log('💳 대기 중인 결제가 있음 - 결제 화면으로 이동');
      setIsAwaitingPrePayment(true);
      setPaymentDueTime(paymentDueTime || null);
      setHasPreChannel(false);
      setChannelUrl(null);
      setIsMatchingInProgress(false);
      setMainConsultationChannelUrl(null);
    } else {
      console.log('✅ 새로운 예진 가능 상태');
      const hasPreExamRecord = isOpenPreHistory === 'Y';
      if (hasPreExamRecord) {
        console.log('📋 이전 예진 기록이 있음');
        setPreExamRecordInfo({
          date: createdAt || null,
          channelUrl: channelUrl || null,
          mhId: mhId || null,
          isFollowUpAvailable: user_followUp === 'Y'
        });
      } else {
        console.log('📭 이전 예진 기록이 없음');
        setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false });
      }
      setIsMatchingInProgress(false);
      setHasPreChannel(false);
      setChannelUrl(null);
      setIsAwaitingPrePayment(false);
      setPaymentDueTime(null);
      setMainConsultationChannelUrl(null);
    }

    setIsLoading(false);
  }, [setIsFullConsultation, setMainConsultationChannelUrl]);

  // Process status update from either WebSocket or HTTP response
  const processStatusUpdate = useCallback((res: any) => {
    console.log('예진 상담사 화면 결정 결과 (클라이언트): ', JSON.stringify(res.data, null, 2));

    if (res.data.success === false) {
      console.warn('Status update success:false:', res.data.message);
      setIsMatchingInProgress(false);
      setHasPreChannel(false);
      setChannelUrl(null);
      setIsAwaitingPrePayment(false);
      setPaymentDueTime(null);
      setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false });
      setMainConsultationChannelUrl(null);
      setIsLoading(false);
      return;
    }

    const {
      status,
      isOpenPreChannel,
      isPre,
      channelUrl,
      createdAt,
      consultationInfo,
      isOpenPreHistory,
      mhId,
      waitPayStatus,
      paymentDueTime,
      isWaitingDoctor,
      user_followUp,
      consultationStatus,
      mainConsultationChannelUrl,
      consultationFreeStatus,
      prePaymentStatus,
      roomId,
      userSelectMedicalDep,
    } = res.data;

    // Process the status and update states accordingly
    processAllStatuses(
      status || 'IDLE',
      isOpenPreChannel,
      isPre,
      channelUrl,
      createdAt,
      consultationInfo,
      isOpenPreHistory,
      mhId,
      waitPayStatus,
      paymentDueTime,
      isWaitingDoctor,
      user_followUp,
      consultationStatus,
      mainConsultationChannelUrl,
      consultationFreeStatus,
      prePaymentStatus,
      roomId,
      userSelectMedicalDep
    );
  }, [processAllStatuses]);

  // Update processStatusUpdateRef whenever processStatusUpdate changes
  useEffect(() => {
    processStatusUpdateRef.current = processStatusUpdate;
  }, [processStatusUpdate]);

  // Set up WebSocket connection when component mounts
  useEffect(() => {
    console.log('🟢 ChooseClinic WebSocket setup - email:', userInfo?.email);
    if (userInfo?.email) {
      // Connect WebSocket
      console.log('🟢 Connecting WebSocket for ChooseClinic...');
      WebSocketManager.connect(userInfo.email);

      // Add message handler
      console.log('🟢 Adding WebSocket handler for ChooseClinic');
      WebSocketManager.addMessageHandler(handleWebSocketMessage);

      // Request initial status
      setTimeout(() => {
        console.log('🟢 Requesting initial status from ChooseClinic');
        WebSocketManager.send({
          type: 'GET_STATUS',
          userEmail: userInfo.email
        });
      }, 1000);
    }

    // Cleanup: remove handler when component unmounts
    return () => {
      console.log('🔴 Removing WebSocket handler for ChooseClinic');
      WebSocketManager.removeMessageHandler(handleWebSocketMessage);
    };
  }, [userInfo?.email]);

  // Check user pre-examination status and update UI accordingly
  useFocusEffect(
    React.useCallback(() => {
      const checkPreStatus = async () => {
        if (!userInfo.email) {
          setIsMatchingInProgress(false);
          setHasPreChannel(false);
          setChannelUrl(null);
          setIsAwaitingPrePayment(false);
          setPaymentDueTime(null);
          setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false });
          setMainConsultationChannelUrl(null);
          return;
        }
        // Loading state will be managed by WebSocket status updates
        setIsLoading(false);
      };
      checkPreStatus();
    }, [userInfo.email, processStatusUpdate])
  );

  // Register push notification tokens for calls
  const registerToken = async () => {
    if (Platform.OS === 'android') {
      const token = await messaging().getToken();
      await Promise.all([
        SendbirdCalls.registerPushToken(token, true),
        TokenManager.set({ value: token, type: 'fcm' }),
      ]);
      AppLogger.info('registered token:', TokenManager.token);
    }
    if (Platform.OS === 'ios') {
      RNVoipPushNotification.addEventListener('register', async (voipToken) => {
        await Promise.all([
          SendbirdCalls.ios_registerVoIPPushToken(voipToken, true),
          TokenManager.set({ value: voipToken, type: 'voip' }),
        ]);
        RNVoipPushNotification.removeEventListener('register');
        AppLogger.info('registered token:', TokenManager.token);
      });
      RNVoipPushNotification.registerVoipToken();
    }
  };

  const matchingWithDoctorJSX = {
    en: (
      <View style={styles.greetingContainer}>
        <Text style={styles.matchingText}>
          Hello,{"\n"}
          <Text style={styles.userNameHighlight}>
            {currentUserName || 'Guest'}
          </Text>
        </Text>
        <Image source={require('../../../assets/Hi.png')} style={styles.hiImage} />
      </View>
    ),
    es: (
      <View style={styles.greetingContainer}>
        <Text style={styles.matchingText}>
          Hola,{"\n"}
          <Text style={styles.userNameHighlight}>
            {currentUserName || 'Invitado'}
          </Text>
        </Text>
        <Image source={require('../../../assets/Hi.png')} style={styles.hiImage} />
      </View>
    ),
    ko: (
      <View style={styles.greetingContainer}>
        <Text style={styles.matchingText}>
          안녕하세요,{"\n"}
          <Text style={styles.userNameHighlight}>
            {currentUserName || '사용자'}
          </Text>
        </Text>
        <Image source={require('../../../assets/Hi.png')} style={styles.hiImage} />
      </View>
    ),
    jp: (
      <View style={styles.greetingContainer}>
        <Text style={styles.matchingText}>
          こんにちは、{"\n"}
          <Text style={styles.userNameHighlight}>
            {currentUserName || 'ゲスト'}
          </Text>
        </Text>
        <Image source={require('../../../assets/Hi.png')} style={styles.hiImage} />
      </View>
    ),
  };

  const readyToShareText = language === 'ko'
    ? '진료 전에 증상을 정리하고 적합한 의사와\n연결될 수 있도록 도와드립니다'
    : language === 'es'
      ? 'Antes de ver a un doctor, te ayudamos a organizar tus síntomas y te conectamos con el doctor adecuado'
      : "Before seeing a doctor, we help you organize your symptoms and connect you with the right doctor";

  const languageOptions: { code: Language; label: string }[] = [
    { code: 'en', label: 'English' },
    { code: 'es', label: 'Español' },
    { code: 'ko', label: '한국어' },
    { code: 'jp', label: '日本語' },
  ];

  // Get display label for language code
  const getLanguageLabel = (code: string): string => {
    const option = languageOptions.find((opt) => opt.code === code);
    return option ? option.label : 'English';
  };

  // Fetch user call status from server
  const fetchCallStatus = async () => {
    if (!userInfo.email) return;
    try {
      await axios.post(
        `http://${APP_IP}:${APP_PORT}/MedicationDepCall/user_call_status`,
        { userEmail: userInfo.email }
      );
    } catch (error) {
      console.error('Error fetching call status:', error);
    }
  };

  // Format email for Sendbird user ID
  const formatUserId = (email: string): string => {
    return email.replace(/[@]/g, '^');
  };

  useEffect(() => {
    fetchCallStatus();
  }, [language]);

  // Authenticate user with Sendbird
  useEffect(() => {
    const authenticateUser = async () => {
      try {
        if (!userInfo.email) return;
        const formattedUserId = formatUserId(userInfo.email);
        const user = await SendbirdCalls.authenticate({ userId: formattedUserId });
        console.log('✅ SendbirdCalls 인증 성공:', user);
        await registerToken();
      } catch (error) {
        console.error('❌ SendbirdCalls 인증 실패:', error);
      }
    };
    authenticateUser();
  }, [userInfo.email]);

  // Handle modal slide animation
  useEffect(() => {
    if (showPreExamRecordModal) {
      _setActualModalVisible(true);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: SCREEN_HEIGHT,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        _setActualModalVisible(false);
      });
    }
  }, [showPreExamRecordModal, slideAnim]);

  // Create new pre-examination channel
  const _startNewPreExamination = async () => {
    console.log('새로운 예진 채널 생성 시도 (_startNewPreExamination)');
    console.log('요청 정보:', {
      url: `http://${APP_IP}:${APP_PORT}/pre_MedicationDepCall`,
      userEmail: userInfo.email,
      lang: language
    });
    
    try {
        const res = await axios.post(`http://${APP_IP}:${APP_PORT}/pre_MedicationDepCall`, {
          userEmail: userInfo.email,
          lang: language, // Send current language setting
        });
        console.log('새로운 채널 생성 결과:', res.data);
        const { ChannelUrl: newChannelUrl, payment_due_time: newPaymentDueTime } = res.data;

        if (newChannelUrl && typeof newChannelUrl === 'string' && newChannelUrl.trim() !== "") {
          const validNewPaymentDueTime = (newPaymentDueTime && typeof newPaymentDueTime === 'string' && newPaymentDueTime.trim() !== "")
                                         ? newPaymentDueTime.trim()
                                         : null;
          navigation.navigate(Routes.GroupChannel, {
            channelUrl: newChannelUrl.trim(),
            paymentDueTime: validNewPaymentDueTime,
          });
        } else {
          Alert.alert(
            language === 'ko' ? '오류' : 'Error',
            language === 'ko' ? '채널 생성에 실패했습니다.' : 'Channel creation failed.'
          );
        }
    } catch (error: any) {
        console.error('❌ _startNewPreExamination 에러:', error);
        if (error.response) {
          console.error('서버 응답 에러:', {
            status: error.response.status,
            data: error.response.data,
            headers: error.response.headers
          });
        } else if (error.request) {
          console.error('요청 에러 (응답 없음):', error.request);
        } else {
          console.error('설정 에러:', error.message);
        }
        
        Alert.alert(
            language === 'ko' ? '오류' : 'Error',
            language === 'ko' ? '새 예진 채널 생성에 실패했습니다.' : 'Failed to create new pre-examination channel.'
        );
    }
  };

  // Handle main button press - navigate to existing channel or create new one
  const handlePrimaryButtonPress = async () => {
    setIsButtonLoading(true);
    try {
      if (hasPreChannel && channelUrl) {
        // 흰색 버튼인 경우 - userChannelUrl로 이동
        if (isFullConsultation) {
          console.log('상담 채널로 이동:', channelUrl);
        } else {
          console.log('사전 상담 채널로 이동:', channelUrl);
        }
        
        navigation.navigate(Routes.GroupChannel, {
          channelUrl: channelUrl,
        });
      } else {
        // 파란 버튼인 경우 - 새 예진 시작
        console.log('새로운 예진 시작');
        await _startNewPreExamination();
      }

    } catch (error) {
      console.error('❌ 채널 이동 또는 생성 실패 (handlePrimaryButtonPress):', error);
      Alert.alert(
        language === 'ko' ? '오류' : 'Error',
        language === 'ko' ? '진행에 실패했습니다.' : 'Failed to proceed.'
      );
    } finally {
      setIsButtonLoading(false);
    }
  };

  // Continue with existing follow-up examination
  const handleModalContinue = async () => {
    setIsLoading(true);
    setIsModalButtonLoading(true);
    setShowPreExamRecordModal(false);
    try {
      console.log('Modal Continue (Follow-up): Step 1: Checking followUp_status');

      const statusResponse = await axios.post(`http://${APP_IP}:${APP_PORT}/pre_MedicationDepCall/followUp_status`, {
        email: userInfo.email,
      });

      console.log('/followUp_status API 응답 (클라이언트):', statusResponse.data);

      if (statusResponse.data && statusResponse.data.followUp_status === true) {
        const { followUp_ChannelUrl, followUp_MH_id } = statusResponse.data;

        if (followUp_ChannelUrl && followUp_MH_id) {
          console.log('Modal Continue (Follow-up): Step 2: Calling /follow_up API with:', {
            userEmail: userInfo.email,
            preFollowUp_ChannelUrl: followUp_ChannelUrl,
            preFollowUp_MH_id: followUp_MH_id,
            lang: language,
          });

          const followUpResponse = await axios.post(`http://${APP_IP}:${APP_PORT}/pre_MedicationDepCall/follow_up`, {
            userEmail: userInfo.email,
            preFollowUp_ChannelUrl: followUp_ChannelUrl,
            preFollowUp_MH_id: followUp_MH_id,
            lang: language, // Send current language setting
          });

          console.log('/follow_up API 응답 (클라이언트):', followUpResponse.data);

          if (followUpResponse.data && followUpResponse.data.ChannelUrl) {
            navigation.navigate(Routes.GroupChannel, {
              channelUrl: followUpResponse.data.ChannelUrl,
            });
          } else {
            Alert.alert(
              language === 'ko' ? '오류' : 'Error',
              language === 'ko' ? '재진 채널 생성에 실패했습니다.' : 'Failed to create follow-up channel.'
            );
          }
        } else {
          console.error('/followUp_status 응답에 필요한 정보(followUp_ChannelUrl or followUp_MH_id)가 없습니다:', statusResponse.data);
          Alert.alert(
            language === 'ko' ? '오류' : 'Error',
            language === 'ko' ? '재진 정보를 가져오는 데 실패했습니다. 새로 시작해주세요.' : 'Failed to retrieve follow-up information. Please start new.'
          );
        }
      } else {
        console.log('/followUp_status indicates no valid follow-up. This is unexpected for "Continue" from modal that implies follow-up was available.');
        Alert.alert(
            language === 'ko' ? '오류' : 'Error',
            language === 'ko' ? '재진을 진행할 수 있는 이전 기록을 찾을 수 없습니다. 새로 시작해주세요.' : 'Could not find a previous record to continue with follow-up. Please start new.'
        );
      }
    } catch (error: any) {
      console.error('❌ Modal Continue (Follow-up) 중 에러 발생:', error.isAxiosError ? error.toJSON() : error);
      Alert.alert(
        language === 'ko' ? '오류' : 'Error',
        language === 'ko' ? '요청 처리 중 오류가 발생했습니다.' : 'An error occurred while processing your request.'
      );
    } finally {
      setIsModalButtonLoading(false);
      setIsLoading(false);
    }
  };

  // Start new examination from modal
  const handleModalStartNew = async () => {
    setIsLoading(true);
    setIsModalButtonLoading(true);
    setShowPreExamRecordModal(false);
    try {
      console.log('Modal Start New: Starting a brand new pre-examination via _startNewPreExamination.');
      await _startNewPreExamination();
    } catch(error: any) {
        console.error('❌ Modal Start New 중 에러 발생 (외곽):', error.isAxiosError ? error.toJSON() : error);
    } finally {
      setIsModalButtonLoading(false);
      setIsLoading(false);
    }
  };

  return (
    <>
      <StatusBar 
        barStyle="dark-content" 
        backgroundColor="white"
        translucent={false}
      />
      <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
        <View style={styles.headerContainer}>
        <Text style={styles.logoText}>MediKnocks</Text>
        <View style={styles.languageSelectorContainer}>
          <TouchableOpacity
            onPress={() => setIsLanguageModalVisible(true)}
            style={styles.languageSelectorWrapper}
          >
            <Image source={require('../../../assets/LanguageIcon.png')} style={styles.languageIcon} />
            <Text style={styles.languageText}>{getLanguageLabel(language)}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.container}>
        {(() => {
          console.log('=== 렌더링 시점 상태 ===', {
            isLoading,
            isMatchingInProgress,
            hasPreChannel,
            channelUrl,
            isFullConsultation
          });
          return null;
        })()}
        {isLoading ? (
          <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
            <ActivityIndicator size="large" color="#01B6CD" />
          </View>
        ) : isMatchingInProgress ? (
          <>
            {matchingWithDoctorJSX[language]}
            
            <View style={styles.matchingWrapper}>
              <View style={styles.matchingContainer}>
                {(() => {
                  // Department icon mapping with Active_ prefix
                  const departmentImages: { [key: string]: any } = {
                    'Allergy_and_Immunology': require('../../../assets/Active_Allergy_and_Immunology.png'),
                    'Cardiology': require('../../../assets/Active_Cardiology.png'),
                    'Cardiothoracic_Surgery': require('../../../assets/Active_Cardiothoracic_Surgery.png'),
                    'Dermatology': require('../../../assets/Active_Dermatology.png'),
                    'Emergency_Medicine': require('../../../assets/Active_Emergency_Medicine.png'),
                    'Endocrinology': require('../../../assets/Active_Endocrinology.png'),
                    'Family_Medicine': require('../../../assets/Active_Family_Medicine.png'),
                    'Gastroenterology': require('../../../assets/Active_Gastroenterology.png'),
                    'General_Surgery': require('../../../assets/Active_General_Surgery.png'),
                    'Hematology': require('../../../assets/Active_Hematology.png'),
                    'Infectious_Disease': require('../../../assets/Active_Infectious_Disease.png'),
                    'Internal_Medicine': require('../../../assets/Active_Internal_Medicine.png'),
                    'Nephrology': require('../../../assets/Active_Nephrology.png'),
                    'Neurology': require('../../../assets/Active_Neurology.png'),
                    'Neurosurgery': require('../../../assets/Active_Neurosurgery.png'),
                    'Obstetrics_and_Gynecology': require('../../../assets/Active_Obstetrics_and_Gynecology.png'),
                    'Oncology': require('../../../assets/Active_Oncology.png'),
                    'Ophthalmology': require('../../../assets/Active_Ophthalmology.png'),
                    'Orthopedic_Surgery': require('../../../assets/Active_Orthopedic_Surgery.png'),
                    'Otolaryngology_ENT': require('../../../assets/Active_Otolaryngology_ENT.png'),
                    'Otolaryngology___ENT': require('../../../assets/Active_Otolaryngology_ENT.png'),  // Handle "Otolaryngology / ENT" after replacement
                    'Pediatrics': require('../../../assets/Active_Pediatrics.png'),
                    'Physical_Medicine_and_Rehabilitation': require('../../../assets/Active_Physical_Medicine_and_Rehabilitation.png'),
                    'Plastic_Surgery': require('../../../assets/Active_Plastic_Surgery.png'),
                    'Psychiatry': require('../../../assets/Active_Psychiatry.png'),
                    'Pulmonology': require('../../../assets/Active_Pulmonology.png'),
                    'Rheumatology': require('../../../assets/Active_Rheumatology.png'),
                    'Urology': require('../../../assets/Active_Urology.png'),
                    'I_dont_know': require('../../../assets/Active_Idontknow.png'),
                  };
                  
                  // Check if it's PRE_EXAMINATION_IN_PROGRESS status
                  if (currentConsultationStatus === 'PRE_EXAMINATION_IN_PROGRESS') {
                    return (
                      <>
                        <Image
                          source={require('../../../assets/Stethoscope.png')}
                          style={styles.departmentIcon}
                          resizeMode="contain"
                        />
                        <Text style={[styles.departmentName, { textAlign: 'center' }]}>
                          {language === 'ko' ? '예진' :
                           language === 'es' ? 'Pre-examen' :
                           language === 'jp' ? '予診' :
                           'Pre-examination'}
                        </Text>
                      </>
                    );
                  }

                  // Use first department if array provided
                  let departmentToShow = '';
                  if (Array.isArray(matchingInfo.department)) {
                    departmentToShow = matchingInfo.department[0] || 'I_dont_know';
                  } else if (typeof matchingInfo.department === 'string' && matchingInfo.department) {
                    departmentToShow = matchingInfo.department;
                  } else {
                    departmentToShow = 'I_dont_know';
                  }

                  // Replace both spaces and forward slashes with underscores for image key
                  const departmentKey = departmentToShow.replace(/[ /]/g, '_');
                  console.log('Department mapping - Original:', departmentToShow, '=> Key:', departmentKey);
                  const departmentImage = departmentImages[departmentKey] || require('../../../assets/Active_Idontknow.png');
                  
                  // Translate department names based on language
                  const translateDepartmentName = (name: string, lang: string) => {
                    const translations: { [key: string]: { [lang: string]: string } } = {
                      'Allergy and Immunology': {
                        ko: '알레르기 및\n면역학',
                        es: 'Alergia e\nInmunología',
                        jp: 'アレルギー・\n免疫学',
                        en: 'Allergy and\nImmunology'
                      },
                      'Cardiology': {
                        ko: '심장내과',
                        es: 'Cardiología',
                        jp: '循環器内科',
                        en: 'Cardiology'
                      },
                      'Family Medicine': {
                        ko: '가정의학과',
                        es: 'Medicina\nFamiliar',
                        jp: '家庭医学',
                        en: 'Family\nMedicine'
                      },
                      'Endocrinology': {
                        ko: '내분비내과',
                        es: 'Endocrinología',
                        jp: '内分泌科',
                        en: 'Endocrinology'
                      },
                      'Physical Medicine and Rehabilitation': {
                        ko: '재활의학과',
                        es: 'Medicina Física\ny Rehabilitación',
                        jp: 'リハビリテーション\n医学',
                        en: 'Physical Medicine\nand Rehabilitation'
                      },
                      'Obstetrics and Gynecology': {
                        ko: '산부인과',
                        es: 'Obstetricia y\nGinecología',
                        jp: '産婦人科',
                        en: 'Obstetrics and\nGynecology'
                      },
                      'Cardiothoracic Surgery': {
                        ko: '심장흉부외과',
                        es: 'Cirugía\nCardiotorácica',
                        jp: '心臓血管外科',
                        en: 'Cardiothoracic\nSurgery'
                      },
                      'Orthopedic Surgery': {
                        ko: '정형외과',
                        es: 'Cirugía\nOrtopédica',
                        jp: '整形外科',
                        en: 'Orthopedic\nSurgery'
                      },
                      'Emergency Medicine': {
                        ko: '응급의학과',
                        es: 'Medicina de\nEmergencia',
                        jp: '救急医学',
                        en: 'Emergency\nMedicine'
                      },
                      'Infectious Disease': {
                        ko: '감염내과',
                        es: 'Enfermedades\nInfecciosas',
                        jp: '感染症科',
                        en: 'Infectious\nDisease'
                      },
                      'Internal Medicine': {
                        ko: '내과',
                        es: 'Medicina\nInterna',
                        jp: '内科',
                        en: 'Internal\nMedicine'
                      },
                      'General Surgery': {
                        ko: '일반외과',
                        es: 'Cirugía\nGeneral',
                        jp: '一般外科',
                        en: 'General\nSurgery'
                      },
                      'Plastic Surgery': {
                        ko: '성형외과',
                        es: 'Cirugía\nPlástica',
                        jp: '形成外科',
                        en: 'Plastic\nSurgery'
                      },
                      'Otolaryngology ENT': {
                        ko: '이비인후과',
                        es: 'Otorrinolaringología',
                        jp: '耳鼻咽喉科',
                        en: 'Otolaryngology\nENT'
                      },
                      'Otolaryngology / ENT': {
                        ko: '이비인후과',
                        es: 'Otorrinolaringología',
                        jp: '耳鼻咽喉科',
                        en: 'Otolaryngology\nENT'
                      },
                      'Dermatology': {
                        ko: '피부과',
                        es: 'Dermatología',
                        jp: '皮膚科',
                        en: 'Dermatology'
                      },
                      'Neurology': {
                        ko: '신경과',
                        es: 'Neurología',
                        jp: '神経内科',
                        en: 'Neurology'
                      },
                      'Psychiatry': {
                        ko: '정신건강의학과',
                        es: 'Psiquiatría',
                        jp: '精神科',
                        en: 'Psychiatry'
                      },
                      'Urology': {
                        ko: '비뇨기과',
                        es: 'Urología',
                        jp: '泌尿器科',
                        en: 'Urology'
                      },
                      'Ophthalmology': {
                        ko: '안과',
                        es: 'Oftalmología',
                        jp: '眼科',
                        en: 'Ophthalmology'
                      },
                      'Pediatrics': {
                        ko: '소아과',
                        es: 'Pediatría',
                        jp: '小児科',
                        en: 'Pediatrics'
                      },
                      'General': {
                        ko: '일반',
                        es: 'General',
                        jp: '一般',
                        en: 'General'
                      },
                      'I dont know': {
                        ko: '모르겠음',
                        es: 'No sé',
                        jp: 'わかりません',
                        en: "I don't know"
                      },
                      'I_dont_know': {
                        ko: '모르겠음',
                        es: 'No sé',
                        jp: 'わかりません',
                        en: "I don't know"
                      }
                    };

                    // Check if translation exists for this department and language
                    if (translations[name] && translations[name][lang]) {
                      return translations[name][lang];
                    }

                    // If no translation found, return the formatted English name
                    const formatted = name.replace(/_/g, ' ');
                    return formatted;
                  };

                  const displayText = translateDepartmentName(departmentToShow, language);
                  
                  return (
                    <>
                      <Image
                        source={departmentImage}
                        style={styles.departmentIcon}
                        resizeMode="contain"
                      />
                      <Text style={[styles.departmentName, { textAlign: 'center' }]}>
                        {displayText}
                      </Text>
                    </>
                  );
                })()}
              </View>
              
              <Text style={styles.matchingTitle}>
                {currentConsultationStatus === 'PRE_EXAMINATION_IN_PROGRESS' ? (
                  language === 'ko' ? '예진 진행 중' :
                  language === 'es' ? 'Pre-examen en progreso' :
                  language === 'jp' ? '予診進行中' :
                  'Pre-exam in progress'
                ) : (
                  language === 'ko' ? '의사와 매칭 중' :
                  language === 'es' ? 'Emparejando con el doctor' :
                  language === 'jp' ? '医師とマッチング中' :
                  'Matching with doctor'
                )}
              </Text>

              <Text style={styles.matchingSubtitle}>
                {currentConsultationStatus === 'PRE_EXAMINATION_IN_PROGRESS' ? (
                  language === 'ko' ? '버튼을 눌러 채팅방으로 돌아가세요' :
                  language === 'es' ? 'Haz clic en el botón para volver a la sala de chat' :
                  language === 'jp' ? 'ボタンを押してチャットルームに戻る' :
                  'Click the button to return to the chat room'
                ) : (
                  language === 'ko' ? '증상에 맞는 의사를 찾고 있습니다' :
                  language === 'es' ? 'Buscando un médico que se ajuste a su enfermedad' :
                  language === 'jp' ? '症状に合った医師を探しています' :
                  'Looking for a doctor who fits your illness'
                )}
              </Text>
              
              <Image
                source={require('../../../assets/loading_100.gif')}
                style={styles.loadingIcon}
                resizeMode="contain"
              />
            </View>
          </>
        ) : (
          <>
            {matchingWithDoctorJSX[language]}

            <FastImage
              source={require('../../../assets/EventIcon.png')}
              style={[styles.eventIcon]}
              resizeMode={FastImage.resizeMode.contain}
            />
            <Shadow
              distance={6}
              offset={[0, 4]}
              startColor="#BBC2C4"
              containerStyle={{ borderRadius: 30, alignSelf: 'center', marginBottom: normalizeHeight(10) }}
            >
              <TouchableOpacity
                style={[
                  styles.startButton,
                  hasPreChannel && styles.chatNowButton,
                  isButtonLoading && styles.loadingButton
                ]}
                onPress={handlePrimaryButtonPress}
                disabled={isButtonLoading}
              >
                {isButtonLoading ? (
                  <ActivityIndicator size="small" color={hasPreChannel ? '#01B6CD' : '#FFFFFF'} />
                ) : (
                  <>
                    <View style={styles.buttonTextContainer}>
                      {hasPreChannel ? (
                        <>
                          <Text style={styles.ExamButtonText}>
                            {language === 'ko' && '지금 채팅하기'}
                            {language === 'en' && 'Chat now'}
                            {language === 'es' && 'Chatear ahora'}
                            {language === 'jp' && '今すぐチャット'}
                          </Text>
                          <View style={{ height: normalize(5) }} />
                          <Text style={styles.ExamActionText}>
                            {isFullConsultation
                              ? (
                                  language === 'ko' ? '상담 진행 중' :
                                  language === 'es' ? 'Consulta en progreso' :
                                  language === 'jp' ? '相談進行中' :
                                  'Consultation in progress'
                                )
                              : (
                                  language === 'ko' ? '사전 상담 진행 중' :
                                  language === 'es' ? 'Pre-examen en progreso' :
                                  language === 'jp' ? '事前診察進行中' :
                                  'Pre-examination in progress'
                                )
                            }
                          </Text>
                        </>
                      ) : (
                        <>
                          <Text style={styles.startButtonText}>
                            {language === 'ko' && '예진 시작하기'}
                            {language === 'en' && 'Start\nPre-examination'}
                            {language === 'es' && 'Empezar\nPre-examen'}
                            {language === 'jp' && '事前診察を\n開始'}
                          </Text>
                          <View style={{ height: normalize(5) }} />
                          <Text style={styles.visitActionText}>
                            {language === 'ko' && '새로운 상담 시작하기'}
                            {language === 'en' && 'Tap the button to begin (free)'}
                            {language === 'es' && 'Iniciar una nueva consulta (gratis)'}
                            {language === 'jp' && '新しい相談を開始（無料）'}
                          </Text>
                        </>
                      )}
                    </View>
                    <Image
                      source={hasPreChannel ? require('../../../assets/ChatNowArrow.png') : require('../../../assets/StartArrow.png')}
                      style={styles.buttonArrowIcon}
                    />
                  </>
                )}
              </TouchableOpacity>
            </Shadow>

            {!isButtonLoading && !hasPreChannel && (
              <Text style={styles.symptomPromptText}>
                {readyToShareText}
              </Text>
            )}

            {!isButtonLoading && hasPreChannel && (
                <Text style={styles.chatReturnInfoText}>
                    {language === 'ko' ? '채팅방으로 돌아가려면 위 버튼을 누르세요.' :
                     language === 'es' ? 'Presione el botón para volver a la sala de chat.' :
                     language === 'jp' ? 'チャットルームに戻るには上のボタンを押してください' :
                     'Click the button above to return to the chat room'}
                </Text>
            )}

            {!isButtonLoading && hasPreChannel && (
              <View style={styles.loadingGifContainer}>
                <Image
                  source={require('../../../assets/loading_100.gif')}
                  style={styles.loadingGif}
                  resizeMode="contain"
                />
              </View>
            )}
          </>
        )}
      </View>

      <Modal
        animationType="none"
        transparent={true}
        visible={_isActualModalVisible}
        onRequestClose={() => {
          if (!isModalButtonLoading) {
            setShowPreExamRecordModal(false);
          }
        }}
      >
        <TouchableWithoutFeedback onPress={() => {
            if (!isModalButtonLoading) {
              setShowPreExamRecordModal(false);
            }
        }}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback onPress={() => { }}>
              <Animated.View
                style={[
                  styles.modalContainer,
                  {
                    transform: [{ translateY: slideAnim }],
                  },
                ]}
              >
                <Text style={styles.modalTitle}>
                  {language === 'ko' ? '이전 ' : language === 'es' ? 'Tiene un registro de ' : 'You have a '}
                  <Text style={styles.modalTitleHighlight}>
                    {language === 'ko' ? '예진' : language === 'es' ? 'pre-examen' : 'pre-exam'}
                  </Text>
                  {language === 'ko' ? ' 기록이 있습니다' : language === 'es' ? '' : ' record'}
                </Text>

                {preExamRecordInfo.date && (
                  <Text style={styles.modalSubtitle}>
                    {language === 'ko' ? `이전 상담 기록:\n` :
                    language === 'es' ? `Tiene un registro de pre-consulta\nde ` :
                    `You have a pre-consultation record\n`}
                    <Text style={styles.modalSubtitleDateHighlight}>
                      {language === 'ko' ? preExamRecordInfo.date :
                       language === 'es' ? preExamRecordInfo.date :
                       `from ${preExamRecordInfo.date}`}
                    </Text>
                  </Text>
                )}

                <Text style={styles.modalQuestion}>
                  {language === 'ko' ? '이어서 진행하시겠습니까?' :
                  language === 'es' ? '¿Desea continuar desde donde lo dejó?' :
                  'Would you like to continue from where you left off?'}
                </Text>

                <View style={styles.modalButtonRow}>
                  <TouchableOpacity
                    style={[styles.modalButtonBase, styles.modalButtonContinue]}
                    onPress={handleModalContinue}
                    disabled={isModalButtonLoading}
                  >
                    {isModalButtonLoading ? <ActivityIndicator color="#333333" /> : <Text style={styles.modalButtonContinueText}>
                      {language === 'ko' ? '이어하기' : language === 'es' ? 'Continuar' : 'Continue'}
                    </Text>}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButtonBase, styles.modalButtonStartNew]}
                    onPress={handleModalStartNew}
                    disabled={isModalButtonLoading}
                  >
                    {isModalButtonLoading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.modalButtonStartNewText}>
                      {language === 'ko' ? '새로 시작' : language === 'es' ? 'Empezar de nuevo' : 'Start New'}
                    </Text>}
                  </TouchableOpacity>
                </View>
              </Animated.View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Language Selection Modal - Using Modal component to appear above everything */}
      <Modal
        animationType="none"
        transparent={true}
        visible={isLanguageModalVisible}
        onRequestClose={() => setIsLanguageModalVisible(false)}
      >
        <View style={styles.languageModalContainer}>
          <TouchableOpacity 
            style={styles.languageModalOverlay}
            activeOpacity={1}
            onPress={() => setIsLanguageModalVisible(false)}
          />
          <Animated.View 
            style={[
              styles.bottomSheetModal,
              {
                transform: [{
                  translateY: languageSlideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [400, 0],
                  }),
                }],
              },
            ]}
          >
            <Text style={styles.languageModalTitle}>
              {language === 'ko' ? '언어 선택' :
               language === 'es' ? 'Seleccionar idioma' :
               language === 'jp' ? '言語を選択' :
               'Select Language'}
            </Text>
            {languageOptions.map((option) => (
              <TouchableOpacity
                key={option.code}
                style={[
                  styles.languageModalOption,
                  language === option.code && styles.selectedLanguageModalOption
                ]}
                onPress={() => {
                  setLanguage(option.code);
                  setIsLanguageModalVisible(false);
                }}
              >
                <Text
                  style={[
                    styles.languageModalOptionText,
                    language === option.code && styles.selectedLanguageModalOptionText
                  ]}
                >
                  {option.label}
                </Text>
                {language === option.code && (
                  <Image
                    source={require('../../../assets/DropDownCheck2.png')}
                    style={styles.checkIcon}
                  />
                )}
              </TouchableOpacity>
            ))}
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
    <FloatingChatButton
      visible={(currentConsultationStatus === 'MAIN_CONSULTATION_IN_PROGRESS' && mainConsultationChannelUrl !== null) ||
               currentConsultationStatus === 'MAIN_CONSULTATION_WAIT' ||
               currentConsultationStatus === 'PRE_EXAMINATION_IN_PROGRESS'}
      status={currentConsultationStatus}
      medicalDepartment={matchingInfo.department}
      onPress={() => {
        if (currentConsultationStatus === 'PRE_EXAMINATION_IN_PROGRESS' && channelUrl) {
          navigation.navigate(Routes.GroupChannel, {
            channelUrl: channelUrl,
          });
        } else if (mainConsultationChannelUrl) {
          navigation.navigate(Routes.GroupChannel, {
            channelUrl: mainConsultationChannelUrl,
          });
        }
      }}
    />
    </>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'white',
  },
  headerContainer: {
    height: normalizeHeight(84),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: normalize(20),
    zIndex: 1,
    borderTopWidth: 0,
    borderTopColor: 'transparent',
    ...Platform.select({
      ios: {
        shadowColor: '#2E7C9A',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.08,
        shadowRadius: 3,
      },
      android: {
        elevation: 2,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
      },
    }),
  },
  logoText: {
    color: '#01B6CD',
    fontSize: normalizeFont(30),
    fontFamily: 'Figtree-ExtraBold',
  },
  languageSelectorContainer: {
    position: 'relative',
    zIndex: 2,
  },
  languageSelectorWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: normalize(12),
  },
  languageIcon: {
    width: normalize(45),
    height: normalizeHeight(45),
  },
  languageText: {
    fontSize: normalizeFont(16),
    lineHeight: normalizeHeight(22),
    color: 'black',
    fontFamily: 'Figtree-Regular',
    marginLeft: normalize(5),
    paddingVertical: normalize(2)
  },
  dropdownContent: {
    position: 'absolute',
    top: normalizeHeight(50),
    right: -10,
    backgroundColor: 'white',
    borderRadius: 10,
    width: normalize(120),
    paddingVertical: normalizeHeight(5),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    zIndex: 999,
    elevation: 20,
  },
  languageOption: {
    paddingVertical: normalizeHeight(10),
    paddingHorizontal: normalize(15),
  },
  languageOptionText: {
    fontSize: normalizeFont(14),
    lineHeight: normalize(16),
    color: '#333',
    fontFamily: 'Figtree-Regular',
  },
  selectedLanguageOptionText: {
    color: '#01B6CD',
    fontFamily: 'Figtree-Bold',
  },
  container: {
    flex: 1,
    paddingHorizontal: normalize(20),
    paddingTop: normalizeHeight(30),
    backgroundColor: '#F1F9FC',
  },
  greetingContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: normalizeHeight(10),
    marginTop: normalizeHeight(20),
    paddingHorizontal: normalize(30),
  },
  matchingText: {
    fontSize: normalizeFont(16),
    color: '#4B5354',
    fontFamily: 'Figtree-Regular',
    textAlign: 'left',
    lineHeight: normalizeHeight(30)
  },
  userNameHighlight: {
    fontSize: normalizeFont(32),
    fontFamily: 'Figtree-ExtraBold',
    color: '#4B5354',
    lineHeight: normalizeHeight(38),
  },
  hiImage: {
    width: 30,
    height: 32,
    marginLeft: normalize(10),
    marginTop: normalizeHeight(25),
  },
  eventIcon: {
    alignSelf: 'flex-end',
    width: normalize(120),
    height: normalizeHeight(80),
    marginRight: normalize(40),
    marginBottom: normalizeHeight(-15),
  },
  startButton: {
    borderRadius: 30,
    backgroundColor: '#01B6CD',
    width: normalize(331),
    paddingVertical: normalizeHeight(15),
    paddingHorizontal: normalize(20),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: normalizeHeight(80),
  },
  loadingButton: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonTextContainer: {},
  buttonArrowIcon: {
    width: normalize(24),
    height: normalize(24),
    resizeMode: 'contain',
    marginLeft: normalize(10),
  },
  startButtonText: {
    color: 'white',
    textAlign: 'left',
    fontSize: normalizeFont(24),
    fontFamily: 'Figtree-Bold',
    lineHeight: normalizeHeight(28),
    marginVertical: 6,
  },
  visitActionText: {
    fontSize: normalizeFont(14),
    lineHeight: normalizeFont(16),
    fontFamily: 'Figtree-Regular',
    marginTop: normalizeHeight(4),
    color: 'white',
  },
  chatNowButton: {
    backgroundColor: 'white',
    height: normalizeHeight(100),
    borderWidth: 3,
    borderColor: '#01B6CD',
  },
  ExamButtonText: {
    color: '#01B6CD',
    textAlign: 'left',
    fontSize: 24,
    fontFamily: 'Figtree-Bold',
    lineHeight: 29
  },
  ExamActionText: {
    fontSize: normalizeFont(14),
    lineHeight: normalizeFont(16),
    fontFamily: 'Figtree-Regular',
    marginTop: normalizeHeight(4),
    color: '#01B6CD',
  },
  symptomPromptText: {
    marginTop: normalizeHeight(15),
    fontSize: normalizeFont(14),
    lineHeight: normalizeHeight(20),
    color: '#9CABAD',
    fontFamily: 'Figtree-Regular',
    textAlign: 'center',
    alignSelf: 'center',
  },
  chatReturnInfoText: {
    marginTop: normalizeHeight(10),
    fontSize: normalizeFont(14),
    lineHeight: normalizeHeight(20),
    color: '#9CABAD',
    fontFamily: 'Figtree-Regular',
    textAlign: 'center',
    paddingHorizontal: normalize(20),
    alignSelf: 'center',
  },
  loadingGifContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: normalizeHeight(120),
  },
  loadingGif: {
    width: normalize(100),
    height: normalizeHeight(100),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: 'white',
    borderTopLeftRadius: normalize(20),
    borderTopRightRadius: normalize(20),
    paddingHorizontal: normalize(25),
    paddingTop: normalizeHeight(30),
    paddingBottom: normalizeHeight(Platform.OS === 'ios' ? 35 : 25),
    width: '100%',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: normalizeFont(23),
    lineHeight: normalizeFont(27),
    fontFamily: 'Figtree-SemiBold',
    color: '#333333',
    textAlign: 'left',
    alignSelf: 'stretch',
    marginBottom: normalizeHeight(20),
  },
  modalTitleHighlight: {
    fontFamily: 'Figtree-SemiBold',
    color: '#01B6CD',
  },
  modalSubtitle: {
    fontSize: normalizeFont(17),
    fontFamily: 'Figtree-Regular',
    color: '#839699',
    textAlign: 'left',
    alignSelf: 'stretch',
    marginBottom: normalizeHeight(20),
    lineHeight: normalizeHeight(22),
  },
  modalSubtitleDateHighlight: {
    fontFamily: 'Figtree-Bold',
  },
  modalQuestion: {
    fontSize: normalizeFont(17),
    lineHeight: normalizeHeight(22),
    fontFamily: 'Figtree-Regular',
    color: '#839699',
    textAlign: 'left',
    alignSelf: 'stretch',
    marginBottom: normalizeHeight(25),
  },
  modalButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  modalButtonBase: {
    flex: 1,
    borderRadius: normalize(12),
    paddingVertical: normalizeHeight(15),
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: normalize(5),
  },
  modalButtonContinue: {
    backgroundColor: '#E7E7E7',
  },
  modalButtonContinueText: {
    fontSize: normalizeFont(17),
    fontFamily: 'Figtree-SemiBold',
    color: '#839699',
  },
  modalButtonStartNew: {
    backgroundColor: '#01B6CD',
  },
  modalButtonStartNewText: {
    fontSize: normalizeFont(17),
    fontFamily: 'Figtree-SemiBold',
    color: 'white',
  },
  matchingWrapper: {
    marginTop: normalizeHeight(40),
    marginHorizontal: normalize(20),
    alignItems: 'center',
  },
  matchingContainer: {
    backgroundColor: '#FFFFFF',
    borderWidth: 5,
    borderColor: '#01B6CD',
    borderRadius: normalize(20),
    padding: normalize(20),
    paddingHorizontal: normalize(30),
    alignItems: 'center',
    marginBottom: normalizeHeight(10),
    minWidth: normalize(200),
    maxWidth: normalize(250),
  },
  departmentIcon: {
    width: normalize(80),
    height: normalizeHeight(80),
    marginBottom: normalizeHeight(10),
  },
  departmentName: {
    fontSize: normalizeFont(18),
    fontFamily: 'Figtree-Bold',
    color: '#01B6CD',
    marginBottom: 0,
    lineHeight: normalizeFont(22),
  },
  matchingTitle: {
    fontSize: normalizeFont(32),
    fontFamily: 'Figtree-ExtraBold',
    color: '#2E7C9A',
    marginBottom: normalizeHeight(10),
    textAlign: 'center',
    lineHeight: normalizeFont(38),
  },
  matchingSubtitle: {
    fontSize: normalizeFont(16),
    fontFamily: 'Figtree-Regular',
    color: '#6B7677',
    marginBottom: normalizeHeight(100),
    textAlign: 'center',
    lineHeight: normalizeFont(22),
  },
  loadingIcon: {
    width: normalize(100),
    height: normalizeHeight(100),
    marginTop: normalizeHeight(-20),
  },
  languageModalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  languageModalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)', // Semi-transparent black overlay
  },
  bottomSheetModal: {
    backgroundColor: 'white',
    borderTopLeftRadius: normalize(20),
    borderTopRightRadius: normalize(20),
    paddingTop: normalizeHeight(25),
    paddingBottom: normalizeHeight(40),
    paddingHorizontal: normalize(20),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 10,
  },
  languageModalTitle: {
    fontSize: normalizeFont(23),
    fontFamily: 'Figtree-SemiBold',
    color: '#2F3637',
    marginBottom: normalizeHeight(20),
    textAlign: 'left',
    lineHeight: normalizeFont(30),
  },
  languageModalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: normalizeHeight(18),
  },
  selectedLanguageModalOption: {
    backgroundColor: 'transparent',
  },
  languageModalOptionText: {
    fontSize: normalizeFont(18),
    lineHeight: normalizeFont(26),
    fontFamily: 'Figtree-Regular',
    color: '#839699',
    flex: 1,
  },
  selectedLanguageModalOptionText: {
    color: '#839699',
  },
  checkIcon: {
    width: normalize(20),
    height: normalizeHeight(20),
    resizeMode: 'contain',
  },
});

export default ChooseClinicScreen;