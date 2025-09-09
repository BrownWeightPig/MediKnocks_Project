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
import { APP_IP, APP_PORT, AUTH_PORT } from '../../../../App';
import { Shadow } from 'react-native-shadow-2';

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
  const { navigation } = useAppNavigation();

  const [hasPreChannel, setHasPreChannel] = useState(false);
  const [channelUrl, setChannelUrl] = useState<string | null>(null);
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
    isFollowUpAvailable: boolean;
  }>({
    date: null,
    channelUrl: null,
    isFollowUpAvailable: false,
  });
  const [_isActualModalVisible, _setActualModalVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  
  const [isMatchingInProgress, setIsMatchingInProgress] = useState(false);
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
          return;
        }
        setIsLoading(true);
        try {
          console.log('유저 email (클라이언트): ', userInfo.email);
          const res = await axios.post(`http://${APP_IP}:${AUTH_PORT}/UserProfile/getUserPreStatus`, {
            userEmail: userInfo.email,
          });

          console.log('예진 상담사 화면 결정 결과 (클라이언트): ', JSON.stringify(res.data, null, 2));

          if (res.data.success === false) {
            console.warn('getUserPreStatus API가 success:false를 반환했습니다:', res.data.message);
            setIsMatchingInProgress(false);
            setHasPreChannel(false);
            setChannelUrl(null);
            setIsAwaitingPrePayment(false);
            setPaymentDueTime(null);
            setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false });
            setIsLoading(false);
            return;
          }

          const {
            medical_history_id: apiResponseMedicalHistoryId,
            userPreStatus,
            userStatus,
            user_followUp,
            userChannelUrl: userChannelUrlFromApi,
            payment_due_time: paymentDueTimeFromApi,
            preFollowUp_ChannelUrl: preFollowUpChannelUrlFromApi,
            userMedical,
            userSelectMedicalDep,
            matchingDepartment,
            estimatedWaitTime,
          } = res.data;
          
          console.log('=== 매칭 상태 정보 ===');
          console.log('userStatus (매칭 중 여부):', userStatus);
          console.log('userPreStatus (예진 상태):', userPreStatus);
          console.log('userSelectMedicalDep (선택한 진료과):', userSelectMedicalDep);
          console.log('matchingDepartment (매칭 진료과 - legacy):', matchingDepartment);
          console.log('예상 대기 시간:', estimatedWaitTime);
          console.log('====================');

          if (userMedical && userMedical.emrInfo && Array.isArray(userMedical.emrInfo) && userMedical.emrInfo.length > 0) {
            const emrDetails = userMedical.emrInfo[0];
          } else if (apiResponseMedicalHistoryId) {
            console.log('No EMR details found in userMedical.emrInfo, but found root medical_history_id. Passing this ID to GroupChannelScreen.');
          } else {
            console.log('Neither userMedical.emrInfo nor a root medical_history_id was found. Setting EMR data for nav to null.');
          }
          
          // Update state based on matching status
          // Check for channel URL first - if it exists, show chat button regardless of status
          if (userChannelUrlFromApi && typeof userChannelUrlFromApi === 'string' && userChannelUrlFromApi.trim() !== "") {
            console.log('📱 채널 URL 존재 - 채팅 버튼 표시:', userChannelUrlFromApi);
            console.log('userStatus:', userStatus, 'userPreStatus:', userPreStatus);
            
            // Determine if it's full consultation or pre-examination
            // If userStatus is true OR both are true → consultation
            // If only userPreStatus is true → pre-examination
            const isConsultation = userStatus === true; // true면 상담, false면 사전 상담
            
            setIsMatchingInProgress(false);
            setHasPreChannel(true);
            setChannelUrl(userChannelUrlFromApi.trim());
            setIsFullConsultation(isConsultation);
            setIsAwaitingPrePayment(!!(paymentDueTimeFromApi && typeof paymentDueTimeFromApi === 'string' && paymentDueTimeFromApi.trim() !== ""));
            setPaymentDueTime((paymentDueTimeFromApi && typeof paymentDueTimeFromApi === 'string' && paymentDueTimeFromApi.trim() !== "") ? paymentDueTimeFromApi.trim() : null);
            setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false });
          } else if (userStatus === true) {
            console.log('🔄 매칭 중 상태로 UI 변경');
            setIsMatchingInProgress(true);
            setMatchingInfo({
              status: 'matching',
              department: userSelectMedicalDep || matchingDepartment || 'General',
              estimatedTime: estimatedWaitTime || '5-10 minutes',
            });
            setHasPreChannel(false);
            setChannelUrl(null);
            setIsFullConsultation(true); // userStatus true면 상담
            setIsAwaitingPrePayment(false);
            setPaymentDueTime(null);
            setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false });
          } else if (userPreStatus === true) {
            setIsMatchingInProgress(false);
            setHasPreChannel(true);
            setIsFullConsultation(false); // userPreStatus만 true면 사전 상담
            let targetChannelUrl = null;
            if (userChannelUrlFromApi && typeof userChannelUrlFromApi === 'string' && userChannelUrlFromApi.trim() !== "") {
              targetChannelUrl = userChannelUrlFromApi.trim();
            }
            else if (preFollowUpChannelUrlFromApi && typeof preFollowUpChannelUrlFromApi === 'string' && preFollowUpChannelUrlFromApi.trim() !== "") {
              targetChannelUrl = preFollowUpChannelUrlFromApi.trim();
            }
            setChannelUrl(targetChannelUrl);
            setIsAwaitingPrePayment(!!(paymentDueTimeFromApi && typeof paymentDueTimeFromApi === 'string' && paymentDueTimeFromApi.trim() !== ""));
            setPaymentDueTime((paymentDueTimeFromApi && typeof paymentDueTimeFromApi === 'string' && paymentDueTimeFromApi.trim() !== "") ? paymentDueTimeFromApi.trim() : null);
            setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false }); 
          } else { 
            setIsMatchingInProgress(false);
            setHasPreChannel(false);
            setChannelUrl(null);
            setIsFullConsultation(false); // Reset to default
            setIsAwaitingPrePayment(false);
            setPaymentDueTime(null);

            const emrInfoForDate = userMedical?.emrInfo?.[0]; 

            if (user_followUp === true && preFollowUpChannelUrlFromApi && typeof preFollowUpChannelUrlFromApi === 'string' && preFollowUpChannelUrlFromApi.trim() !== "") {
              let recordDate: string | null = null;
              if (emrInfoForDate && emrInfoForDate.createdAt) {
                recordDate = formatDateForModal(emrInfoForDate.createdAt);
              } else if (userMedical && userMedical.createdAt) { 
                console.warn("emrInfo[0].createdAt is missing for date formatting, falling back to userMedical.createdAt");
                recordDate = formatDateForModal(userMedical.createdAt);
              }

              setPreExamRecordInfo({
                date: recordDate,
                channelUrl: preFollowUpChannelUrlFromApi.trim(),
                isFollowUpAvailable: true,
              });
            } else {
              setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false });
            }
          }
        } catch (err: any) {
          console.error('❌ getUserPreStatus 에러 (클라이언트 전체 에러 객체):', err.isAxiosError ? err.toJSON() : err);
          setIsMatchingInProgress(false);
          setHasPreChannel(false);
          setChannelUrl(null);
          setIsFullConsultation(false);
          setIsAwaitingPrePayment(false);
          setPaymentDueTime(null);
          setPreExamRecordInfo({ date: null, channelUrl: null, isFollowUpAvailable: false });
        } finally {
          setIsLoading(false);
        }
      };
      checkPreStatus();
    }, [userInfo.email, language]) 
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
    try {
        const res = await axios.post(`http://${APP_IP}:${APP_PORT}/pre_MedicationDepCall`, {
          userEmail: userInfo.email,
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
    } catch (error) {
        console.error('❌ _startNewPreExamination 에러:', error);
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
      if (hasPreChannel) {
        if (channelUrl) {
          console.log('기존 채널 또는 fallback 채널로 이동 시도:', channelUrl, 'Payment Due:', paymentDueTime);
          navigation.navigate(Routes.GroupChannel, {
            channelUrl: channelUrl,
            paymentDueTime: paymentDueTime,
          });
        } else {
          console.error('hasPreChannel is true, but channelUrl is null. Cannot navigate.');
          Alert.alert(
            language === 'ko' ? '오류' : 'Error',
            language === 'ko' ? '채널 정보를 가져오는 데 실패했습니다. 잠시 후 다시 시도해주세요.' : 'Failed to get channel information. Please try again shortly.'
          );
        }
        return;
      }

      if (preExamRecordInfo.isFollowUpAvailable) {
        console.log('Follow-up available, no active pre-channel. Showing modal. preExamRecordInfo:', preExamRecordInfo);
        await _startNewPreExamination();
        setIsButtonLoading(false);
        return;
      }

      console.log('No active pre-channel, no follow-up modal. Starting new pre-examination. preExamRecordInfo:', preExamRecordInfo);
      await _startNewPreExamination();

    } catch (error) {
      console.error('❌ 채널 이동 또는 생성 실패 (handlePrimaryButtonPress):', error);
      Alert.alert(
        language === 'ko' ? '오류' : 'Error',
        language === 'ko' ? '진행에 실패했습니다.' : 'Failed to proceed.'
      );
    } finally {
      if (!showPreExamRecordModal) {
         setIsButtonLoading(false);
      }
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
          });

          const followUpResponse = await axios.post(`http://${APP_IP}:${APP_PORT}/pre_MedicationDepCall/follow_up`, {
            userEmail: userInfo.email,
            preFollowUp_ChannelUrl: followUp_ChannelUrl,
            preFollowUp_MH_id: followUp_MH_id,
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
    <SafeAreaView style={styles.safeArea}>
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
                    'Pediatrics': require('../../../assets/Active_Pediatrics.png'),
                    'Physical_Medicine_and_Rehabilitation': require('../../../assets/Active_Physical_Medicine_and_Rehabilitation.png'),
                    'Plastic_Surgery': require('../../../assets/Active_Plastic_Surgery.png'),
                    'Psychiatry': require('../../../assets/Active_Psychiatry.png'),
                    'Pulmonology': require('../../../assets/Active_Pulmonology.png'),
                    'Rheumatology': require('../../../assets/Active_Rheumatology.png'),
                    'Urology': require('../../../assets/Active_Urology.png'),
                    'I_dont_know': require('../../../assets/Active_Idontknow.png'),
                  };
                  
                  // Use first department if array provided
                  let departmentToShow = '';
                  if (Array.isArray(matchingInfo.department)) {
                    departmentToShow = matchingInfo.department[0] || 'I_dont_know';
                  } else if (typeof matchingInfo.department === 'string' && matchingInfo.department) {
                    departmentToShow = matchingInfo.department;
                  } else {
                    departmentToShow = 'I_dont_know';
                  }
                  
                  const departmentKey = departmentToShow.replace(/ /g, '_');
                  const departmentImage = departmentImages[departmentKey] || require('../../../assets/Active_Idontknow.png');
                  
                  // Display text with underscores converted to spaces
                  const displayText = departmentToShow.replace(/_/g, ' ');
                  
                  return (
                    <>
                      <Image
                        source={departmentImage}
                        style={styles.departmentIcon}
                        resizeMode="contain"
                      />
                      <Text style={styles.departmentName}>
                        {displayText}
                      </Text>
                    </>
                  );
                })()}
              </View>
              
              <Text style={styles.matchingTitle}>
                {language === 'ko' ? '의사와 매칭 중' :
                 language === 'es' ? 'Emparejando con el doctor' :
                 language === 'jp' ? '医師とマッチング中' :
                 'Matching with doctor'}
              </Text>
              
              <Text style={styles.matchingSubtitle}>
                {language === 'ko' ? '증상에 맞는 의사를 찾고 있습니다' :
                 language === 'es' ? 'Buscando un médico que se ajuste a su enfermedad' :
                 language === 'jp' ? '症状に合った医師を探しています' :
                 'Looking for a doctor who fits your illness'}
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
                            {isAwaitingPrePayment
                              ? (
                                  isFullConsultation
                                    ? (
                                        language === 'ko' ? '상담 결제 대기 중' :
                                        language === 'es' ? 'Pago de consulta pendiente' :
                                        language === 'jp' ? '相談の支払い待ち' :
                                        'Awaiting consultation payment'
                                      )
                                    : (
                                        language === 'ko' ? '사전 상담 결제 대기 중' :
                                        language === 'es' ? 'Pago de Pre-examen pendiente' :
                                        language === 'jp' ? '事前診察の支払い待ち' :
                                        'Awaiting Pre-examination payment'
                                      )
                                )
                              : (
                                  isFullConsultation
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
        animationType="slide"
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
          <View style={styles.bottomSheetModal}>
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
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F1F9FC',
  },
  headerContainer: {
    height: normalizeHeight(84),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: normalize(20),
    zIndex: 1,
    shadowColor: '#2E7C9A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6,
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
    lineHeight: normalizeHeight(18),
    color: 'black',
    fontFamily: 'Figtree-Regular',
    marginLeft: normalize(5)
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
    alignItems: 'center',
    marginBottom: normalizeHeight(10),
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
  },
  matchingTitle: {
    fontSize: normalizeFont(32),
    fontFamily: 'Figtree-ExtraBold',
    color: '#2E7C9A',
    marginBottom: normalizeHeight(10),
    textAlign: 'center',
  },
  matchingSubtitle: {
    fontSize: normalizeFont(16),
    fontFamily: 'Figtree-Regular',
    color: '#6B7677',
    marginBottom: normalizeHeight(100),
    textAlign: 'center',
  },
  loadingIcon: {
    width: normalize(100),
    height: normalizeHeight(100),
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
    lineHeight: normalizeFont(22),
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