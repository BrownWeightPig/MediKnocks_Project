import React, { useEffect, useId, useLayoutEffect, useRef, useState, useContext, useCallback, useMemo } from 'react';
import {
  Keyboard,
  ScrollView,
  ActivityIndicator,
  FlatList,
  StyleSheet,
  View,
  Modal,
  TouchableOpacity,
  Text,
  BackHandler,
  Platform,
  Linking,
  Image,
  Alert,
  Dimensions,
  StatusBar,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRootContext } from '../../../contexts/RootContext';
import { GroupChannel, GroupChannelHandler, MessageCollection, MessageCollectionInitPolicy } from '@sendbird/chat/groupChannel';
import { BaseMessage, FileMessage, UserMessage } from '@sendbird/chat/message';
import AdminMessageView from '../../../components/AdminMessageView';
import FileMessageView from '../../../components/FileMessageView';
import UserMessageView from '../../../components/UserMessageView';
import { isSendableMessage } from '../../../libs/utils';
import { Routes, useAppNavigation } from '../../../libs/navigation';
import { notificationHandler } from '../../../libs/notifications';
import WebSocketManager from '../../../services/WebSocketManager';
import { logger } from '../../../libs/logger';
import SendInput from '../../../components/SendInput';
import { UserContext } from '../../../contexts/UserContext';
import { getFileType,useForceUpdate } from '@sendbird/uikit-utils';
import { WebView } from 'react-native-webview';
import { format } from 'date-fns';
import { useLanguage } from '../../../contexts/LanguageContext';
import axios from 'axios';
import { SendbirdCalls } from '@sendbird/calls-react-native';
import { APP_IP, APP_PORT } from '../../../../App';
import { useFocusEffect } from '@react-navigation/native';
import { GroupCallRoomScreen } from './VideoCall';
import { normalizeFont, normalize, normalizeHeight } from '../Clinic/ChooseClinicScreen';
import StepMessage from '../../../components/StepProcess/StepMessage';
import { SendInputHandle } from '../../../components/SendInput';
import PreviousInfoModal from '../../../components/PreviousInfoModal';
import Video from 'react-native-video';
import AsyncStorage from '@react-native-async-storage/async-storage';

const isVideoType = (type?: string): boolean => {
    if (!type) return false;
    return getFileType(type) === 'video';
};

const isImageType = (type?: string): boolean => {
    if (!type) return false;
    return getFileType(type) === 'image';
}

