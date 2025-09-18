import React, { useEffect, useState, useContext, useMemo, useCallback, useRef } from 'react';
import FloatingChatButton from '../../../components/FloatingChatButton';
import WebSocketManager from '../../../services/WebSocketManager';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
  SafeAreaView,
  Alert,
  Modal,
  Linking,
  Dimensions,
  PixelRatio,
  StatusBar,
  Platform,
} from 'react-native';
import axios from 'axios';
import dayjs from 'dayjs';
import isToday from 'dayjs/plugin/isToday';
import { useRootContext } from '../../../contexts/RootContext';
import { Text } from '@sendbird/uikit-react-native-foundation';
import { GroupChannel, GroupChannelCollection, GroupChannelListOrder, GroupChannelHandler } from '@sendbird/chat/groupChannel';
import { Routes, useAppNavigation } from '../../../libs/navigation';
import { WebView } from 'react-native-webview';
import { useLanguage, Language } from '../../../contexts/LanguageContext';
import { FileMessage, UserMessage, AdminMessage, BaseMessage } from '@sendbird/chat/message';
import { APP_IP, APP_PORT, SENDBIRD_API_TOKEN } from '../../../../App';
import { useFocusEffect } from '@react-navigation/native';
import { UserContext } from '../../../contexts/UserContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

dayjs.extend(isToday);

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 390;
function normalize(size: number) { return Math.round(PixelRatio.roundToNearestPixel(size * scale)); }

interface ChannelData {
  userDisease: string | null;
  prescription: string | null;
}
type ActiveTab = 'preExamination' | 'mainConsultation';
interface PreEndListItem {
  pre_channelUrl: string;
  pre_user_id: string;
  pre_end_date: string;
  _id: string;
  medical_history_id: string;
  preChatPopupStatus: boolean;
  pre_answer_process: number;
  pre_answer_total: number;
  pre_dr_id: string;
  pre_start_date: string;
}
interface EndListItem {
  dr_channelUrl: string;  // 서버에서 dr_channelUrl로 보냄
  user_id: string;
  dr_id: string;
  dr_end_date: string;
  dr_start_date: string;
  medical_history_id: string;
  prescription?: any[];
  userDisease?: string;
  selectMedicalDep?: string[];
  iconImage?: string;
  chatPopupStatus?: boolean;
  chat_data?: any[];
  _id: string;
}

interface TranslatedMessageState {
  text: string | null;
  isLoading: boolean;
  error: string | null;
  sourceLang?: Language;
  messageId?: number;
}

// Helper function to apply custom Japanese translations
const applyCustomLastMessageTranslation = (text: string, lang: string): string => {
  if (!text) return '';
  
  let modifiedText = text;
  
  if (lang === 'jp') {
    modifiedText = modifiedText
      // Common greetings and status
      .replace(/Hello/gi, 'こんにちは')
      .replace(/hello/gi, 'こんにちは')
      .replace(/Hi/gi, 'こんにちは')
      .replace(/hi/gi, 'こんにちは')
      .replace(/Good morning/gi, 'おはようございます')
      .replace(/good morning/gi, 'おはようございます')
      .replace(/Good afternoon/gi, 'こんにちは')
      .replace(/good afternoon/gi, 'こんにちは')
      .replace(/Good evening/gi, 'こんばんは')
      .replace(/good evening/gi, 'こんばんは')
      
      // Medical consultation terms
      .replace(/Pre-examination/gi, '予診')
      .replace(/pre-examination/gi, '予診')
      .replace(/Pre examination/gi, '予診')
      .replace(/pre examination/gi, '予診')
      .replace(/consultation/gi, '診察')
      .replace(/Consultation/gi, '診察')
      .replace(/appointment/gi, '予約')
      .replace(/Appointment/gi, '予約')
      
      // Status messages
      .replace(/has started/gi, 'が開始されました')
      .replace(/Has started/gi, 'が開始されました')
      .replace(/started/gi, '開始')
      .replace(/Started/gi, '開始')
      .replace(/has ended/gi, 'が終了しました')
      .replace(/Has ended/gi, 'が終了しました')
      .replace(/ended/gi, '終了')
      .replace(/Ended/gi, '終了')
      .replace(/completed/gi, '完了')
      .replace(/Completed/gi, '完了')
      
      // Chat actions
      .replace(/joined the chat/gi, 'がチャットに参加しました')
      .replace(/Joined the chat/gi, 'がチャットに参加しました')
      .replace(/joined/gi, '参加')
      .replace(/Joined/gi, '参加')
      .replace(/left the chat/gi, 'がチャットを退出しました')
      .replace(/Left the chat/gi, 'がチャットを退出しました')
      .replace(/left/gi, '退出')
      .replace(/Left/gi, '退出')
      
      // Payment
      .replace(/Payment request/gi, '支払いリクエスト')
      .replace(/payment request/gi, '支払いリクエスト')
      .replace(/Payment/gi, '支払い')
      .replace(/payment/gi, '支払い')
      
      // Medical professionals
      .replace(/expert/gi, '医師')
      .replace(/Expert/gi, '医師')
      .replace(/specialist/gi, '医師')
      .replace(/Specialist/gi, '医師')
      .replace(/Doctor/gi, '医師')
      .replace(/doctor/gi, '医師')
      
      // Common messages
      .replace(/Thank you/gi, 'ありがとうございます')
      .replace(/thank you/gi, 'ありがとうございます')
      .replace(/Thanks/gi, 'ありがとう')
      .replace(/thanks/gi, 'ありがとう')
      .replace(/Please wait/gi, 'お待ちください')
      .replace(/please wait/gi, 'お待ちください')
      .replace(/waiting/gi, '待機中')
      .replace(/Waiting/gi, '待機中')
      
      // Medical terms in messages
      .replace(/symptoms/gi, '症状')
      .replace(/Symptoms/gi, '症状')
      .replace(/medication/gi, '薬')
      .replace(/Medication/gi, '薬')
      .replace(/prescription/gi, '処方箋')
      .replace(/Prescription/gi, '処方箋')
      .replace(/diagnosis/gi, '診断')
      .replace(/Diagnosis/gi, '診断')
      
      // Questions
      .replace(/How are you/gi, 'お元気ですか')
      .replace(/how are you/gi, 'お元気ですか')
      .replace(/How can I help/gi, 'どのようにお手伝いできますか')
      .replace(/how can I help/gi, 'どのようにお手伝いできますか')
      .replace(/What are your symptoms/gi, 'どのような症状がありますか')
      .replace(/what are your symptoms/gi, 'どのような症状がありますか');
  }
  
  if (lang === 'ko') {
    modifiedText = modifiedText
      .replace(/전문가/gi, '의사')
      .replace(/시험 전/g, '예진')
      .replace(/사전 시험/g, '예진');
  }
  
  return modifiedText;
};

