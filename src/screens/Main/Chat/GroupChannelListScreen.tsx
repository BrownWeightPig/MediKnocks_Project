import React, { useEffect, useState, useContext, useMemo, useCallback } from 'react';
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
  channelUrl: string;
  userEmail: string;
  drEmail: string;
  chatEndTime: string;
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
      .replace(/Pre-examination/gi, '事前診察')
      .replace(/pre-examination/gi, '事前診察')
      .replace(/Pre examination/gi, '事前診察')
      .replace(/pre examination/gi, '事前診察')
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
  const { userInfo } = useContext(UserContext)!;

  const [translatedLastMessages, setTranslatedLastMessages] = useState<Record<string, TranslatedMessageState>>({});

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
      preExamination: "事前診察",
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
      const preEndPromise = axios.post(`http://${APP_IP}:${APP_PORT}/UserReturnHistory/PreEndList`, { userEmail: emailToFetch })
        .then(response => { preUrls = new Set(response.data.map((item: PreEndListItem) => item.pre_channelUrl).filter(Boolean)); })
        .catch(error => { if (!(error.response && error.response.status === 404)) console.error('Error fetching PreEndList:', error); });
      const endPromise = axios.post(`http://${APP_IP}:${APP_PORT}/UserReturnHistory/EndList`, { userEmail: emailToFetch })
        .then(response => { endUrls = new Set(response.data.map((item: EndListItem) => item.channelUrl).filter(Boolean)); })
        .catch(error => { if (!(error.response && error.response.status === 404)) console.error('Error fetching EndList:', error); });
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

    if (!lastMsg || !lastMsg.messageId || !(lastMsg.isUserMessage() || lastMsg.isAdminMessage()) || !lastMsg.message) {
      setTranslatedLastMessages(prev => ({ ...prev, [channelUrl]: { text: lastMsg?.message || null, isLoading: false, error: null, sourceLang: 'en' } }));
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


  useEffect(() => {
    if (!sdk.currentUser?.userId) {
      setIsLoadingSendbird(false);
      return;
    }
    setIsLoadingSendbird(true);
    const col = sdk.groupChannel.createGroupChannelCollection({ order: GroupChannelListOrder.LATEST_LAST_MESSAGE, limit: 20 });

    // Process channels by fetching data and translating messages
    const processChannels = (channels: GroupChannel[], isInitialLoad: boolean = false) => {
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
      onChannelsAdded: (_context: any, channels: GroupChannel[]) => processChannels(channels),
      onChannelsUpdated: (_context: any, channels: GroupChannel[]) => processChannels(channels, true),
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


  useFocusEffect(useCallback(() => { fetchHistoryLists(); }, [fetchHistoryLists]));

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
    const currentUser = sdk.currentUser ?? {};
    const otherMembers = item.members.filter((member) => member.userId !== currentUser.userId);
    const profileUrlSource = otherMembers[0]?.profileUrl ? { uri: otherMembers[0].profileUrl } : require('../../../assets/default_profile.png');
    const otherMemberNickname = otherMembers[0]?.nickname || "Unknown";
    const channelInfo = channelData?.[item.url];
    const lastMsg = item.lastMessage as UserMessage | AdminMessage | FileMessage | null;
    let displayMessage: string = currentTexts.noMessagesYet;

    const translatedInfo = translatedLastMessages[item.url];

    if (activeTab === 'mainConsultation') {
      const diseaseName = channelInfo?.userDisease?.trim() || currentTexts.diagnosticNameUnknown;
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

    // Handle prescription PDF download
    const handleDownload = () => {
      const prescriptionUrl = channelInfo?.prescription?.trim();
      if (prescriptionUrl) {
         let pdfUrl = prescriptionUrl;
         if (prescriptionUrl.startsWith('/pdfUploads/')) {
             pdfUrl = `http://${APP_IP}:${APP_PORT}${prescriptionUrl}`;
         }
         setPdfUri(pdfUrl); setShowPdf(true);
      } else { Alert.alert(currentTexts.noPrescriptionTitle, currentTexts.noPrescriptionMessage); }
    };

    return (
      <View style={styles.channelContainer}>
        <Pressable onPress={onPressChannel} style={styles.pressableContainer}>
          <Image source={profileUrlSource} style={styles.profileImage}/>
          <View style={styles.channelDetails}>
            <View style={styles.topRow}><Text style={styles.nickname} numberOfLines={1}>{otherMemberNickname}</Text></View>
            <View style={styles.bottomRow}><Text style={styles.lastMessage} numberOfLines={1}>{displayMessage}</Text></View>
          </View>
          <View style={styles.rightSection}>
            <Text style={styles.messageTime}>{formattedTime}</Text>
            <View style={styles.statusIconsContainer}>
              {unreadMessageCount !== null && (<View style={styles.unreadCountContainer}><Text style={styles.unreadCount}>{unreadMessageCount}</Text></View>)}
              {activeTab === 'mainConsultation' && (<TouchableOpacity onPress={handleDownload} style={styles.downloadButtonTouchable}><Image source={require('../../../assets/Download.png')} style={styles.downloadIcon}/></TouchableOpacity>)}
            </View>
          </View>
        </Pressable>
      </View>
    );
  }, [activeTab, channelData, currentTexts, navigation, sdk.currentUser?.userId, language, translatedLastMessages, APP_IP, APP_PORT]);


  // Load more channels when scrolling reaches end
  const onLoadMoreChannel = useCallback(async () => {
    if (collection?.hasMore && !isLoadingSendbird && !isLoadingHistory) {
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
  }, [collection, isLoadingSendbird, isLoadingHistory, channelData, fetchChannelData, translateLastMessage]);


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
        <Text style={[styles.tabText, activeTab === 'preExamination' ? styles.tabTextActive : styles.tabTextInactive]}>{currentTexts.preExamination}</Text>
        {activeTab === 'preExamination' && <View style={styles.tabUnderline} />}
      </TouchableOpacity>
      <TouchableOpacity style={styles.tabButton} onPress={() => setActiveTab('mainConsultation')} disabled={activeTab === 'mainConsultation'}>
        <Text style={[styles.tabText, activeTab === 'mainConsultation' ? styles.tabTextActive : styles.tabTextInactive]}>{currentTexts.mainConsultation}</Text>
        {activeTab === 'mainConsultation' && <View style={styles.tabUnderline} />}
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      {renderTabs()}
      {showInitialLoading && <ActivityIndicator style={StyleSheet.absoluteFill} size="large" color="#01B6CD"/>}
      <FlatList
        data={displayedChannels}
        renderItem={renderItem}
        keyExtractor={(item) => item.url}
        onEndReached={onLoadMoreChannel}
        onEndReachedThreshold={0.5}
        contentContainerStyle={displayedChannels.length === 0 ? styles.flatListEmptyContainer : styles.flatListContainer}
        ListEmptyComponent={ListEmptyComponent}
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
  );
};

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
    tabContainer: { flexDirection: 'row', backgroundColor: '#FFFFFF', shadowColor: '#2E7C9A', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 3, elevation: 5, zIndex: 1 },
    tabButton: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: normalize(15), position: 'relative' },
    tabText: { fontSize: normalize(16), lineHeight: normalize(18), fontFamily: 'Figtree-SemiBold' },
    tabTextActive: { color: '#2E7C9A' },
    tabTextInactive: { color: '#9CABAD' },
    tabUnderline: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, backgroundColor: '#2E7C9A' },
    listEmptyComponent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: normalize(20), marginTop: normalize(50) },
    disableHistoryIcon: { width: normalize(50), height: normalize(50), marginBottom: normalize(15), opacity: 0.6 },
    emptyText: { fontSize: normalize(17), lineHeight: normalize(22), fontFamily: 'Figtree-Regular', color: '#888888', textAlign: 'center' },
    channelContainer: { paddingVertical: normalize(1), paddingHorizontal: normalize(6), borderBottomWidth: 1, borderBottomColor: '#F0F0F0', backgroundColor: '#FFFFFF' },
    pressableContainer: { flexDirection: 'row', alignItems: 'center', paddingVertical: normalize(10), paddingHorizontal: normalize(16) },
    profileImage: { width: normalize(48), height: normalize(48), borderRadius: normalize(24), marginRight: normalize(12) },
    channelDetails: { flex: 1, justifyContent: 'center', marginRight: normalize(8) },
    topRow: { flexDirection: 'row', alignItems: 'center', marginBottom: normalize(4) },
    nickname: { fontSize: normalize(22), fontFamily: 'Figtree-Bold', color: '#2F3637', flexShrink: 1 },
    bottomRow: { flexDirection: 'row', alignItems: 'center', marginTop: normalize(4) },
    lastMessage: { fontSize: normalize(15), color: '#5E5E5E', fontFamily: 'Figtree-Regular', lineHeight: normalize(19) },
    rightSection: { alignItems: 'flex-end', justifyContent: 'space-between', minHeight: normalize(48) },
    messageTime: { fontSize: normalize(12), color: '#9CABAD', fontFamily: 'Figtree-Regular' },
    statusIconsContainer: { flexDirection: 'row', alignItems: 'center', marginTop: normalize(4) },
    unreadCountContainer: { backgroundColor: '#01B6CD', borderRadius: normalize(10), height: normalize(20), minWidth: normalize(20), paddingHorizontal: normalize(7), justifyContent: 'center', alignItems: 'center', marginRight: normalize(8) },
    unreadCount: { color: 'white', fontFamily: 'Figtree-Bold', fontSize: normalize(11) },
    downloadButtonTouchable: { padding: normalize(2) },
    downloadIcon: { width: normalize(24), height: normalize(24) },
    buttonContainer: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: normalize(10), paddingHorizontal: normalize(10), borderTopColor: '#E0E0E0', borderTopWidth: 1, backgroundColor: '#F8F8F8' },
    button: { flex: 1, paddingVertical: normalize(12), marginHorizontal: normalize(6), borderRadius: normalize(8), alignItems: 'center', justifyContent: 'center', elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 1 },
    cancelButton: { backgroundColor: '#8A9A9A' },
    downloadButton: { backgroundColor: '#01B6CD' },
    buttonText: { color: '#FFFFFF', fontSize: normalize(16), fontFamily: 'Figtree-Bold' },
    flatListContainer: { paddingBottom: normalize(20) },
    flatListEmptyContainer: { flex: 1 },
});

export default GroupChannelListScreen;