// Chat screen for group channel with pre-examination steps and video calling
const GroupChannelScreen: React.FC = () => {
  const statusBarHeight = StatusBar.currentHeight;
  const handlerId = useId();
  const { userInfo } = useContext(UserContext)!;
  const isUserFemaleForModal = useMemo(() => userInfo?.gender?.toLowerCase() === 'female', [userInfo?.gender]);
  const { sdk } = useRootContext();
  const { navigation, params } = useAppNavigation<Routes.GroupChannel>();
  const rerender = useForceUpdate();
  const [state, setState] = useState<{ channel: GroupChannel; collection: MessageCollection } | undefined>();
  const [loading, setLoading] = useState(true);
  const [showPdf, setShowPdf] = useState(false);
  const [pdfUri, setPdfUri] = useState<string | null>(null);
  const { language } = useLanguage();
  const [isTyping, setIsTyping] = useState(false);
  const [ratingChecked, setRatingChecked] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);

  const [videoMode, setVideoMode] = useState<'half' | 'full' | 'floating'>('half');
  const [showVideoCall, setShowVideoCall] = useState(false);
  const [callId, setCallId] = useState<string | null>(null);
  const screenHeight = Dimensions.get('window').height;

  const [responseTimeLabel, setResponseTimeLabel] = useState('');
  const [isWithinTexasHours, setIsWithinTexasHours] = useState(false);
  const floatingHeight = 83;
  const flatListRef = useRef<FlatList<BaseMessage>>(null);

  const [isFrozen, setIsFrozen] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [rating, setRating] = useState<number>(0);

  const [roomId, setRoomId] = useState<string>('');
  
  const [currentStep, setCurrentStep] = useState(-1);
  const [step1Value, setStep1Value] = useState('');
  const [step2Feet, setStep2Feet] = useState('');
  const [step2Inch, setStep2Inch] = useState('');
  const [step6Text, setStep6Text] = useState('');

  const sendInputRef = useRef<SendInputHandle>(null);

  const [isPreviousInfoModalVisible, setIsPreviousInfoModalVisible] = useState(false);
  const [isSavingEmr, setIsSavingEmr] = useState(false);
  const [showCallButton, setShowCallButton] = useState(false);
  const [isLeaveModalVisible, setIsLeaveModalVisible] = useState(false);
  const [isLeaveConfirmModalVisible, setIsLeaveConfirmModalVisible] = useState(false);
  const [consultationStatus, setConsultationStatus] = useState<string>('');
  const [prescriptionData, setPrescriptionData] = useState<any>(null);

  const API_BASE_URL = `http://${APP_IP}:${APP_PORT}/PreExamChat`;
  const [isMediaModalVisible, setIsMediaModalVisible] = useState(false);
  const [selectedMediaMessage, setSelectedMediaMessage] = useState<FileMessage | null>(null);
  const [isVideoLoading, setIsVideoLoading] = useState(false);
  const insets = useSafeAreaInsets();
  const videoRef = useRef<Video>(null);
  const slideAnim = useRef(new Animated.Value(Dimensions.get('window').height)).current;

  useEffect(() => {
    if (isLeaveModalVisible) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: Dimensions.get('window').height,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
}, [isLeaveModalVisible, slideAnim]);

  const texts = useMemo(() => ({
    en: { loadingMessages: 'Loading messages...', noMessages: 'No messages yet.', scrollToBottom: '⬇', leaveChannel: 'Leave Channel', invite: 'Invite', pdfError: 'Failed to load PDF.', videoError: 'Video Error', couldNotLoadVideo: 'Could not load video.', loadingCompleted: 'Loading completed!', modalTitle: 'Finish the treatment', modalDescription: 'Consultation is ended.\nYou can check your\ndiagnosis name and prescription in \'History\'', endCall: 'End Call', yes: 'Yes', confirm: 'Confirm',    lbs: 'lbs', 
    feet: 'ft', 
    inch: 'in',
    leaveModalTitle: 'End the pre-examination',
    leaveModalDescription: 'Your information will be saved automatically, and you can resume the session from the main screen whenever you\'d like',
    cancel: 'Cancel',
    end: 'End',
    preExamination: 'Pre-examination',
    examination: 'Examination',
    responseTime: 'Response time',
    leave: 'Leave',
    error: 'Error',
    channelMissing: 'Channel information is missing.'
    },
    es: { loadingMessages: 'Cargando mensajes...', noMessages: 'No hay mensajes todavía.', scrollToBottom: '⬇', leaveChannel: 'Salir del canal', invite: 'Invitar', pdfError: 'Error al cargar el PDF.', videoError: 'Error de Video', couldNotLoadVideo: 'No se pudo cargar el video.', loadingCompleted: '¡Carga completada!', modalTitle: 'Terminar el tratamiento', modalDescription: 'La consulta ha terminado.\nPuedes verificar el\nnombre de tu diagnóstico y la receta en "Historial".', endCall: 'Finalizar llamada', yes: 'Sí', confirm: 'Confirmar',     lbs: 'libras',
    feet: 'pies',
    inch: 'pulg',
    leaveModalTitle: 'Finalizar el pre-examen',
    leaveModalDescription: 'Tu información se guardará automáticamente y podrás reanudar la sesión desde la pantalla principal cuando quieras',
    cancel: 'Cancelar',
    end: 'Finalizar',
    preExamination: 'Pre-examen',
    examination: 'Examen',
    responseTime: 'Tiempo de respuesta',
    leave: 'Salir',
    error: 'Error',
    channelMissing: 'Falta información del canal.'
    },
    ko: { loadingMessages: '메시지를 불러오는 중...', noMessages: '아직 메시지가 없습니다.', scrollToBottom: '⬇', leaveChannel: '채널 나가기', invite: '초대', pdfError: 'PDF를 불러오지 못했습니다.', videoError: '비디오 오류', couldNotLoadVideo: '비디오를 로드할 수 없습니다.', loadingCompleted: '불러오기 완료!', modalTitle: '진료 종료', modalDescription: '진료가 종료되었습니다.\n진단명과 처방전은 \'기록\'에서\n확인할 수 있습니다.', endCall: '통화 종료', yes: '예', confirm: '확인', lbs: '파운드',
    feet: '피트',
    inch: '인치',
    leaveModalTitle: '예진 종료',
    leaveModalDescription: '정보가 자동으로 저장되며 메인 화면에서 언제든지 예진을 재개할 수 있습니다',
    cancel: '취소',
    end: '종료',
    preExamination: '예진',
    examination: '진료',
    responseTime: '상담 시간',
    leave: '나가기',
    error: '오류',
    channelMissing: '채널 정보가 없습니다.'
    },
    jp: { loadingMessages: 'メッセージを読み込み中...', noMessages: 'まだメッセージがありません。', scrollToBottom: '⬇', leaveChannel: 'チャンネルを退出', invite: '招待', pdfError: 'PDFの読み込みに失敗しました。', videoError: 'ビデオエラー', couldNotLoadVideo: 'ビデオを読み込めませんでした。', loadingCompleted: '読み込み完了！', modalTitle: '診療終了', modalDescription: '診療が終了しました。\n診断名と処方箋は「履歴」で\n確認できます。', endCall: '通話終了', yes: 'はい', confirm: '確認', lbs: 'ポンド',
    feet: 'フィート',
    inch: 'インチ',
    leaveModalTitle: '予診を終了',
    leaveModalDescription: '情報は自動的に保存され、メイン画面からいつでも予診を再開できます',
    cancel: 'キャンセル',
    end: '終了',
    preExamination: '予診',
    examination: '診察',
    responseTime: '応答時間',
    leave: '退出',
    error: 'エラー',
    channelMissing: 'チャンネル情報がありません。'
    },
  }), []);

  const currentTexts = useMemo(() => texts[language] || texts.en, [texts, language]);


  // Load prescription data from AsyncStorage
  useEffect(() => {
    const loadPrescriptionData = async () => {
      if (params?.channelUrl) {
        try {
          const key = `EndList_${params.channelUrl}`;
          console.log('[Prescription] Loading prescription data for key:', key);
          const storedData = await AsyncStorage.getItem(key);
          if (storedData) {
            const parsedData = JSON.parse(storedData);
            console.log('[Prescription] Loaded prescription data from AsyncStorage:', parsedData);
            setPrescriptionData(parsedData);
          } else {
            console.log('[Prescription] No prescription data found in AsyncStorage for key:', key);
          }
        } catch (error) {
          console.error('[Prescription] Error loading prescription data from AsyncStorage:', error);
        }
      }
    };
    loadPrescriptionData();
  }, [params?.channelUrl]);

  // Add WebSocket message handler for consultation status
  useEffect(() => {
    console.log('[GroupChannelScreen] Setting up WebSocket handler, userEmail:', userInfo?.email);
    console.log('[GroupChannelScreen] WebSocket connected?', WebSocketManager.isConnected());

    const handleWebSocketMessage = (message: any) => {
      console.log('[GroupChannelScreen] WebSocket message received:', JSON.stringify(message));

      // Check all possible status fields
      const status = message.consultationInfo?.status ||
                     message.status ||
                     message.data?.status ||
                     message.data?.consultationInfo?.status;

      if (status) {
        console.log('[GroupChannelScreen] Found status:', status);
        setConsultationStatus(status);
      } else {
        console.log('[GroupChannelScreen] No status found in message');
      }

      // Also check userSelectMedicalDep for consultation info
      if (message.userSelectMedicalDep) {
        console.log('[GroupChannelScreen] Found userSelectMedicalDep:', message.userSelectMedicalDep);
      }

      // Check for prescription data in WebSocket message
      if (message.prescription || message.data?.prescription) {
        const newPrescriptionData = message.prescription || message.data?.prescription;
        console.log('[GroupChannelScreen] Found prescription in WebSocket:', newPrescriptionData);
        setPrescriptionData(newPrescriptionData);

        // Also save to AsyncStorage
        if (params?.channelUrl) {
          AsyncStorage.setItem(`EndList_${params.channelUrl}`, JSON.stringify(newPrescriptionData))
            .catch(err => console.error('Error saving prescription to AsyncStorage:', err));
        }
      }
    };

    // Ensure WebSocket is connected
    if (!WebSocketManager.isConnected() && userInfo?.email) {
      console.log('[GroupChannelScreen] WebSocket not connected, connecting now...');
      WebSocketManager.connect(userInfo.email);

      // Wait for connection before sending status request
      setTimeout(() => {
        console.log('[GroupChannelScreen] Connection status after connect:', WebSocketManager.isConnected());
      }, 1000);
    }

    WebSocketManager.addMessageHandler(handleWebSocketMessage);

    // Request initial status after a small delay to ensure connection
    if (userInfo?.email) {
      setTimeout(() => {
        const statusMessage = {
          type: 'GET_STATUS',
          userEmail: userInfo.email
        };
        console.log('[GroupChannelScreen] Requesting initial status for:', userInfo.email);
        console.log('[GroupChannelScreen] WebSocket connected before send?', WebSocketManager.isConnected());
        WebSocketManager.send(statusMessage);
      }, 1000);
    }

    return () => {
      console.log('[GroupChannelScreen] Removing WebSocket handler');
      WebSocketManager.removeMessageHandler(handleWebSocketMessage);
    };
  }, [userInfo?.email]);
  // Open media modal for image/video viewing
  const openMediaModal = (message: FileMessage) => {
    setSelectedMediaMessage(message);
    setIsMediaModalVisible(true);
    if (isVideoType(message.type)) {
        setIsVideoLoading(true);
    }
  };

  const closeMediaModal = () => {
    setIsMediaModalVisible(false);
    setSelectedMediaMessage(null);
    setIsVideoLoading(false);
  };
  
  const onVideoLoadInModal = () => {
    setIsVideoLoading(false);
  };

  const onVideoErrorInModal = (e: any) => {
    console.error("Video Error:", e);
    Alert.alert(currentTexts.videoError, currentTexts.couldNotLoadVideo);
    closeMediaModal();
  }
  // Handle file message press - open media modal or PDF viewer
  const handleFileMessagePress = (message: FileMessage) => {
    // Handle prescription button click
    if (message.name === 'prescription_btn') {
      console.log('[handleFileMessagePress] Prescription button clicked, prescriptionData:', prescriptionData);

      if (prescriptionData && prescriptionData.prescription && prescriptionData.prescription.length > 0) {
        // prescription is an array of objects, get the prescription URL from the first object
        const prescriptionObj = prescriptionData.prescription[0];
        const prescriptionUrl = prescriptionObj.prescription || prescriptionObj.url;

        console.log('[handleFileMessagePress] Prescription URL:', prescriptionUrl);

        if (prescriptionUrl) {
          setPdfUri(prescriptionUrl);
          setShowPdf(true);
        } else {
          Alert.alert('No Prescription', 'No prescription file URL is available.');
        }
      } else {
        Alert.alert('No Prescription', 'No prescription data is available.');
      }
    } else if (isImageType(message.type) || isVideoType(message.type)) {
      openMediaModal(message);
    } else if (message.type === 'application/pdf') {
      setPdfUri(message.url);
      setShowPdf(true);
    } else {
      Linking.openURL(message.url).catch(err => logger.error("Error opening file URL:", err));
    }
  };
  
  const handleOpenPreviousInfoModal = () => {
    if (userInfo?.email && APP_IP) {
      logger.info(`[GroupChannelScreen] PreviousInfoModal 열기 요청. userEmail: ${userInfo.email}`);
      setIsPreviousInfoModalVisible(true);
    } else {
      Alert.alert("오류", "사용자 정보 또는 서버 정보가 없어 이전 기록을 조회할 수 없습니다.");
    }
  };

  const handleOpenLeaveConfirmModal = () => {
    setIsLeaveModalVisible(false);
    setIsLeaveConfirmModalVisible(true);
  };

  // Confirm and process channel leave request
  const handleLeaveChannelConfirm = async () => {
    setIsLeaveConfirmModalVisible(false);
    if (!state?.channel?.url) {
        Alert.alert(currentTexts.error, currentTexts.channelMissing);
        return;
    }
    try {
      const response = await axios.post(`http://${APP_IP}:${APP_PORT}/PreExamChat/End`, { channelUrl: state.channel.url });
      if (response.data.message === '진료 종료 완료') {
        navigation.navigate(Routes.ChooseClinic);
      } else {
        console.log('fdsa: ', response.data.message);
        Alert.alert('Error', `Could not end the pre-examination: ${response.data.message || 'Unknown error'}`);
      }
    } catch (error: any) {
      console.log('fdsa: ', error.message);
      Alert.alert('Error', 'Failed to send the end request.');
    }
  };
  
  // Send message to channel and save answer data to backend API
  const handleSendMessageAndSave = useCallback(async (
    step: number,
    answers: { answer1?: string; answer2?: string },
    messageToSend: string,
    isButtonChoice: boolean = false
  ) => {
    if (!state?.channel || !userInfo?.email) {
      logger.error("[Send Error] Channel or User Email missing.");
      return;
    }

    const { channel } = state;
    const userEmail = userInfo.email;
    const channelUrl = channel.url;
    
    let apiUrl = '';
    let payload: any = { userEmail, channelUrl, ...answers, lang: language };
    let httpMethod: 'post' | 'get' = 'post';

    if (step === 11 && isButtonChoice && answers.answer1 === currentTexts.confirm) {
        apiUrl = `${API_BASE_URL}/pre_answer_confirm`;
        console.log('=== Confirm 버튼 눌림 ===');
        console.log('API URL:', apiUrl);
        console.log('Method:', httpMethod);
        console.log('Payload:', payload);
        console.log('Language:', language);
    } else {
        switch (step) {
            case 1:
            case 3:
            case 4:
            case 5:
            case 5:
                apiUrl = `${API_BASE_URL}/pre_answer_step${step}`;
                break;
            case 2:
                apiUrl = `${API_BASE_URL}/pre_answer_step2`;
                break;
            case 6.1:
                apiUrl = `${API_BASE_URL}/pre_answer_step_check`;
                break;
            case 6: 
            case 7: 
            case 8:
            case 9:
            case 10:
                if (isButtonChoice) {
                    if (answers.answer1 === currentTexts.yes) {
                        apiUrl = `${API_BASE_URL}/pre_question_step${step}_yes`;
                    } else {
                        apiUrl = `${API_BASE_URL}/pre_answer_step${step}`;
                    }
                } else {
                    apiUrl = `${API_BASE_URL}/pre_answer_step${step}`;
                }
                break;
            default:
                logger.warn(`[Send Logic] No action defined for step: ${step}`);
                return;
        }
    }

    if (answers.answer1 === 'Edit') {
        return;
    }

    channel.sendUserMessage({ message: messageToSend })
      .onSucceeded(async (message) => {
        rerender(); 
        logger.info(`[✅ Sendbird Success (Step ${step})]:`, message.messageId);

        if (apiUrl) {
          try {
            console.log('=== Axios 요청 전송 ===');
            console.log('URL:', apiUrl);
            console.log('Method:', httpMethod);
            console.log('Data:', payload);
            console.log('Language in payload:', payload.lang);
            console.log('========================');

            const response = await axios({ method: httpMethod, url: apiUrl, data: payload });
            console.log('=== Axios 응답 ===');
            console.log('Response:', response.data);
            console.log('==================');

            await fetchCurrentStep(); 
          } catch (error: any) {
            logger.error(`[❌ Axios Error (Step ${step})] ${apiUrl}:`, error.response?.data || error.message || error);
          }
        }
        
        if (step === 1) setStep1Value('');
        if (step === 2) { setStep2Feet(''); setStep2Inch(''); }
        if (step === 6 || step >= 6.5) setStep6Text('');
      })
      .onFailed((err: Error) => {
        logger.error(`[❌ Sendbird Failed (Step ${step})]:`, err);
        Alert.alert("Message Error", "Your answer could not be sent. Please check your connection and try again.");
      });

  }, [state?.channel, userInfo?.email, API_BASE_URL, currentTexts]);

  // Handle text input send for different pre-examination steps
  const handleTextInputSend = useCallback(() => {
    if (!state?.channel) {
      return;
    }

    let answers: { answer1?: string; answer2?: string } = {};
    let messageToSend = '';
    let stepToSend: number = currentStep;

    switch (currentStep) {
      case 1:
        if (!step1Value.trim()) {
          Alert.alert("입력 필요", "체중을 입력해주세요.");
          return;
        }
        answers = { answer1: step1Value };
        messageToSend = `${step1Value} ${currentTexts.lbs}`;
        break;
        
      case 2:
        if (!step2Feet.trim() || !step2Inch.trim()) {
          Alert.alert("입력 필요", "키를 입력해주세요.");
          return;
        }
        const inchValue = parseInt(step2Inch, 10);
        if (isNaN(inchValue) || inchValue >= 12) {
          Alert.alert("잘못된 입력", "인치는 0~11 사이의 값이어야 합니다.");
          return;
        }
        answers = { answer1: step2Feet, answer2: step2Inch };
        messageToSend = `${step2Feet} ${currentTexts.feet} ${step2Inch} ${currentTexts.inch}`;
        break;
        
      case 6: case 6.5: case 7.5: case 8.5: case 9.5: case 10.5: case 11.5:
        if (!step6Text.trim()) {
          Alert.alert("입력 필요", "답변을 입력해주세요.");
          return;
        }
        answers = { answer1: step6Text };
        messageToSend = step6Text;
        if(currentStep === 6.5) stepToSend = 7;
        if(currentStep === 7.5) stepToSend = 8;
        if(currentStep === 8.5) stepToSend = 9;
        if(currentStep === 9.5) stepToSend = 10;
        if(currentStep === 10.5) stepToSend = 11;
        if(currentStep === 11.5) stepToSend = 12;
        break;
      
      default:
        if (!step6Text.trim()) {
          return;
        }
        state.channel.sendUserMessage({ message: step6Text.trim() })
          .onSucceeded(() => {
            setStep6Text('');
          })
          .onFailed((err) => {
            Alert.alert("전송 실패", "메시지를 전송할 수 없습니다.");
            logger.error('Generic message send failed:', err);
          });
        return;
    }
    
    handleSendMessageAndSave(stepToSend, answers, messageToSend, false);
    setCurrentStep(0);
    
  }, [currentStep, step1Value, step2Feet, step2Inch, step6Text, handleSendMessageAndSave, state?.channel]);

  // Format email to valid user ID by replacing @ with ^
  const formatUserId = (email: string): string => {
    return email.replace(/[@]/g, '^');
  };
  
  useEffect(() => {
    const shouldScrollOnKeyboardShow = [6, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5, -1].includes(currentStep) || currentStep > 12;

    const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', () => {
      if (shouldScrollOnKeyboardShow) {
        setTimeout(() => scrollToBottom(true), 100);
      }
    });

    const keyboardDidHideListener = Keyboard.addListener('keyboardDidHide', () => {
      if (shouldScrollOnKeyboardShow) {
        setTimeout(() => scrollToBottom(true), 100);
      }
    });

    return () => {
      keyboardDidShowListener?.remove();
      keyboardDidHideListener?.remove();
    };
  }, [currentStep]); 

  useEffect(() => {
    const unsubscribeForeground = notificationHandler.startOnForeground();
    notificationHandler.startOnBackground();
    return () => {
      unsubscribeForeground();
    };
  }, []);

  useEffect(() => {
    if (videoMode === 'full') {
      StatusBar.setHidden(true);
    } else {
      StatusBar.setHidden(false);
    }
  }, [videoMode]);

    // Fetch current pre-examination step from backend
    const fetchCurrentStep = useCallback(async () => {
    if (!userInfo?.email || !params?.channelUrl) {
      logger.warn('[Step Fetch] User info or channelUrl not available yet.');
      setShowCallButton(true);
      return;
    }
    try {
      const payload = { userEmail: userInfo.email, channelUrl: params.channelUrl };
      const response = await axios.post(`http://${APP_IP}:${APP_PORT}/PreExamChat/pre_exam_step`, payload);
      
      if (response.data.success !== false && typeof response.data.currentExamStep === 'number') {
        const fetchedStep = response.data.currentExamStep;
        setCurrentStep(fetchedStep);
        setShowCallButton(false);
      } else {
        setCurrentStep(-1);
        setShowCallButton(true);
      }
    } catch (error) {
      console.log('[Step Fetch] Error fetching current step:', error);
      setCurrentStep(-1);
      setShowCallButton(true);
    }
  }, [userInfo?.email, params?.channelUrl, APP_IP]);

  useFocusEffect(
    useCallback(() => {
      fetchCurrentStep();
    }, [fetchCurrentStep])
  );

  useEffect(() => {
    const getCurrentTexasStatus = () => {
      const localTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const startHourUTC = 14;
      const endHourUTC = 3;

      const nowUTC = new Date();
      const currentYearUTC = nowUTC.getUTCFullYear();
      const currentMonthUTC = nowUTC.getUTCMonth();
      const currentDateUTC = nowUTC.getUTCDate();

      let startTimeUTC = new Date(Date.UTC(currentYearUTC, currentMonthUTC, currentDateUTC, startHourUTC, 0, 0));
      let endTimeUTC = new Date(Date.UTC(currentYearUTC, currentMonthUTC, currentDateUTC, endHourUTC, 0, 0));

      if (endHourUTC < startHourUTC) {
        if (nowUTC.getUTCHours() >= startHourUTC) {
          endTimeUTC.setUTCDate(currentDateUTC + 1);
        } else {
          startTimeUTC.setUTCDate(currentDateUTC - 1);
        }
      }
      const isOnline = nowUTC >= startTimeUTC && nowUTC < endTimeUTC;
      const toLocalTimeDisplay = (utcDate: Date) => utcDate.toLocaleTimeString([], { timeZone: localTZ, hour: '2-digit', minute: '2-digit', hour12: false });
      const label = `${toLocalTimeDisplay(startTimeUTC)} – ${toLocalTimeDisplay(endTimeUTC)}`;
      return { isOnline, label };
    };
    const update = () => {
      const { isOnline, label } = getCurrentTexasStatus();
      setIsWithinTexasHours(isOnline);
      setResponseTimeLabel(label);
    };
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, []);

  const headerStyle = useMemo(() => StyleSheet.create({
    container: {
      backgroundColor: '#FFFFFF',
      borderBottomWidth: 2,
      borderBottomColor: '#D3D8D9',
    },
  }), []);

  // Initialize video call and set up room
  const handleInitiateCall = useCallback(async () => {
    if (!state?.channel?.url || !userInfo?.email) {
      Alert.alert("오류", "통화를 시작할 수 없습니다.");
      return;
    }
    const currentChannelUrl = state.channel.url;
    try {
      await axios.post(`http://${APP_IP}:${APP_PORT}/sb_call/call_create`, { channelUrl: currentChannelUrl });
      const receiveResponse = await axios.post(`http://${APP_IP}:${APP_PORT}/sb_call/call_receive`, { channelUrl: currentChannelUrl });
      if (receiveResponse.data && receiveResponse.data.roomId) {
        setRoomId(receiveResponse.data.roomId);
        setShowVideoCall(true);
        setVideoMode('half');
      } else {
        Alert.alert("통화 준비 오류", "통화방 정보를 가져오지 못했습니다.");
      }
    } catch (error) {
      logger.error('[Video Call] API error:', error);
      Alert.alert("통화 오류", "통화 준비 중 오류가 발생했습니다.");
    }
  }, [state?.channel?.url, userInfo?.email]);
  
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <View style={{ flexDirection: 'column'}}>
          <Text style={{ fontSize: normalizeFont(20), lineHeight: 24, fontFamily: 'Figtree-SemiBold', color: '#2F3637' }}>
            {consultationStatus === 'MAIN_CONSULTATION_IN_PROGRESS' ? currentTexts.examination : currentTexts.preExamination}
          </Text>
          {!isFrozen && showCallButton && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: normalizeHeight(2) }}>
              <Text style={{ fontSize: normalizeFont(13), lineHeight: 17, fontFamily: 'Figtree-Regular', color: '#A8A7A7' }}>
                {currentTexts.responseTime}{' '}
                <Text style={{ color: isWithinTexasHours ? '#52FA63' : '#FF0000' }}>
                  {responseTimeLabel}
                </Text>
              </Text>
              <View style={{ width: normalize(10), height: normalizeHeight(10), backgroundColor: isWithinTexasHours ? '#52FA63' : '#FF0000', borderRadius: 5, marginLeft: normalize(10) }} />
            </View>
          )}
        </View>
      ),
      headerRight: () => (
        <View style={styles.headerRightContainer}>
          {!isFrozen && showCallButton && (
            <TouchableOpacity onPress={handleInitiateCall} style={styles.headerButton}>
              <Image source={require('../../../assets/Call.png')} style={styles.headerIcon} />
            </TouchableOpacity>
          )}
          {consultationStatus !== 'MAIN_CONSULTATION_IN_PROGRESS' && (
            <TouchableOpacity onPress={() => setIsLeaveModalVisible(true)} style={styles.headerButton}>
              <Image source={require('../../../assets/LeaveModal.png')} style={[styles.headerIcon, {width: 25, height: 25,}]} />
            </TouchableOpacity>
          )}
        </View>
      ),
      headerStyle: headerStyle.container,
      headerTitleAlign: 'left',
    });
  }, [navigation, responseTimeLabel, isWithinTexasHours, isFrozen, showCallButton, handleInitiateCall, consultationStatus, currentTexts]);

  useEffect(() => {
    const backAction = () => {
      if (showVideoCall) {
        setShowVideoCall(false);
        return true;
      }
      navigation.goBack();
      return true;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [navigation, showVideoCall]);

  useEffect(() => {
    const channelIsFrozen = state?.channel?.isFrozen;
    if (channelIsFrozen && !isFrozen) {
        setIsFrozen(true);
        if (!ratingChecked && state?.channel?.url) {
            checkRating(state.channel.url);
        }
    } else if (!channelIsFrozen && isFrozen) {
        setIsFrozen(false);
    }
  }, [state?.channel?.isFrozen, state?.channel?.url, ratingChecked, isFrozen]);

  // Submit consultation rating after treatment completion
  const submitRating = async () => {
    if (!state?.channel?.url) return;
    try {
      const parsedRating = Number(rating);
      if (isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        Alert.alert("Invalid Rating", "Please provide a valid rating between 1 and 5.");
        return;
      }
      const response = await axios.post(`http://${APP_IP}:${APP_PORT}/UserChatEnd/rating`, {
        channelUrl: state.channel.url,
        rating: parsedRating,
      });
      if (response.data.success) {
        setShowRatingModal(false);
        setRatingChecked(true);
      } else {
        Alert.alert("Rating Error", response.data.message || "Could not submit your rating.");
      }
    } catch (error) {
      logger.error("Submit Rating API Error:", error);
      Alert.alert("Error", "An unexpected error occurred while submitting your rating.");
    }
  };

  // Check if rating modal should be shown for completed consultation
  const checkRating = async (channelUrl: string) => {
    if (ratingChecked) return;
    try {
      const response = await axios.post(`http://${APP_IP}:${APP_PORT}/UserChatEnd/checkRating`, { channelUrl });
      if (response.data.success === true) {
        setShowRatingModal(true);
      }
    } catch (error) {
      logger.error("Check Rating API Error:", error);
    } finally {
        setRatingChecked(true);
    }
  };

  // Scroll message list to bottom
  const scrollToBottom = useCallback((animated = true) => {
    if (flatListRef.current && (state?.collection?.succeededMessages?.length ?? 0) > 0) {
      flatListRef.current.scrollToEnd({ animated });
    }
  }, [state?.collection?.succeededMessages]);

  useEffect(() => {
    if (!loading && state?.collection?.succeededMessages) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 100);
    }
  }, [loading, state?.collection?.succeededMessages]);

  useEffect(() => {
    if (!loading && currentStep > 0) {
      setTimeout(() => scrollToBottom(true), 100);
    }
  }, [currentStep, loading, scrollToBottom]);

  // Toggle video call display mode between half, full, and floating
  const toggleVideoMode = () => {
    if (videoMode === 'half') setVideoMode('full');
    else if (videoMode === 'floating') setVideoMode('half');
    else setVideoMode('half');
  };

  // Calculate video call container height based on display mode
  const getVideoCallHeight = () => {
    if (videoMode === 'full') return screenHeight - (statusBarHeight ?? 0);
    if (videoMode === 'half') return screenHeight / 2;
    return floatingHeight;
  };

  useEffect(() => {
    const initialize = async () => {
      if (!userInfo?.email) {
        setLoading(false);
        return;
      }
      const userId = formatUserId(userInfo.email);
      setLoading(true);
      try {
        if (!sdk.currentUser || sdk.currentUser.userId !== userId) {
          await sdk.connect(userId);
        }
        if (!SendbirdCalls.currentUser || SendbirdCalls.currentUser.userId !== userId) {
          await SendbirdCalls.authenticate({ userId });
        }
        if (params?.channelUrl) {
          await initializeCollection(params.channelUrl);
        } else if (params?.callId) {
          setLoading(false);
          setCallId(params.callId);
          setRoomId(params.callId);
          setShowVideoCall(true);
        } else {
          setLoading(false);
        }
      } catch (error) {
        logger.error('[❌ SDK/Calls Initialization Error]', error);
        setLoading(false);
      }
    };
    initialize();
  }, [params?.channelUrl, params?.callId, userInfo?.email, navigation, sdk, initializeCollection]);

  // Initialize message collection with event handlers for real-time updates
  const initializeCollection = useCallback(async (channelUrl: string) => {
    setLoading(true);
    try {
      if (!sdk.currentUser) throw new Error('SDK not connected.');

      const channel = await sdk.groupChannel.getChannel(channelUrl) as GroupChannel;
      setIsFrozen(channel.isFrozen);
      if (channel.isFrozen && !ratingChecked) {
          checkRating(channel.url);
      }

      const collection = channel.createMessageCollection({ startingPoint: Date.now(), limit: 100 });

      // Set up message collection event handlers
      collection.setMessageCollectionHandler({
        onChannelDeleted: (context, deletedChannelURL) => {
          if (state?.channel?.url === deletedChannelURL) navigation.goBack();
        },
        onChannelUpdated: (context, updatedChannel) => {
          rerender();
          if (updatedChannel.url === channelUrl) {
            setState(prevState => prevState ? { ...prevState, channel: updatedChannel as GroupChannel } : undefined);
          }
        },
        onMessagesAdded: (context, ch, messages) => {
          if (ch.url === channelUrl) {
            rerender();
            setTimeout(() => scrollToBottom(true), 100);
            const hasMessageFromOtherUser = messages.some(msg => msg.sender?.userId !== sdk.currentUser?.userId);
            // Only fetch pre-exam step if we're still in pre-examination status
            if (hasMessageFromOtherUser && userInfo?.email &&
                (consultationStatus === 'PRE_EXAMINATION_IN_PROGRESS' || consultationStatus === 'PRE_EXAMINATION_WAIT' || consultationStatus === '')) {
              const fetchStepAfterReceivingMessage = async () => {
                try {
                  const payload = { userEmail: userInfo.email, channelUrl };
                  const response = await axios.post(`http://${APP_IP}:${APP_PORT}/PreExamChat/pre_exam_step`, payload);
                  if (response.data.success !== false && typeof response.data.currentExamStep === 'number') {
                    const fetchedStep = response.data.currentExamStep;
                    setCurrentStep(fetchedStep);
                  }
                  else {
                    console.log('진단 완료로 인한 PreExam 리스트 X -> -1로 설정');
                    setCurrentStep(-1);
                  }
                } catch (error) {
                  // Only log error if it's not a 404 (which is expected when pre-exam is completed)
                  if (axios.isAxiosError(error) && error.response?.status === 404) {
                    console.log('[Step Fetch] Pre-exam completed, no steps to fetch');
                    setCurrentStep(-1);
                  } else {
                    logger.error('[Step Fetch on Message] Error:', error);
                  }
                }
              };
              fetchStepAfterReceivingMessage();
            } else if (hasMessageFromOtherUser && consultationStatus === 'MAIN_CONSULTATION_IN_PROGRESS') {
              // Already in main consultation, no pre-exam steps needed
              setCurrentStep(-1);
            }
          }
        },
        onMessagesUpdated: (context, ch) => { if (ch.url === channelUrl) rerender(); },
        onMessagesDeleted: (context, ch) => { if (ch.url === channelUrl) rerender(); },
        onHugeGapDetected: () => {
          if(state?.collection) state.collection.dispose();
          initializeCollection(channelUrl);
        },
      });

      await collection.initialize(MessageCollectionInitPolicy.CACHE_AND_REPLACE_BY_API)
        .onCacheResult((err, msgs) => {
          if (err) return;
          if (!state?.collection?.succeededMessages?.length) {
              setState({ channel, collection });
          }
          rerender();
        })
        .onApiResult((err, msgs) => {
          if (err) {
            if (!state?.channel) setState({ channel, collection });
            setLoading(false);
            return;
          }
          setState({ channel, collection });
          setLoading(false);
          rerender();
          setTimeout(() => scrollToBottom(true), 100);
        });
      await channel.markAsRead();
    } catch (error) {
      logger.error('[❌ Channel/Collection Main Initialization Failure]:', error);
      setLoading(false);
    }
  }, [sdk, navigation, userInfo?.email, ratingChecked, scrollToBottom, checkRating, APP_IP, consultationStatus]);

  useEffect(() => {
    return () => {
      if (state?.collection) {
        state.collection.dispose();
      }
    };
  }, [state?.collection]);

  useEffect(() => {
    if (!sdk || !sdk.groupChannel || !handlerId) return;
    const groupChannelHandler = new GroupChannelHandler({
      onUserBanned: (ch, user) => { if (ch.url === state?.channel?.url && user.userId === sdk.currentUser?.userId) navigation.goBack(); },
      onUserLeft: (ch, user) => { if (ch.url === state?.channel?.url && user.userId === sdk.currentUser?.userId) navigation.goBack(); },
      onUnreadMemberStatusUpdated: (ch) => { if (ch.url === state?.channel?.url) rerender(); },
      onTypingStatusUpdated: (ch) => { if (ch.url === state?.channel?.url) setIsTyping(ch.isTyping); },
      onChannelChanged: (ch) => { if (ch.url === state?.channel?.url) setState(prev => prev ? { ...prev, channel: ch as GroupChannel } : undefined); },
      onChannelFrozen: (ch) => { if (ch.url === state?.channel?.url) setIsFrozen(true); },
      onChannelUnfrozen: (ch) => { if (ch.url === state?.channel?.url) setIsFrozen(false); },
    });
    sdk.groupChannel.addGroupChannelHandler(handlerId, groupChannelHandler);
    return () => {
      if (sdk && sdk.groupChannel && handlerId) {
        sdk.groupChannel.removeGroupChannelHandler(handlerId);
      }
    };
  }, [sdk, state?.channel?.url, handlerId, navigation, rerender]);

  const messages = useMemo(() => [
    ...(state?.collection?.succeededMessages || []),
    ...(state?.collection?.pendingMessages || []),
    ...(state?.collection?.failedMessages || []),
  ], [
    state?.collection?.succeededMessages, 
    state?.collection?.pendingMessages, 
    state?.collection?.failedMessages
  ]);

  const extendedMessages = useMemo(() => [...messages], [messages]);

  useEffect(() => {
    if (!loading && (messages.length > 0 || isTyping)) {
      const timer = setTimeout(() => scrollToBottom(true), 100);
      return () => clearTimeout(timer);
    }
  }, [messages, isTyping, loading, scrollToBottom]);

  if (loading && !state?.collection?.succeededMessages?.length) {
    return <ActivityIndicator style={StyleSheet.absoluteFill} size="large" color="#01B6CD"/>;
  }

  const keyExtractor = (item: BaseMessage) => (isSendableMessage(item) && item.reqId ? item.reqId.toString() : item.messageId.toString());

  // Handle input changes for step 1 (weight) and step 2 (height) measurements
  const handleStep1InputChange = (field: 'feet' | 'inch' | 'lbs', value: string) => {
    const numericValue = value.replace(/[^0-9]/g, '');
    switch (field) {
      case 'feet': setStep2Feet(numericValue); break;
      case 'inch': setStep2Inch(numericValue); break;
      case 'lbs': setStep1Value(numericValue); break;
    }
  };

  // Render individual message item with date separators
  const renderItem = ({ item, index }: { item: BaseMessage; index: number }) => {
    const previousItem = index > 0 ? extendedMessages[index - 1] : null;
    const showDateSeparator = index === 0 || (previousItem && format(new Date(item.createdAt), 'dd MMM') !== format(new Date(previousItem.createdAt), 'dd MMM'));
    const isFirstMessageOfGroup = !previousItem || !(previousItem.isUserMessage() && item.isUserMessage() && previousItem.sender?.userId === item.sender?.userId) ||
      !(previousItem.isAdminMessage() && item.isAdminMessage()) ||
      (item.isUserMessage() && previousItem.isFileMessage()) ||
      (item.isFileMessage() && previousItem.isUserMessage());

    const isLastMessage = item.messageId === state?.channel?.lastMessage?.messageId;

    // Check if this is the prescription button position (after the last message and prescription exists)
    // Simplified condition: just check if prescription data exists
    const shouldShowPrescriptionButton = index === extendedMessages.length - 1 &&
                                        prescriptionData &&
                                        prescriptionData.prescription &&
                                        prescriptionData.prescription.length > 0;

    // Debug log for prescription button
    if (index === extendedMessages.length - 1) {
      console.log('[Prescription Button] Check conditions:', {
        isLastMessage: index === extendedMessages.length - 1,
        hasPrescriptionData: !!prescriptionData,
        prescriptionLength: prescriptionData?.prescription?.length,
        consultationStatus,
        isFrozen,
        shouldShow: shouldShowPrescriptionButton
      });
    }

    return (
      <View key={item.messageId.toString()}>
        {showDateSeparator && <View style={styles.dateSeparatorContainer}><Text style={styles.dateSeparatorText}>{format(new Date(item.createdAt), 'dd MMM')}</Text></View>}
        {item.isAdminMessage?.() && state?.channel && <AdminMessageView channel={state.channel} message={item as any} />}
        {item.isFileMessage?.() && state?.channel && (
          <FileMessageView
            channel={state.channel}
            message={item as FileMessage}
            onPress={handleFileMessagePress}
            onPressPreviousInfoButton={handleOpenPreviousInfoModal}
            isFirstMessageOfGroup={isFirstMessageOfGroup}
            paymentDueDate={params?.paymentDueTime}
            isLastMessage={isLastMessage}
          />
        )}
        {item.isUserMessage?.() && state?.channel && (
            <UserMessageView
                channel={state.channel}
                message={item as UserMessage}
                isFirstMessageOfGroup={isFirstMessageOfGroup}
                isLastMessage={isLastMessage}
             />
        )}
        {shouldShowPrescriptionButton && state?.channel && (
          <FileMessageView
            channel={state.channel}
            message={{
              messageId: -999,
              name: 'prescription_btn',
              url: '',
              type: '',
              size: 0,
              sender: { userId: 'system' },
              createdAt: Date.now(),
              isFileMessage: () => true,
            } as any}
            onPress={handleFileMessagePress}
            onPressPreviousInfoButton={handleOpenPreviousInfoModal}
            isFirstMessageOfGroup={false}
            paymentDueDate={params?.paymentDueTime}
            isLastMessage={false}
          />
        )}
      </View>
    );
  };
  
  const isFemale = userInfo?.gender?.toLowerCase() === 'female';
  const shouldShowStepMessage = !isFrozen && currentStep > 0 && !(currentStep === 5 && !isFemale);


  const shouldRenderSendInput = !isFrozen && state?.channel && (
      currentStep === -1 ||
      currentStep === 1 ||
      currentStep === 2 ||
      currentStep === 6 ||
      [1, 2, 6, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5].includes(currentStep)
  );

  return (
    <>
      <StatusBar 
        barStyle="dark-content" 
        backgroundColor="white"
        translucent={false}
      />
      <View style={{ flex: 1, backgroundColor: '#fff' }}>
       {showVideoCall && roomId && (
        videoMode === 'floating' ? (
          <View style={styles.floatingVideoWrapper}>
            <TouchableOpacity onPress={() => setVideoMode('half')} style={{ flex: 1 }} activeOpacity={0.9} >
              <GroupCallRoomScreen roomId={roomId} chatChannelUrl={state?.channel?.url || params.channelUrl || ''} isMinimized={true} onExitCall={() => { setShowVideoCall(false); setCallId(null); setRoomId(''); setVideoMode('half'); }} toggleFullscreenMode={toggleVideoMode} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ height: getVideoCallHeight() }}>
            <GroupCallRoomScreen roomId={roomId} chatChannelUrl={state?.channel?.url || params.channelUrl || ''} isMinimized={false} videoMode={videoMode} onExitCall={() => { setShowVideoCall(false); setCallId(null); setRoomId(''); setVideoMode('half'); }} toggleFullscreenMode={toggleVideoMode} />
          </View>
        )
      )}
      {showVideoCall && videoMode === 'half' && (
        <TouchableOpacity style={[styles.videoMoveButton, { top: getVideoCallHeight() - normalizeHeight(20) }]} onPress={() => setVideoMode('floating')} >
          <Image source={require('../../../assets/VideoMove.png')} style={{ width: normalize(40), height: normalizeHeight(40) }} />
        </TouchableOpacity>
      )}
      
      <ScrollView 
        style={{ flex: 1 }} 
        ref={(ref) => {
          if (ref) {
            (flatListRef as React.MutableRefObject<any>).current = {
              scrollToEnd: (options: { animated: boolean; }) => {
                ref.scrollToEnd({ animated: options?.animated !== false });
              }
            };
          }
        }}
      >
        <FlatList
          data={extendedMessages}
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
          scrollEnabled={false}
          contentContainerStyle={styles.container}
          ItemSeparatorComponent={ItemSeparator}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ListEmptyComponent={!loading ? <View style={styles.emptyChatContainer}><Text style={styles.emptyChatText}>{currentTexts.noMessages}</Text></View> : null}
          ListFooterComponent={isTyping && !isFrozen ? <View style={styles.typingIndicatorContainer}><Image source={require('../../../assets/loading.gif')} style={styles.typingIndicator} resizeMode='contain' /></View> : null}
        />
        
        {shouldShowStepMessage && state?.channel && (
          <StepMessage
            key={`step-message-${currentStep}`}
            step={currentStep}
            channel={state.channel}
            onStep1ValueChange={handleStep1InputChange}
            
            step1LbsValue={step1Value}
            step2FeetValue={step2Feet}
            step2InchValue={step2Inch}
            
            step6Text={step6Text}
            onStep6TextChange={setStep6Text}
            onEdit={handleOpenPreviousInfoModal}
            onChoiceSelected={(stepFromButton, choice) => {
              handleSendMessageAndSave(stepFromButton, { answer1: choice }, choice, true);
              setCurrentStep(0);
            }}
            onRequestInputFocus={(step) => {
              if ([6, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5].includes(step)) {
                  sendInputRef.current?.focus();
              } else {
                  (flatListRef.current as any)?.scrollToEnd({ animated: true });
              }
            }}
          />
        )}
      </ScrollView>

      {shouldRenderSendInput && state?.channel && (
        <SendInput
          key={`send-input-step-${currentStep}`}
          ref={sendInputRef}
          channel={state.channel as GroupChannel}
          onSendMessage={handleTextInputSend}
          externalText={step6Text}
          onExternalTextChange={setStep6Text}
          currentStep={currentStep}
          step1Value={step1Value}
          step2Feet={step2Feet}
          step2Inch={step2Inch}
          onFocusInput={() => {
            setTimeout(() => {
              scrollToBottom(true);
            }, 0); 
          }}
        />
      )}

      {pdfUri && (
        <Modal animationType="slide" transparent={false} visible={showPdf} onRequestClose={() => setShowPdf(false)}>
          <View style={{ flex: 1, paddingTop: Platform.OS === 'ios' ? statusBarHeight : 0 }}>
            <WebView originWhitelist={['*']} source={{ uri: `https://docs.google.com/viewer?url=${encodeURIComponent(pdfUri)}&embedded=true` }} style={{ flex: 1 }} scalesPageToFit={true} onLoadStart={() => setLoadingPdf(true)} onLoadEnd={() => setLoadingPdf(false)} />
            {loadingPdf && <ActivityIndicator size="large" color="#01B6CD" style={styles.loadingIndicator} />}
            <View style={styles.buttonContainer}>
              <TouchableOpacity style={[styles.button, styles.cancelButton]} onPress={() => setShowPdf(false)}><Text style={styles.buttonText}>Close</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.button, styles.downloadButton]} onPress={() => Linking.openURL(pdfUri)}><Text style={styles.buttonText}>Download</Text></TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      <Modal
        animationType="fade"
        transparent={true}
        visible={isLeaveModalVisible}
        onRequestClose={() => setIsLeaveModalVisible(false)}
      >
        <TouchableOpacity 
            style={styles.leaveModalOverlay} 
            activeOpacity={1} 
            onPressOut={() => setIsLeaveModalVisible(false)}
        >
            <Animated.View 
                style={[
                    styles.leaveModalContent, 
                    { transform: [{ translateY: slideAnim }] }
                ]}
            >
                <View onStartShouldSetResponder={() => true}>
                    <TouchableOpacity style={styles.leaveOptionButton} onPress={handleOpenLeaveConfirmModal}>
                        <Image source={require('../../../assets/Leave.png')} style={styles.leaveOptionIcon} />
                        <Text style={styles.leaveOptionText}>{currentTexts.leave}</Text>
                    </TouchableOpacity>
                </View>
            </Animated.View>
        </TouchableOpacity>
      </Modal>

      {isLeaveConfirmModalVisible && (
        <Modal animationType="fade" transparent={true} visible={isLeaveConfirmModalVisible} onRequestClose={() => setIsLeaveConfirmModalVisible(false)}>
          <View style={styles.leaveConfirmModalOverlay}>
              <View style={styles.leaveConfirmModalContent}>
                  <Text style={styles.leaveConfirmModalTitle}>{currentTexts.leaveModalTitle}</Text>
                  <Text style={styles.leaveConfirmModalDescription}>{currentTexts.leaveModalDescription}</Text>
                  <View style={styles.leaveConfirmModalButtonContainer}>
                      <TouchableOpacity style={[styles.leaveConfirmModalButton, styles.leaveModalEndButton]} onPress={() => setIsLeaveConfirmModalVisible(false)}>
                          <Text style={[styles.leaveConfirmModalButtonText, styles.leaveModalEndButtonText]}>{currentTexts.cancel}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.leaveConfirmModalButton, styles.leaveModalContinueButton]} onPress={handleLeaveChannelConfirm}>
                          <Text style={[styles.leaveConfirmModalButtonText, styles.leaveModalContinueButtonText]}>{currentTexts.end}</Text>
                      </TouchableOpacity>
                  </View>
              </View>
          </View>
      </Modal>
      )}

      {showRatingModal && (
        <Modal animationType="fade" transparent={true} visible={showRatingModal} onRequestClose={() => setShowRatingModal(false)} >
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>{currentTexts.modalTitle}</Text>
                <Image source={require('../../../assets/rating.png')} style={styles.ratingImage} />
              <Text style={styles.modalDescription}>{currentTexts.modalDescription}</Text>
                <View style={styles.ratingContainer}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity key={star} onPress={() => setRating(star)} >
                      <Text style={{ fontSize: normalizeFont(40), color: rating >= star ? '#FFAE00' : '#C4C4C4' }}>★</Text>
                    </TouchableOpacity>
                  ))}
              </View>
              <TouchableOpacity style={styles.submitButton} onPress={submitRating} >
                <Text style={styles.submitButtonText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
      
      <PreviousInfoModal
        visible={isPreviousInfoModalVisible}
        onClose={() => {
          if (!isSavingEmr) setIsPreviousInfoModalVisible(false);
          else Alert.alert("저장 중", "정보가 저장될 때까지 기다려주세요.");
        }}
        appIp={APP_IP}
        channelUrl={state?.channel?.url ?? params?.channelUrl ?? ''}
        isSaving={isSavingEmr}
      />
      
      {selectedMediaMessage && (
        <Modal
            visible={isMediaModalVisible}
            transparent={true}
            animationType="fade"
            onRequestClose={closeMediaModal}
            supportedOrientations={['portrait', 'landscape']}
        >
          <View style={[
                styles.modalBackground,
                {
                    backgroundColor: isImageType(selectedMediaMessage.type)
                        ? 'rgba(0, 0, 0, 0.9)'
                        : '#000000'
                }
            ]}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={closeMediaModal} />

            {isImageType(selectedMediaMessage.type) && (
                <Image
                    source={{ uri: selectedMediaMessage.url }}
                    style={styles.fullScreenMedia}
                    resizeMode="contain"
                />
            )}

            {isVideoType(selectedMediaMessage.type) && (
                  <Video
                      ref={videoRef}
                      source={{ uri: selectedMediaMessage.url }}
                      style={styles.fullScreenMedia}
                      controls={true}
                      resizeMode="contain"
                      paused={false}
                      onError={onVideoErrorInModal}
                      onLoad={onVideoLoadInModal}
                      
                      onProgress={(data) => {
                          console.log('Video Progress Data:', data); 
                      }}
                  />
            )}

            <TouchableOpacity style={[styles.closeButton, { top: insets.top + 10 }]} onPress={closeMediaModal}>
                <Image source={require('../../../assets/iconDecline.png')} style={styles.closeButtonIcon} />
            </TouchableOpacity>
          </View>
        </Modal>
      )}
    </View>
    </>
  );
};