// Group channel list screen displaying pre-examination and main consultation history
const GroupChannelListScreen: React.FC = () => {
  const { sdk } = useRootContext();
  const { navigation } = useAppNavigation<Routes.GroupChannelList>();
  const { language } = useLanguage();
  const [collection, setCollection] = useState<GroupChannelCollection | null>(null);
  const [showPdf, setShowPdf] = useState(false);
  const [pdfUri, setPdfUri] = useState<string | null>(null);
  const [channelData, setChannelData] = useState<Record<string, ChannelData>>({});
  const [isLoadingSendbird, setIsLoadingSendbird] = useState(true);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('preExamination');
  const [preEndChannelUrls, setPreEndChannelUrls] = useState<Set<string>>(new Set());
  const [endChannelUrls, setEndChannelUrls] = useState<Set<string>>(new Set());
  const [endListData, setEndListData] = useState<Record<string, EndListItem>>({});
  const { userInfo } = useContext(UserContext)!;

  const [translatedLastMessages, setTranslatedLastMessages] = useState<Record<string, TranslatedMessageState>>({});
  const [mainConsultationChannelUrl, setMainConsultationChannelUrl] = useState<string | null>(null);
  const [currentConsultationStatus, setCurrentConsultationStatus] = useState<string>('IDLE');
  const [preExaminationChannelUrl, setPreExaminationChannelUrl] = useState<string | null>(null);
  const messageHandlerRef = useRef<((message: any) => void) | null>(null);
  const [consultationChannel, setConsultationChannel] = useState<GroupChannel | null>(null);
  const [userSelectMedicalDep, setUserSelectMedicalDep] = useState<string[]>([]);
  const [hasOngoingPreExamination, setHasOngoingPreExamination] = useState(false);
  const [hasOngoingMainConsultation, setHasOngoingMainConsultation] = useState(false);

  const texts = useMemo(() => ({
     en: {
      preExamination: "Pre-examination",
      mainConsultation: "Main consultation",
      noChannels: "No History",
      diagnosticNameLabel: "Diagnostic name:",
      diagnosticNameUnknown: "Unknown",
      noMessagesYet: "No messages yet.",
      fileMessageLabel: "File",
      pdfCancel: "Cancel",
      pdfDownload: "Download",
      noPrescriptionTitle: "No Prescription",
      noPrescriptionMessage: "No prescription file is available for this consultation.",
      translating: "Translating...",
      translationError: "Translation error",
    },
    es: {
      preExamination: "Pre-examen",
      mainConsultation: "Consulta principal",
      noChannels: "Sin historial",
      diagnosticNameLabel: "Nombre diagnóstico:",
      diagnosticNameUnknown: "Desconocido",
      noMessagesYet: "Aún no hay mensajes.",
      fileMessageLabel: "Archivo",
      pdfCancel: "Cancelar",
      pdfDownload: "Descargar",
      noPrescriptionTitle: "Sin Receta",
      noPrescriptionMessage: "No hay archivo de receta disponible para esta consulta.",
      translating: "Traduciendo...",
      translationError: "Error de traducción",
    },
    ko: {
      preExamination: "예진",
      mainConsultation: "진료",
      noChannels: "내역 없음",
      diagnosticNameLabel: "진단명:",
      diagnosticNameUnknown: "알 수 없음",
      noMessagesYet: "메시지 없음.",
      fileMessageLabel: "파일",
      pdfCancel: "취소",
      pdfDownload: "다운로드",
      noPrescriptionTitle: "처방전 없음",
      noPrescriptionMessage: "이 진료에 대한 처방전 파일이 없습니다.",
      translating: "번역 중...",
      translationError: "번역 오류",
    },
    jp: {
      preExamination: "予診",
      mainConsultation: "診察",
      noChannels: "履歴なし",
      diagnosticNameLabel: "診断名：",
      diagnosticNameUnknown: "不明",
      noMessagesYet: "メッセージはまだありません",
      fileMessageLabel: "ファイル",
      pdfCancel: "キャンセル",
      pdfDownload: "ダウンロード",
      noPrescriptionTitle: "処方箋なし",
      noPrescriptionMessage: "この診察の処方箋ファイルはありません。",
      translating: "翻訳中...",
      translationError: "翻訳エラー",
    },
  }), []);

  const currentTexts = texts[language];


  // Fetch channel data including disease diagnosis and prescription information
  const fetchChannelData = useCallback(async (channelUrl: string): Promise<ChannelData> => {
    try {
      const response = await axios.post(`http://${APP_IP}:${APP_PORT}/user_pdf_download`, { channelUrl });
      let userDiseaseData: string | null = null;
      let prescriptionData: string | null = null;
      if (response.data.results && response.data.results.length > 0) {
        const result = response.data.results[0];
        userDiseaseData = result.userDisease || null;
        prescriptionData = result.prescriptions || null;
      }
      return { userDisease: userDiseaseData, prescription: prescriptionData };
    } catch (error) {
      return { userDisease: null, prescription: null };
    }
  }, []);

  // Fetch user's consultation history from both pre-examination and main consultation endpoints
  const fetchHistoryLists = useCallback(async () => {
    if (!userInfo?.email) return;
    const emailToFetch = userInfo.email;
    setIsLoadingHistory(true);
    let preUrls = new Set<string>();
    let endUrls = new Set<string>();
    try {
      console.log('Fetching PreEndList with email:', emailToFetch);
      const preEndPromise = axios.post(`http://${APP_IP}:${APP_PORT}/UserReturnHistory/PreEndList`, { userEmail: emailToFetch })
        .then(response => {
          console.log('PreEndList response:', response.data);
          preUrls = new Set(response.data.map((item: PreEndListItem) => item.pre_channelUrl).filter(Boolean));
        })
        .catch(error => {
          console.error('❌ Error fetching PreEndList:', error);
          console.error('PreEndList error response:', error.response?.data);
          console.error('PreEndList error status:', error.response?.status);
          console.error('PreEndList request data:', { userEmail: emailToFetch });
        });

      console.log('Fetching EndList with email:', emailToFetch);
      const endPromise = axios.post(`http://${APP_IP}:${APP_PORT}/UserReturnHistory/EndList`, { userEmail: emailToFetch })
        .then(response => {
          console.log('EndList response:', response.data);
          console.log('EndList response length:', response.data.length);
          // Check if dr_channelUrl field exists, if not, log the first item to debug
          if (response.data.length > 0) {
            console.log('EndList first item structure:', response.data[0]);
          }
          // Use dr_channelUrl instead of channelUrl
          endUrls = new Set(response.data.map((item: EndListItem) => item.dr_channelUrl).filter(Boolean));

          // Store full EndList data
          const endDataMap: Record<string, EndListItem> = {};
          response.data.forEach((item: EndListItem) => {
            if (item.dr_channelUrl) {
              endDataMap[item.dr_channelUrl] = item;
              console.log(`Storing EndList data for channel ${item.dr_channelUrl}:`, {
                userDisease: item.userDisease,
                prescription: item.prescription,
                prescriptionLength: item.prescription?.length
              });

              // Store prescription data in AsyncStorage for GroupChannelScreen
              if (item.prescription && item.prescription.length > 0) {
                AsyncStorage.setItem(`EndList_${item.dr_channelUrl}`, JSON.stringify({
                  userDisease: item.userDisease,
                  prescription: item.prescription,
                  prescriptionLength: item.prescription.length
                })).catch(err => console.error('Error saving EndList to AsyncStorage:', err));
              }
            }
          });
          setEndListData(endDataMap);

          console.log('EndList extracted channel URLs:', Array.from(endUrls));
        })
        .catch(error => {
          console.error('❌ Error fetching EndList:', error);
          console.error('EndList error response:', error.response?.data);
          console.error('EndList error status:', error.response?.status);
          console.error('EndList request data:', { userEmail: emailToFetch });
          console.error('EndList full error:', error.response);
        });
      await Promise.all([preEndPromise, endPromise]);
      setPreEndChannelUrls(preUrls);
      setEndChannelUrls(endUrls);
    } catch (error) {
      console.error('Error during Promise.all for history lists:', error);
      Alert.alert('Error', 'Failed to refresh consultation history.');
    } finally {
      setIsLoadingHistory(false);
    }
  }, [userInfo]);


  // Translate last message in channel to current language using Sendbird API
  const translateLastMessage = useCallback(async (channel: GroupChannel, forceUpdate: boolean = false) => {
    const lastMsg = channel.lastMessage as UserMessage | AdminMessage | FileMessage | null;
    const channelUrl = channel.url;

    const messageText = lastMsg && 'message' in lastMsg ? (lastMsg as UserMessage | AdminMessage).message : null;

    if (!lastMsg || !lastMsg.messageId || !(lastMsg.isUserMessage() || lastMsg.isAdminMessage()) || !messageText) {
      setTranslatedLastMessages(prev => ({ ...prev, [channelUrl]: { text: messageText || null, isLoading: false, error: null, sourceLang: 'en' } }));
      return;
    }

    const existingTranslation = translatedLastMessages[channelUrl];

    if (!forceUpdate &&
        existingTranslation &&
        !existingTranslation.isLoading &&
        existingTranslation.sourceLang === language &&
        existingTranslation.text &&
        existingTranslation.messageId === lastMsg.messageId) {
      return;
    }
    if (language === 'en') {
        const processedText = applyCustomLastMessageTranslation(lastMsg.message, language);
        if (existingTranslation?.text !== processedText || existingTranslation?.sourceLang !== 'en') {
            setTranslatedLastMessages(prev => ({ ...prev, [channelUrl]: { text: processedText, isLoading: false, error: null, sourceLang: 'en', messageId: lastMsg.messageId } }));
        }
        return;
    }


    if (!sdk.appId) {
      setTranslatedLastMessages(prev => ({ ...prev, [channelUrl]: { text: lastMsg.message, isLoading: false, error: "App ID Error", sourceLang: 'en', messageId: lastMsg.messageId } }));
      return;
    }

    setTranslatedLastMessages(prev => ({ ...prev, [channelUrl]: { text: prev[channelUrl]?.text || lastMsg.message, isLoading: true, error: null, sourceLang: language, messageId: lastMsg.messageId } }));

    try {
      // Sendbird API uses 'ja' for Japanese, but our app uses 'jp'
      const apiLanguage = language === 'jp' ? 'ja' : language;
      const apiUrl = `https://api-${sdk.appId}.sendbird.com/v3/group_channels/${channelUrl}/messages/${lastMsg.messageId}/translation`;
      const response = await axios.post(
        apiUrl,
        { target_langs: [apiLanguage] },
        { headers: { 'Api-Token': SENDBIRD_API_TOKEN, 'Content-Type': 'application/json' } }
      );

      if (response.data?.translations?.[apiLanguage]) {
        const translatedText = applyCustomLastMessageTranslation(response.data.translations[apiLanguage], language);
        setTranslatedLastMessages(prev => ({ ...prev, [channelUrl]: { text: translatedText, isLoading: false, error: null, sourceLang: language, messageId: lastMsg.messageId } }));
      } else {
        const fallbackText = applyCustomLastMessageTranslation(lastMsg.message, language);
        setTranslatedLastMessages(prev => ({ ...prev, [channelUrl]: { text: fallbackText, isLoading: false, error: null, sourceLang: 'en', messageId: lastMsg.messageId } }));
      }
    } catch (err: any) {
      const fallbackText = applyCustomLastMessageTranslation(lastMsg.message, language);
      setTranslatedLastMessages(prev => ({ ...prev, [channelUrl]: { text: fallbackText, isLoading: false, error: currentTexts.translationError, sourceLang: 'en', messageId: lastMsg.messageId } }));
    }
  }, [sdk.appId, language, translatedLastMessages, currentTexts.translationError, SENDBIRD_API_TOKEN]);

  // Fetch channel from Sendbird when channel URL is available
  const fetchConsultationChannel = useCallback(async (channelUrl: string) => {
    if (!sdk || !channelUrl) return;

    try {
      const channel = await sdk.groupChannel.getChannel(channelUrl);
      setConsultationChannel(channel);
      console.log('Fetched consultation channel:', channel.url, 'Members:', channel.members.length);
    } catch (error) {
      console.error('Error fetching consultation channel:', error);
      setConsultationChannel(null);
    }
  }, [sdk]);

  useEffect(() => {
    if (!sdk.currentUser?.userId) {
      setIsLoadingSendbird(false);
      return;
    }
    setIsLoadingSendbird(true);
    const col = sdk.groupChannel.createGroupChannelCollection({ order: GroupChannelListOrder.LATEST_LAST_MESSAGE, limit: 20 });

    // Process channels by fetching data and translating messages
    const processChannels = (channels: GroupChannel[]) => {
        const channelsToFetchDataFor = channels.filter(ch => !channelData[ch.url]);
        if (channelsToFetchDataFor.length > 0) {
            Promise.all(channelsToFetchDataFor.map(ch => fetchChannelData(ch.url)))
                .then(results => {
                    setChannelData(prev => {
                        const next = { ...prev };
                        channelsToFetchDataFor.forEach((ch, index) => {
                            if (results[index]) { next[ch.url] = results[index]; }
                        });
                        return next;
                    });
                });
        }
        channels.forEach(channel => {
            if (channel.lastMessage) {
                translateLastMessage(channel, false);
            }
        });
    };


    // Handle channel collection events for real-time updates
    const collectionHandler = {
      onChannelsAdded: (_context: any, channels: any[]) => processChannels(channels as GroupChannel[]),
      onChannelsUpdated: (_context: any, channels: any[]) => processChannels(channels as GroupChannel[]),
      onChannelsDeleted: (_context: any, channelUrls: string[]) => {
        setChannelData(prev => { const next = { ...prev }; channelUrls.forEach(url => delete next[url]); return next; });
        setTranslatedLastMessages(prev => { const next = { ...prev }; channelUrls.forEach(url => delete next[url]); return next; });
      },
    };
    col.setGroupChannelCollectionHandler(collectionHandler);
    setCollection(col);

    col.loadMore().then(initialChannels => {
        processChannels(initialChannels, true);
        setIsLoadingSendbird(false);
    }).catch(err => {
        console.error("Error during initial Sendbird channel load:", err);
        setIsLoadingSendbird(false);
    });

    const handlerId = 'GCL_Unread_' + Date.now();
    const groupChannelHandler = new GroupChannelHandler({
        onUnreadMemberStatusUpdated: () => { }
    });
    sdk.groupChannel.addGroupChannelHandler(handlerId, groupChannelHandler);

    return () => {
        col?.dispose();
        sdk.groupChannel.removeGroupChannelHandler(handlerId);
        setCollection(null);
    };
  }, [sdk, fetchChannelData]);


    // Handle WebSocket messages
  const handleWebSocketMessage = useCallback((message: any) => {
    console.log('GroupChannelListScreen - WebSocket message received:', JSON.stringify(message));
    if (!message) {
      console.log('GroupChannelListScreen - Empty message received');
      return;
    }

    // Handle different message types
    if (message.type === 'CONNECTION_SUCCESS') {
      console.log('GroupChannelListScreen - Connection success, waiting for STATUS_UPDATE');
    } else if (message.type === 'WELCOME') {
      console.log('GroupChannelListScreen - Welcome message received');
    } else if (message.type === 'STATUS_UPDATE' && message.success) {
      const data = message.data;
      console.log('GroupChannelListScreen - WebSocket STATUS_UPDATE data:', data);

      // Use the status field directly from server
      let status = data.status || 'IDLE';

      // Fallback to flag-based detection if status field is not present
      if (!data.status) {
        if (data.userPreStatus || data.isPre === true || data.isOpenPreChannel === true) {
          status = 'PRE_EXAMINATION_IN_PROGRESS';
        } else if (data.userWaitStatus || data.isWaitingDoctor === true) {
          status = 'WAITING_FOR_DOCTOR';
        } else if (data.userStatus || data.consultationStatus === true) {
          status = 'MAIN_CONSULTATION_IN_PROGRESS';
        }
      }

      console.log('Consultation status from WebSocket:', status);
      console.log('Full WebSocket data:', data);
      setCurrentConsultationStatus(status);

      // Update ongoing consultation states
      setHasOngoingPreExamination(status === 'PRE_EXAMINATION_IN_PROGRESS');
      setHasOngoingMainConsultation(status === 'MAIN_CONSULTATION_IN_PROGRESS');

      // Store userSelectMedicalDep if available
      if (data.userSelectMedicalDep && Array.isArray(data.userSelectMedicalDep)) {
        console.log('Setting userSelectMedicalDep:', data.userSelectMedicalDep);
        setUserSelectMedicalDep(data.userSelectMedicalDep);
      }

      // Update channel URLs based on status
      if (status === 'MAIN_CONSULTATION_IN_PROGRESS') {
        const channelUrl = data.mainConsultationChannelUrl || data.channelUrl || data.userChannelUrl || null;
        console.log('Main consultation - status:', status, 'channelUrl:', channelUrl);
        if (channelUrl && typeof channelUrl === 'string' && channelUrl.trim()) {
          const trimmedUrl = channelUrl.trim();
          setMainConsultationChannelUrl(trimmedUrl);
          console.log('Set mainConsultationChannelUrl to:', trimmedUrl);
          // Fetch channel from Sendbird
          fetchConsultationChannel(trimmedUrl);
        } else {
          setMainConsultationChannelUrl(null);
          setConsultationChannel(null);
          console.log('Set mainConsultationChannelUrl to null');
        }
        setPreExaminationChannelUrl(null);
      } else if (status === 'PRE_EXAMINATION_IN_PROGRESS') {
        const channelUrl = data.channelUrl || data.userChannelUrl || null;
        console.log('Pre-examination - status:', status, 'channelUrl:', channelUrl);
        if (channelUrl && typeof channelUrl === 'string' && channelUrl.trim()) {
          const trimmedUrl = channelUrl.trim();
          setPreExaminationChannelUrl(trimmedUrl);
          console.log('Set preExaminationChannelUrl to:', trimmedUrl);
          // Fetch channel from Sendbird
          fetchConsultationChannel(trimmedUrl);
        } else {
          setPreExaminationChannelUrl(null);
          setConsultationChannel(null);
          console.log('Set preExaminationChannelUrl to null');
        }
        setMainConsultationChannelUrl(null);
      } else {
        console.log('Neither status - clearing both URLs');
        setMainConsultationChannelUrl(null);
        setPreExaminationChannelUrl(null);
        setConsultationChannel(null);
      }
    }
  }, [fetchConsultationChannel]);

  // Debug current state
  useEffect(() => {
    console.log('Current state - activeTab:', activeTab, 'status:', currentConsultationStatus, 'mainUrl:', mainConsultationChannelUrl, 'preUrl:', preExaminationChannelUrl);
  }, [activeTab, currentConsultationStatus, mainConsultationChannelUrl, preExaminationChannelUrl]);

  // Store the handler in a ref to prevent recreating it
  useEffect(() => {
    messageHandlerRef.current = handleWebSocketMessage;
  }, [handleWebSocketMessage]);

  // Set up WebSocket connection when component mounts
  useEffect(() => {
    if (userInfo?.email) {
      console.log('Setting up WebSocket for GroupChannelListScreen with email:', userInfo.email);

      // Create a stable handler that uses the ref
      const stableHandler = (message: any) => {
        console.log('GroupChannelListScreen - stableHandler invoked with message:', message);
        if (messageHandlerRef.current) {
          messageHandlerRef.current(message);
        }
      };

      // Connect WebSocket (this will reuse existing connection if already connected)
      WebSocketManager.connect(userInfo.email);

      // Add the stable handler
      WebSocketManager.addMessageHandler(stableHandler);
      console.log('WebSocket message handler added for GroupChannelListScreen');

      // Request initial status after a short delay to ensure connection is established
      setTimeout(() => {
        console.log('Requesting initial status from GroupChannelListScreen');
        WebSocketManager.send({
          type: 'GET_STATUS',
          userEmail: userInfo.email
        });
      }, 500);

      return () => {
        console.log('Removing WebSocket message handler from GroupChannelListScreen');
        WebSocketManager.removeMessageHandler(stableHandler);
      };
    }
  }, [userInfo?.email]); // Only depend on email, not the handler

  useFocusEffect(useCallback(() => {
    fetchHistoryLists();

    // Request status update when screen gains focus
    console.log('GroupChannelListScreen gained focus - requesting status update');
    if (userInfo?.email) {
      // Check if WebSocket is connected first
      if (!WebSocketManager.isConnected()) {
        console.log('WebSocket not connected, reconnecting...');
        WebSocketManager.connect(userInfo.email);
        // Wait longer for connection to establish
        setTimeout(() => {
          console.log('Sending GET_STATUS request after reconnect with email:', userInfo.email);
          WebSocketManager.send({
            type: 'GET_STATUS',
            userEmail: userInfo.email
          });
        }, 1500);
      } else {
        // WebSocket is already connected, send immediately
        setTimeout(() => {
          console.log('Sending GET_STATUS request with email:', userInfo.email);
          WebSocketManager.send({
            type: 'GET_STATUS',
            userEmail: userInfo.email
          });
        }, 100);
      }
    }
  }, [fetchHistoryLists, userInfo?.email]));

  // Filter channels based on active tab and sort by most recent message
  const displayedChannels = useMemo(() => {
    if (!collection?.channels || collection.channels.length === 0) return [];
    const sourceUrls = activeTab === 'preExamination' ? preEndChannelUrls : endChannelUrls;
    return collection.channels
        .filter(channel => sourceUrls.has(channel.url))
        .sort((a, b) => (b.lastMessage?.createdAt ?? b.createdAt ?? 0) - (a.lastMessage?.createdAt ?? a.createdAt ?? 0));
  }, [collection?.channels, activeTab, preEndChannelUrls, endChannelUrls]);

  useEffect(() => {
    if (displayedChannels.length > 0) {
      displayedChannels.forEach(channel => {
        translateLastMessage(channel, true);
      });
    }
  }, [language, displayedChannels]);


  const showInitialLoading = (isLoadingSendbird || isLoadingHistory) && displayedChannels.length === 0;

  // Render individual channel item with user info, message preview, and download button
  const renderItem = useCallback(({ item }: { item: GroupChannel }) => {
    const onPressChannel = () => navigation.navigate(Routes.GroupChannel, { channelUrl: item.url });
    const currentUser = sdk.currentUser;
    const otherMembers = item.members.filter((member) => member.userId !== currentUser?.userId);
    const profileUrlSource = otherMembers[0]?.profileUrl ? { uri: otherMembers[0].profileUrl } : require('../../../assets/default_profile.png');
    const otherMemberNickname = otherMembers[0]?.nickname || "Unknown";
    const channelInfo = channelData?.[item.url];
    const lastMsg = item.lastMessage as UserMessage | AdminMessage | FileMessage | null;
    let displayMessage: string = currentTexts.noMessagesYet;

    const translatedInfo = translatedLastMessages[item.url];

    if (activeTab === 'mainConsultation') {
      // Check endListData first, then channelInfo
      const endData = endListData[item.url];
      const diseaseName = endData?.userDisease?.trim() || channelInfo?.userDisease?.trim() || currentTexts.diagnosticNameUnknown;
      displayMessage = `${currentTexts.diagnosticNameLabel} ${diseaseName}`;
    } else {
        if (lastMsg) {
            if (lastMsg.isFileMessage()) {
                displayMessage = (lastMsg as FileMessage).name?.trim() || currentTexts.fileMessageLabel;
            } else if (translatedInfo?.isLoading) {
                displayMessage = currentTexts.translating;
            } else if (translatedInfo?.error) {
                displayMessage = lastMsg.message || currentTexts.translationError;
            } else if (translatedInfo?.text) {
                displayMessage = translatedInfo.text;
            } else {
                displayMessage = lastMsg.message || currentTexts.noMessagesYet;
            }
        }
    }


    const timeValue = lastMsg?.createdAt || item.createdAt || 0;
    let formattedTime = '';
    if (timeValue > 0) {
       try {
            const messageTime = dayjs(timeValue);
            if (messageTime.isValid()) {
                formattedTime = messageTime.isToday() ? messageTime.format('hh:mm A') : messageTime.format('YYYY-MM-DD');
            }
        } catch (e) { }
    }
    const unreadCountValue = item.unreadMessageCount;
    const unreadMessageCount = (typeof unreadCountValue === 'number' && unreadCountValue > 0) ? unreadCountValue : null;

    // Handle prescription PDF download - using EndList prescription data
    const handleDownload = () => {
      console.log('[Prescription] handleDownload called for channel:', item.url);
      // Get prescription from endListData
      const endData = endListData[item.url];
      console.log('[Prescription] endData:', endData);

      // prescription is an array from EndList
      if (endData?.prescription && Array.isArray(endData.prescription) && endData.prescription.length > 0) {
        // Get the first prescription object
        const prescriptionObj = endData.prescription[0];
        console.log('[Prescription] prescriptionObj:', prescriptionObj);

        // Handle both string and object types
        let prescriptionUrl;
        if (typeof prescriptionObj === 'string') {
          prescriptionUrl = prescriptionObj;
        } else if (prescriptionObj && typeof prescriptionObj === 'object') {
          // The prescription URL is in the 'prescription' field of the object
          prescriptionUrl = prescriptionObj.prescription || prescriptionObj.url;
        }

        console.log('[Prescription] prescriptionUrl:', prescriptionUrl);

        if (prescriptionUrl && typeof prescriptionUrl === 'string' && prescriptionUrl.trim()) {
          let pdfUrl = prescriptionUrl.trim();
          if (pdfUrl.startsWith('/pdfUploads/')) {
            pdfUrl = `http://${APP_IP}:${APP_PORT}${pdfUrl}`;
          }
          console.log('[Prescription] Opening PDF URL:', pdfUrl);
          setPdfUri(pdfUrl);
          setShowPdf(true);
        } else {
          Alert.alert(currentTexts.noPrescriptionTitle, currentTexts.noPrescriptionMessage);
        }
      } else {
        // Fallback to channelInfo if endListData doesn't have prescription
        const prescriptionUrl = channelInfo?.prescription?.trim();
        if (prescriptionUrl) {
          let pdfUrl = prescriptionUrl;
          if (prescriptionUrl.startsWith('/pdfUploads/')) {
            pdfUrl = `http://${APP_IP}:${APP_PORT}${prescriptionUrl}`;
          }
          console.log('[Prescription] Opening PDF URL:', pdfUrl);
          setPdfUri(pdfUrl);
          setShowPdf(true);
        } else {
          Alert.alert(currentTexts.noPrescriptionTitle, currentTexts.noPrescriptionMessage);
        }
      }
    };

    if (activeTab === 'mainConsultation') {
      // Get endData for this channel
      const endData = endListData[item.url];

      // Main consultation layout with buttons - no overall press action
      return (
        <View style={styles.channelContainer}>
          <View style={styles.mainConsultationContainer}>
            <View style={styles.mainConsultationTopSection}>
              <Image source={profileUrlSource} style={styles.profileImage}/>
              <View style={styles.channelDetails}>
                <View style={styles.topRow}>
                  <Text style={styles.nickname} numberOfLines={1}>{otherMemberNickname}</Text>
                  <Text style={styles.messageTime}>{formattedTime}</Text>
                </View>
                <View style={styles.bottomRowWithBadge}>
                  <Text style={styles.lastMessage} numberOfLines={1}>{displayMessage}</Text>
                  {unreadMessageCount !== null && (
                    <View style={styles.unreadCountContainer}>
                      <Text style={styles.unreadCount}>{unreadMessageCount}</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
            <View style={styles.consultationButtonsContainer}>
              <TouchableOpacity style={styles.chatHistoryButton} onPress={onPressChannel}>
                <Image source={require('../../../assets/ChatHistoryIcon.png')} style={styles.chatHistoryIcon} />
                <Text style={styles.chatHistoryButtonText}>Chat History</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.prescriptionButton,
                  (!endData?.prescription || endData.prescription.length === 0) && styles.prescriptionButtonDisabled
                ]}
                onPress={handleDownload}
                disabled={!endData?.prescription || endData.prescription.length === 0}
              >
                <Text style={[
                  styles.prescriptionButtonText,
                  (!endData?.prescription || endData.prescription.length === 0) && styles.prescriptionButtonTextDisabled
                ]}>Prescription</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    } else {
      // Pre-examination layout (updated with time at nickname level)
      return (
        <View style={styles.channelContainer}>
          <Pressable onPress={onPressChannel} style={styles.pressableContainer}>
            <Image source={profileUrlSource} style={styles.profileImage}/>
            <View style={styles.channelDetails}>
              <View style={styles.topRow}>
                <Text style={styles.nickname} numberOfLines={1}>{otherMemberNickname}</Text>
                <Text style={styles.messageTime}>{formattedTime}</Text>
              </View>
              <View style={styles.bottomRowWithBadge}>
                <Text style={styles.lastMessage} numberOfLines={1}>{displayMessage}</Text>
                {unreadMessageCount !== null && (
                  <View style={styles.unreadCountContainer}>
                    <Text style={styles.unreadCount}>{unreadMessageCount}</Text>
                  </View>
                )}
              </View>
            </View>
          </Pressable>
        </View>
      );
    }
  }, [activeTab, channelData, endListData, currentTexts, navigation, sdk.currentUser?.userId, language, translatedLastMessages, APP_IP, APP_PORT]);


  // Load more channels when scrolling reaches end
  const onLoadMoreChannel = useCallback(async () => {
    // Only load more if we have channels to display and collection has more
    if (collection?.hasMore && !isLoadingSendbird && !isLoadingHistory && displayedChannels.length > 0) {
      setIsLoadingSendbird(true);
      try {
        const moreChannels = await collection.loadMore();
        const existingUrls = Object.keys(channelData);
        const newlyLoadedChannels = moreChannels.filter(ch => !existingUrls.includes(ch.url));
        if (newlyLoadedChannels.length > 0) {
          const results = await Promise.all(newlyLoadedChannels.map(ch => fetchChannelData(ch.url)));
          setChannelData(prev => { const next = { ...prev }; newlyLoadedChannels.forEach((ch, index) => { if (results[index]) next[ch.url] = results[index]; }); return next; });
          newlyLoadedChannels.forEach(channel => { if (channel.lastMessage) { translateLastMessage(channel, false); } });
        }
      } catch (error) { console.error("Error loading more Sendbird channels:", error); }
      finally { setIsLoadingSendbird(false); }
    }
  }, [collection, isLoadingSendbird, isLoadingHistory, channelData, fetchChannelData, translateLastMessage, displayedChannels.length]);


  const ListEmptyComponent = useMemo(() => {
    if (!isLoadingSendbird && !isLoadingHistory && displayedChannels.length === 0) {
        return (<View style={styles.listEmptyComponent}><Image source={require('../../../assets/Disable_History.png')} style={styles.disableHistoryIcon} /><Text style={styles.emptyText}>{currentTexts.noChannels}</Text></View>);
    }
    return null;
  }, [isLoadingSendbird, isLoadingHistory, displayedChannels.length, currentTexts.noChannels]);

  // Render tab navigation between pre-examination and main consultation
  const renderTabs = () => (
    <View style={styles.tabContainer}>
      <TouchableOpacity style={styles.tabButton} onPress={() => setActiveTab('preExamination')} disabled={activeTab === 'preExamination'}>
        <View style={styles.tabButtonContent}>
          <Text style={[styles.tabText, activeTab === 'preExamination' ? styles.tabTextActive : styles.tabTextInactive]}>{currentTexts.preExamination}</Text>
          {hasOngoingPreExamination && (
            <View style={styles.tabRedDot} />
          )}
        </View>
        {activeTab === 'preExamination' && <View style={styles.tabUnderline} />}
      </TouchableOpacity>
      <TouchableOpacity style={styles.tabButton} onPress={() => setActiveTab('mainConsultation')} disabled={activeTab === 'mainConsultation'}>
        <View style={styles.tabButtonContent}>
          <Text style={[styles.tabText, activeTab === 'mainConsultation' ? styles.tabTextActive : styles.tabTextInactive]}>{currentTexts.mainConsultation}</Text>
          {hasOngoingMainConsultation && (
            <View style={styles.tabRedDot} />
          )}
        </View>
        {activeTab === 'mainConsultation' && <View style={styles.tabUnderline} />}
      </TouchableOpacity>
    </View>
  );

  return (
    <>
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="white"
        translucent={false}
      />
      {renderTabs()}
      <View style={styles.consultationSection}>
        {/* Show button for PRE_EXAMINATION_IN_PROGRESS in pre-examination tab */}
        {activeTab === 'preExamination' && currentConsultationStatus === 'PRE_EXAMINATION_IN_PROGRESS' && preExaminationChannelUrl ? (
          <View style={styles.consultationButtonWrapper}>
            <TouchableOpacity
              style={styles.consultationChannelContainer}
              onPress={() => {
                if (preExaminationChannelUrl) {
                  navigation.navigate(Routes.GroupChannel, {
                    channelUrl: preExaminationChannelUrl,
                  });
                }
              }}
            >
              <View style={styles.consultationPressableContainer}>
                <Image
                  source={(() => {
                    if (consultationChannel) {
                      const otherMembers = consultationChannel.members.filter(m => m.userId !== sdk.currentUser?.userId);
                      if (otherMembers[0]?.profileUrl) {
                        return { uri: otherMembers[0].profileUrl };
                      }
                    }
                    return require('../../../assets/default_profile.png');
                  })()}
                  style={styles.consultationProfileImage}
                />
                <View style={styles.consultationChannelDetails}>
                  <View style={styles.consultationTopRow}>
                    <Text style={styles.consultationNickname} numberOfLines={1}>
                      {(() => {
                        if (consultationChannel) {
                          const otherMembers = consultationChannel.members.filter(m => m.userId !== sdk.currentUser?.userId);
                          return otherMembers[0]?.nickname || 'Doctor';
                        }
                        return 'Doctor';
                      })()}
                    </Text>
                  </View>
                  <View style={styles.consultationBottomRow}>
                    <Text style={styles.consultationStatusText}>
                      {language === 'ko' ? '예진 진행 중' :
                       language === 'es' ? 'Pre-examen en progreso' :
                       language === 'jp' ? '予診進行中' :
                       'Pre-examination in progress'}
                    </Text>
                  </View>
                </View>
                <View style={styles.consultationRightSection}>
                  <Text style={styles.consultationTime}>
                    {(() => {
                      if (consultationChannel?.lastMessage) {
                        const messageTime = dayjs(consultationChannel.lastMessage.createdAt);
                        if (messageTime.isValid()) {
                          return messageTime.isToday() ? messageTime.format('hh:mm A') : messageTime.format('YYYY-MM-DD');
                        }
                      } else if (consultationChannel?.createdAt) {
                        const channelTime = dayjs(consultationChannel.createdAt);
                        if (channelTime.isValid()) {
                          return channelTime.isToday() ? channelTime.format('hh:mm A') : channelTime.format('YYYY-MM-DD');
                        }
                      }
                      return '';
                    })()}
                  </Text>
                  <Image
                    source={require('../../../assets/iconBack.png')}
                    style={styles.consultationArrowIcon}
                  />
                </View>
              </View>
            </TouchableOpacity>
          </View>
        ) : activeTab === 'mainConsultation' && currentConsultationStatus === 'MAIN_CONSULTATION_IN_PROGRESS' && mainConsultationChannelUrl ? (
          /* Show button for MAIN_CONSULTATION_IN_PROGRESS in main consultation tab */
          <View style={styles.consultationButtonWrapper}>
            <TouchableOpacity
              style={styles.consultationChannelContainer}
              onPress={() => {
                if (mainConsultationChannelUrl) {
                  navigation.navigate(Routes.GroupChannel, {
                    channelUrl: mainConsultationChannelUrl,
                  });
                }
              }}
            >
              <View style={styles.consultationPressableContainer}>
                <Image
                  source={(() => {
                    if (consultationChannel) {
                      const otherMembers = consultationChannel.members.filter(m => m.userId !== sdk.currentUser?.userId);
                      if (otherMembers[0]?.profileUrl) {
                        return { uri: otherMembers[0].profileUrl };
                      }
                    }
                    return require('../../../assets/default_profile.png');
                  })()}
                  style={styles.consultationProfileImage}
                />
                <View style={styles.consultationChannelDetails}>
                  <View style={styles.consultationTopRow}>
                    <Text style={styles.consultationNickname} numberOfLines={1}>
                      {(() => {
                        if (consultationChannel) {
                          const otherMembers = consultationChannel.members.filter(m => m.userId !== sdk.currentUser?.userId);
                          return otherMembers[0]?.nickname || 'Doctor';
                        }
                        return 'Doctor';
                      })()}
                    </Text>
                  </View>
                  <View style={styles.consultationBottomRow}>
                    <Text style={styles.consultationStatusText}>
                      {language === 'ko' ? '진료 진행 중' :
                       language === 'es' ? 'Consulta en progreso' :
                       language === 'jp' ? '診察進行中' :
                       'Consultation in progress'}
                    </Text>
                  </View>
                </View>
                <View style={styles.consultationRightSection}>
                  <Text style={styles.consultationTime}>
                    {(() => {
                      if (consultationChannel?.lastMessage) {
                        const messageTime = dayjs(consultationChannel.lastMessage.createdAt);
                        if (messageTime.isValid()) {
                          return messageTime.isToday() ? messageTime.format('hh:mm A') : messageTime.format('YYYY-MM-DD');
                        }
                      } else if (consultationChannel?.createdAt) {
                        const channelTime = dayjs(consultationChannel.createdAt);
                        if (channelTime.isValid()) {
                          return channelTime.isToday() ? channelTime.format('hh:mm A') : channelTime.format('YYYY-MM-DD');
                        }
                      }
                      return '';
                    })()}
                  </Text>
                  <Image
                    source={require('../../../assets/iconBack.png')}
                    style={styles.consultationArrowIcon}
                  />
                </View>
              </View>
            </TouchableOpacity>
          </View>
        ) : (
          /* Show no consultation message */
          <>
            <Image
              source={require('../../../assets/NonChat.png')}
              style={styles.nonChatIcon}
              resizeMode="contain"
            />
            <Text style={styles.noPreExaminationText}>
              {activeTab === 'preExamination'
                ? (language === 'ko' ? '진행 중인 예진이 없습니다' :
                   language === 'es' ? 'No hay pre-exámenes en progreso' :
                   language === 'jp' ? '進行中の予診はありません' :
                   'No pre-examinations in progress')
                : (language === 'ko' ? '진행 중인 진료가 없습니다' :
                   language === 'es' ? 'No hay consultas principales en progreso' :
                   language === 'jp' ? '進行中の診察はありません' :
                   'No main consultations in progress')}
            </Text>
          </>
        )}
      </View>
      {showInitialLoading && <ActivityIndicator style={StyleSheet.absoluteFill} size="large" color="#01B6CD"/>}
      <FlatList
        data={displayedChannels}
        renderItem={renderItem}
        keyExtractor={(item) => item.url}
        onEndReached={onLoadMoreChannel}
        onEndReachedThreshold={0.5}
        contentContainerStyle={displayedChannels.length === 0 ? styles.flatListEmptyContainer : styles.flatListContainer}
        ListEmptyComponent={ListEmptyComponent}
        ListHeaderComponent={(
          <View style={styles.completedHeader}>
            <Text style={styles.completedHeaderText}>
              {activeTab === 'mainConsultation'
                ? (language === 'ko' ? '완료된 진료' :
                   language === 'es' ? 'Consulta completada' :
                   language === 'jp' ? '完了した診察' :
                   'Completed Consultation')
                : (language === 'ko' ? '완료된 예진' :
                   language === 'es' ? 'Pre-examen completado' :
                   language === 'jp' ? '完了した予診' :
                   'Completed Pre-examination')}
            </Text>
            <View style={styles.completedHeaderLine} />
          </View>
        )}
        extraData={{ activeTab, language, translatedLastMessages }}
      />
      {pdfUri && (
        <Modal animationType="slide" transparent={false} visible={showPdf} onRequestClose={() => setShowPdf(false)}>
           <SafeAreaView style={{ flex: 1 }}>
              <WebView
                originWhitelist={['*']} source={{ uri: `https://docs.google.com/viewer?url=${encodeURIComponent(pdfUri)}&embedded=true` }}
                style={{ flex: 1, backgroundColor: '#555' }}
                onError={() => { Alert.alert("Error", "Could not display PDF."); setShowPdf(false); }}
                onHttpError={() => { Alert.alert("Error", "Could not load PDF."); setShowPdf(false); }}
                startInLoadingState={true}
                renderLoading={() => <ActivityIndicator size="large" style={StyleSheet.absoluteFill} color="#FFF"/>}
              />
              <View style={styles.buttonContainer}>
                <TouchableOpacity style={[styles.button, styles.cancelButton]} onPress={() => setShowPdf(false)}><Text style={styles.buttonText}>{currentTexts.pdfCancel}</Text></TouchableOpacity>
                <TouchableOpacity style={[styles.button, styles.downloadButton]} onPress={() => Linking.openURL(pdfUri).catch(() => Alert.alert("Download Error", "Could not open link."))}><Text style={styles.buttonText}>{currentTexts.pdfDownload}</Text></TouchableOpacity>
              </View>
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
    tabContainer: { 
      flexDirection: 'row', 
      backgroundColor: '#FFFFFF', 
      borderTopWidth: 0,
      borderTopColor: 'transparent',
      borderLeftWidth: 0,
      borderRightWidth: 0,
      ...Platform.select({
        ios: {
          borderTopWidth: 0,
          borderTopColor: 'transparent',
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
      zIndex: 1 
    },
    tabButton: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: normalize(15), position: 'relative' },
    tabButtonContent: { flexDirection: 'row', alignItems: 'center', position: 'relative' },
    tabText: { fontSize: normalize(16), lineHeight: normalize(18), fontFamily: 'Figtree-SemiBold' },
    tabTextActive: { color: '#2E7C9A' },
    tabTextInactive: { color: '#9CABAD' },
    tabUnderline: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, backgroundColor: '#2E7C9A' },
    tabRedDot: {
      position: 'absolute',
      top: -2,
      right: -15,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#FF0000',
    },
    listEmptyComponent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: normalize(20), marginTop: normalize(50) },
    disableHistoryIcon: { width: normalize(50), height: normalize(50), marginBottom: normalize(15), opacity: 0.6 },
    emptyText: { fontSize: normalize(17), lineHeight: normalize(22), fontFamily: 'Figtree-Regular', color: '#888888', textAlign: 'center' },
    channelContainer: { paddingVertical: normalize(1), paddingHorizontal: normalize(6), borderBottomWidth: 1, borderBottomColor: '#F0F0F0', backgroundColor: '#FFFFFF' },
    pressableContainer: { flexDirection: 'row', alignItems: 'center', paddingVertical: normalize(10), paddingHorizontal: normalize(16) },
    profileImage: { width: normalize(48), height: normalize(48), borderRadius: normalize(24), marginRight: normalize(12) },
    channelDetails: { flex: 1, justifyContent: 'center', marginRight: normalize(8) },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: normalize(4) },
    nickname: { fontSize: normalize(22), fontFamily: 'Figtree-Bold', color: '#2F3637', flexShrink: 1 },
    bottomRow: { flexDirection: 'column', alignItems: 'flex-start', marginTop: normalize(4) },
    bottomRowWithBadge: { flexDirection: 'row', alignItems: 'center', marginTop: normalize(4) },
    lastMessage: { fontSize: normalize(15), color: '#9CABAD', fontFamily: 'Figtree-Regular', lineHeight: normalize(19), flex: 1 },
    rightSection: { alignItems: 'flex-end', justifyContent: 'space-between', minHeight: normalize(48) },
    messageTime: { fontSize: normalize(12), color: '#9CABAD', fontFamily: 'Figtree-Regular' },
    statusIconsContainer: { flexDirection: 'row', alignItems: 'center', marginTop: normalize(4) },
    unreadCountContainer: { backgroundColor: '#01B6CD', borderRadius: normalize(10), height: normalize(20), minWidth: normalize(20), paddingHorizontal: normalize(7), justifyContent: 'center', alignItems: 'center', marginLeft: normalize(8) },
    unreadCount: { color: 'white', fontFamily: 'Figtree-Bold', fontSize: normalize(11) },
    downloadButtonTouchable: { padding: normalize(2) },
    downloadIcon: { width: normalize(24), height: normalize(24) },
    buttonContainer: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: normalize(10), paddingHorizontal: normalize(10), borderTopColor: '#E0E0E0', borderTopWidth: 1, backgroundColor: '#F8F8F8' },
    button: { flex: 1, paddingVertical: normalize(12), marginHorizontal: normalize(6), borderRadius: normalize(8), alignItems: 'center', justifyContent: 'center', elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 1 },
    cancelButton: { backgroundColor: '#8A9A9A' },
    downloadButton: { backgroundColor: '#01B6CD' },
    buttonText: { color: '#FFFFFF', fontSize: normalize(16), fontFamily: 'Figtree-Bold' },
    flatListContainer: {
      paddingBottom: normalize(20),
    },
    flatListEmptyContainer: { flex: 1 },
    consultationSection: {
      backgroundColor: '#F1F9FC',
      minHeight: normalize(110),
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: normalize(16),
      paddingVertical: normalize(12),
    },
    nonChatIcon: {
      width: normalize(43),
      height: normalize(43),
      marginBottom: normalize(8),
    },
    noPreExaminationText: {
      fontSize: normalize(16),
      fontFamily: 'Figtree-Regular',
      color: '#9CABAD',
      lineHeight: normalize(22),
      textAlign: 'center',
    },
    consultationButtonWrapper: {
      width: '100%',
    },
    consultationChannelContainer: {
      backgroundColor: '#FFFFFF',
      borderRadius: normalize(8),
      elevation: 2,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    consultationPressableContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: normalize(12),
      paddingHorizontal: normalize(16),
    },
    consultationProfileImage: {
      width: normalize(48),
      height: normalize(48),
      borderRadius: normalize(24),
      marginRight: normalize(12),
    },
    consultationChannelDetails: {
      flex: 1,
      justifyContent: 'center',
      marginRight: normalize(8),
    },
    consultationTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: normalize(4),
    },
    consultationNickname: {
      fontSize: normalize(22),
      fontFamily: 'Figtree-Bold',
      color: '#2F3637',
      flexShrink: 1,
    },
    consultationBottomRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: normalize(4),
    },
    consultationStatusText: {
      fontSize: normalize(15),
      color: '#9CABAD',
      fontFamily: 'Figtree-Medium',
      lineHeight: normalize(19),
    },
    consultationRightSection: {
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      minHeight: normalize(48),
    },
    consultationTime: {
      fontSize: normalize(12),
      color: '#9CABAD',
      fontFamily: 'Figtree-Regular',
      marginBottom: normalize(4),
    },
    consultationArrowIcon: {
      width: normalize(16),
      height: normalize(16),
      transform: [{ rotate: '180deg' }],
      tintColor: '#9CABAD',
    },
    completedHeader: {
      backgroundColor: '#FFFFFF',
      paddingTop: normalize(16),
      paddingBottom: normalize(8),
    },
    completedHeaderText: {
      fontSize: normalize(20),
      fontFamily: 'Figtree-SemiBold',
      color: '#2E7C9A',
      lineHeight: normalize(28),
      marginBottom: normalize(10),
      paddingHorizontal: normalize(16),
    },
    completedHeaderLine: {
      height: 1.5,
      backgroundColor: '#2E7C9A',
      width: '100%',
    },
    mainConsultationContainer: {
      flexDirection: 'column',
      paddingVertical: normalize(10),
      paddingHorizontal: normalize(16),
    },
    mainConsultationTopSection: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: normalize(5),
    },
    consultationButtonsContainer: {
      flexDirection: 'row',
      gap: normalize(8),
    },
    chatHistoryButton: {
      flex: 1,
      backgroundColor: '#2E7C9A',
      paddingHorizontal: normalize(12),
      paddingVertical: normalize(8),
      borderRadius: normalize(6),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    chatHistoryIcon: {
      width: normalize(16),
      height: normalize(16),
      marginRight: normalize(10),
      tintColor: '#FFFFFF',
    },
    chatHistoryButtonText: {
      color: '#FFFFFF',
      fontSize: normalize(13),
      fontFamily: 'Figtree-Regular',
    },
    prescriptionButton: {
      flex: 1,
      backgroundColor: '#F3F4F6',
      borderWidth: 1,
      borderColor: '#D1D5DB',
      paddingHorizontal: normalize(12),
      paddingVertical: normalize(8),
      borderRadius: normalize(6),
      alignItems: 'center',
    },
    prescriptionButtonText: {
      color: '#374151',
      fontSize: normalize(13),
      fontFamily: 'Figtree-Regular',
    },
    prescriptionButtonDisabled: {
      backgroundColor: '#E5E7EB',
      borderColor: '#D1D5DB',
      opacity: 0.6,
    },
    prescriptionButtonTextDisabled: {
      color: '#9CA3AF',
    },
});

export default GroupChannelListScreen;