const ItemSeparator = () => <View style={styles.separator} />;
const styles = StyleSheet.create({
  container: {
    paddingHorizontal: normalize(12),
    paddingBottom: normalizeHeight(10),
    flexGrow: 1,
  },
  separator: {
    height: normalizeHeight(16),
  },
  dateSeparatorContainer: {
    alignItems: 'center',
    marginVertical: normalizeHeight(15),
  },
  dateSeparatorText: {
    color: '#6B7677',
    fontSize: normalizeFont(13),
    backgroundColor: '#F0F0F0',
    paddingVertical: normalizeHeight(5),
    paddingHorizontal: normalize(15),
    borderRadius: 15,
    fontFamily: 'Figtree-Medium',
  },
  emptyChatContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyChatText: {
    fontSize: normalizeFont(16),
    color: '#A8A7A7',
    fontFamily: 'Figtree-Regular',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: normalize(10),
    backgroundColor: '#F8F8F8',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  button: {
    flex: 1,
    paddingVertical: normalizeHeight(12),
    marginHorizontal: normalize(5),
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#B0B0B0',
  },
  downloadButton: {
    backgroundColor: '#01B6CD',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: normalizeFont(16),
    fontFamily: 'Figtree-SemiBold',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: normalize(25),
    alignItems: 'center',
    width: '85%',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  modalTitle: {
    fontSize: normalizeFont(22),
    lineHeight: 26,
    fontFamily: 'Figtree-Bold',
    marginBottom: normalizeHeight(15),
    color: '#2F3637',
    textAlign: 'center',
  },
  modalDescription: {
    fontSize: normalizeFont(16),
    lineHeight: 20,
    fontFamily: 'Figtree-Regular',
    color: '#555555',
    textAlign: 'center',
    marginBottom: normalizeHeight(25),
  },
  ratingContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: normalizeHeight(30),
    width: '90%',
  },
  submitButton: {
    backgroundColor: '#01B6CD',
    paddingHorizontal: normalize(30),
    paddingVertical: normalizeHeight(12),
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: normalizeFont(18),
    lineHeight: 22,
    fontFamily: 'Figtree-Bold',
    textAlign: 'center',
  },
  ratingImage: {
    width: normalize(80),
    height: normalizeHeight(80),
    marginBottom: normalizeHeight(15),
  },
  loadingIndicator: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -12.5 }, { translateY: -12.5 }],
  },
  typingIndicatorContainer: {
    height: normalizeHeight(35),
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingLeft: normalize(15),
    marginBottom: normalizeHeight(5),
  },
  typingIndicator: {
    width: normalize(45),
    height: normalizeHeight(25),
  },
  videoMoveButton: {
    position: 'absolute',
    left: '50%',
    marginLeft: -normalize(20),
    width: normalize(40),
    height: normalizeHeight(40),
    zIndex: 1001,
    elevation: Platform.OS === 'android' ? 5 : undefined,
  },
  floatingVideoWrapper: {
    position: 'absolute',
    top: 10,
    left: '50%',
    width: 270,
    height: 68,
    marginLeft: -135,
    borderRadius: 50,
    overflow: 'hidden',
    zIndex: 999,
    elevation: 10,
  },
  videoPlayerContainer: {
    flex: 1,
    backgroundColor: '#000', 
  },
  
  modalBackground: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
    position: 'relative',
  },
  fullScreenMedia: {
    width: '100%',
    height: '100%',
  },
  videoLoadingIndicator: {
    position: 'absolute',
  },
  closeButton: {
    position: 'absolute',
    right: 15,
    zIndex: 10,
    padding: 10,
  },
  closeButtonIcon: {
    width: 28,
    height: 28,
    tintColor: '#FFFFFF',
  },  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: normalize(8),
  },
  headerButton: {
    padding: normalize(8),
  },
  headerIcon: {
    width: normalize(28),
    height: normalizeHeight(28),
  },
  leaveModalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  leaveModalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
    alignItems: 'stretch',
  },
  leaveOptionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
    width: '100%',
  },
  leaveOptionIcon: {
    width: 50,
    height: 50,
    marginRight: 10,
    tintColor: '#D93939',
  },
  leaveOptionText: {
    fontSize: 18,
    fontFamily: 'Figtree-SemiBold',
    color: '#D93939',
  },

  leaveConfirmModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  leaveConfirmModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  leaveConfirmModalTitle: {
    fontSize: 20,
    fontFamily: 'Figtree-SemiBold',
    color: '#2F3637',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 28,
  },
  leaveConfirmModalDescription: {
    fontSize: 16,
    fontFamily: 'Figtree-Regular',
    color: '#839699',
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 22,
  },
  leaveConfirmModalButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  leaveConfirmModalButton: {
    flex: 1,
    borderRadius: 15,
    paddingVertical: 14,
    marginHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveModalEndButton: {
    backgroundColor: '#E7E7E7',
  },
  leaveModalContinueButton: {
    backgroundColor: '#FA5252',
  },
  leaveConfirmModalButtonText: {
    fontSize: 16,
    lineHeight: 20,
    fontFamily: 'Figtree-SemiBold',
  },
  leaveModalEndButtonText: {
    color: '#839699',
  },
  leaveModalContinueButtonText: {
    color: '#FFFFFF',
  },
});

export default GroupChannelScreen;