import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Image, FlatList, TouchableOpacity, Alert } from 'react-native';
import { BaseMessage, UserMessage } from '@sendbird/chat/message';
import { GroupChannel, GroupChannelHandler } from '@sendbird/chat/groupChannel';
import { isMyMessage } from '@sendbird/uikit-utils';
import { useRootContext } from '../contexts/RootContext';
import { useLanguage } from '../contexts/LanguageContext';
import SendingStatus from './SendingStatus';
import GoogleTTS from '../services/googleTTS';

type Props = {
  channel: GroupChannel;
  message: UserMessage;
  isFirstMessageOfGroup: boolean;
  userInfo?: {
    gender: 'male' | 'female';
  };
  currentStep?: number;
  isLastMessage: boolean;
};

const translationCache: Record<string, Record<string, string>> = {};

const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY_MS = 100;

// ⭐️ [수정] 요청하신 특정 단어 번역을 처리하는 헬퍼 함수
const applyCustomTranslations = (text: string, lang: string): string => {
  if (!text) return '';

  let modifiedText = text;

  // 2. 한국어(ko)일 경우, 지정된 단어를 고정된 번역으로 교체합니다.
  if (lang === 'ko') {
    modifiedText = modifiedText
      .replace(/전문가/gi, '의사')
      .replace(/시험 전/g, '예진')
      .replace(/Weight/g, '체중')
      .replace(/lbs/gi, '파운드')
      .replace(/Height/g, '키')
      .replace(/feet/gi, '피트')
      .replace(/inch/gi, '인치')
      .replace(/Smoke/g, '흡연')
      .replace(/Alcohol/g, '음주')
      .replace(/Chief Complaints/g, '증상')
      .replace(/Past History/g, '과거 또는 현재의 병력')
      .replace(/Family History/g, '가족력')
      .replace(/Current Medications/g, '복용중인 약물')
      .replace(/Allergies/g, '알러지')
      .replace(/Please confirm if your information is correct/g, '당신의 정보가 맞는지 확인해주세요')

  }
  
  // 3. 일본어(jp)일 경우, 지정된 단어를 고정된 번역으로 교체합니다.
  if (lang === 'jp') {
    modifiedText = modifiedText
      // Medical professionals
      .replace(/expert/gi, '医師')
      .replace(/specialist/gi, '医師')
      .replace(/doctor/gi, '医師')
      .replace(/Doctor/gi, '医師')
      .replace(/physician/gi, '医師')
      .replace(/medical professional/gi, '医療従事者')
      
      // Consultation types
      .replace(/Pre-examination/gi, '事前診察')
      .replace(/pre-examination/gi, '事前診察')
      .replace(/Pre examination/gi, '事前診察')
      .replace(/pre examination/gi, '事前診察')
      .replace(/consultation/gi, '診察')
      .replace(/Consultation/gi, '診察')
      .replace(/appointment/gi, '予約')
      .replace(/Appointment/gi, '予約')
      
      // Physical measurements
      .replace(/Weight/gi, '体重')
      .replace(/weight/gi, '体重')
      .replace(/lbs/gi, 'ポンド')
      .replace(/pounds/gi, 'ポンド')
      .replace(/pound/gi, 'ポンド')
      .replace(/Height/gi, '身長')
      .replace(/height/gi, '身長')
      .replace(/feet/gi, 'フィート')
      .replace(/foot/gi, 'フィート')
      .replace(/inch/gi, 'インチ')
      .replace(/inches/gi, 'インチ')
      .replace(/BMI/gi, 'BMI')
      
      // Lifestyle habits
      .replace(/Smoke/gi, '喫煙')
      .replace(/smoke/gi, '喫煙')
      .replace(/Smoking/gi, '喫煙')
      .replace(/smoking/gi, '喫煙')
      .replace(/Alcohol/gi, '飲酒')
      .replace(/alcohol/gi, '飲酒')
      .replace(/drinking/gi, '飲酒')
      .replace(/Drinking/gi, '飲酒')
      
      // Medical conditions
      .replace(/Chief Complaints/gi, '主訴')
      .replace(/chief complaints/gi, '主訴')
      .replace(/Chief complaint/gi, '主訴')
      .replace(/chief complaint/gi, '主訴')
      .replace(/Symptoms/gi, '症状')
      .replace(/symptoms/gi, '症状')
      .replace(/Symptom/gi, '症状')
      .replace(/symptom/gi, '症状')
      .replace(/diagnosis/gi, '診断')
      .replace(/Diagnosis/gi, '診断')
      .replace(/condition/gi, '状態')
      .replace(/Condition/gi, '状態')
      
      // Medical history
      .replace(/Past History/gi, '既往歴')
      .replace(/past history/gi, '既往歴')
      .replace(/Past Medical History/gi, '既往歴')
      .replace(/past medical history/gi, '既往歴')
      .replace(/Medical History/gi, '病歴')
      .replace(/medical history/gi, '病歴')
      .replace(/Family History/gi, '家族歴')
      .replace(/family history/gi, '家族歴')
      .replace(/Family Medical History/gi, '家族の病歴')
      .replace(/family medical history/gi, '家族の病歴')
      
      // Medications
      .replace(/Current Medications and Supplements/gi, '現在服用中の薬とサプリメント')
      .replace(/current medications and supplements/gi, '現在服用中の薬とサプリメント')
      .replace(/Current Medications/gi, '現在服用中の薬')
      .replace(/current medications/gi, '現在服用中の薬')
      .replace(/Medications/gi, '薬物')
      .replace(/medications/gi, '薬物')
      .replace(/Medication/gi, '薬')
      .replace(/medication/gi, '薬')
      .replace(/medicine/gi, '薬')
      .replace(/Medicine/gi, '薬')
      .replace(/drug/gi, '薬物')
      .replace(/Drug/gi, '薬物')
      .replace(/supplement/gi, 'サプリメント')
      .replace(/Supplement/gi, 'サプリメント')
      
      // Allergies
      .replace(/Allergies/gi, 'アレルギー')
      .replace(/allergies/gi, 'アレルギー')
      .replace(/Allergy/gi, 'アレルギー')
      .replace(/allergy/gi, 'アレルギー')
      .replace(/allergic/gi, 'アレルギー性')
      .replace(/Allergic/gi, 'アレルギー性')
      
      // Confirmation messages
      .replace(/Please confirm if your information is correct/gi, 'あなたの情報が正しいか確認してください')
      .replace(/Please confirm your information/gi, 'あなたの情報を確認してください')
      .replace(/Is this information correct/gi, 'この情報は正しいですか')
      .replace(/Confirm/gi, '確認')
      .replace(/confirm/gi, '確認')
      
      // Basic responses
      .replace(/\bYes\b/gi, 'はい')
      .replace(/\byes\b/gi, 'はい')
      .replace(/\bNo\b/gi, 'いいえ')
      .replace(/\bno\b/gi, 'いいえ')
      .replace(/OK/gi, 'OK')
      .replace(/Okay/gi, 'OK')
      .replace(/okay/gi, 'OK')
      .replace(/Thank you/gi, 'ありがとうございます')
      .replace(/thank you/gi, 'ありがとうございます')
      .replace(/Thanks/gi, 'ありがとう')
      .replace(/thanks/gi, 'ありがとう')
      
      // Pregnancy
      .replace(/Pregnant/gi, '妊娠')
      .replace(/pregnant/gi, '妊娠')
      .replace(/pregnancy/gi, '妊娠')
      .replace(/Pregnancy/gi, '妊娠')
      .replace(/Possible/gi, '可能性あり')
      .replace(/possible/gi, '可能性あり')
      .replace(/Impossible/gi, '可能性なし')
      .replace(/impossible/gi, '可能性なし')
      
      // Smoking status
      .replace(/Never smoked/gi, '喫煙経験なし')
      .replace(/never smoked/gi, '喫煙経験なし')
      .replace(/Quit smoking/gi, '禁煙済み')
      .replace(/quit smoking/gi, '禁煙済み')
      .replace(/Currently smoking/gi, '現在喫煙中')
      .replace(/currently smoking/gi, '現在喫煙中')
      .replace(/Former smoker/gi, '元喫煙者')
      .replace(/former smoker/gi, '元喫煙者')
      
      // Drinking status
      .replace(/Do not drink/gi, '飲酒しない')
      .replace(/do not drink/gi, '飲酒しない')
      .replace(/Don't drink/gi, '飲酒しない')
      .replace(/don't drink/gi, '飲酒しない')
      .replace(/Drink occasionally/gi, '時々飲酒')
      .replace(/drink occasionally/gi, '時々飲酒')
      .replace(/Drink frequently/gi, '頻繁に飲酒')
      .replace(/drink frequently/gi, '頻繁に飲酒')
      .replace(/Social drinker/gi, '社交的飲酒')
      .replace(/social drinker/gi, '社交的飲酒')
      
      // Common medical terms
      .replace(/pain/gi, '痛み')
      .replace(/Pain/gi, '痛み')
      .replace(/fever/gi, '発熱')
      .replace(/Fever/gi, '発熱')
      .replace(/cough/gi, '咳')
      .replace(/Cough/gi, '咳')
      .replace(/headache/gi, '頭痛')
      .replace(/Headache/gi, '頭痛')
      .replace(/nausea/gi, '吐き気')
      .replace(/Nausea/gi, '吐き気')
      .replace(/vomiting/gi, '嘔吐')
      .replace(/Vomiting/gi, '嘔吐')
      .replace(/diarrhea/gi, '下痢')
      .replace(/Diarrhea/gi, '下痢')
      .replace(/constipation/gi, '便秘')
      .replace(/Constipation/gi, '便秘')
      .replace(/fatigue/gi, '疲労')
      .replace(/Fatigue/gi, '疲労')
      .replace(/weakness/gi, '脱力感')
      .replace(/Weakness/gi, '脱力感')
      .replace(/dizziness/gi, 'めまい')
      .replace(/Dizziness/gi, 'めまい')
      
      // Time expressions
      .replace(/today/gi, '今日')
      .replace(/Today/gi, '今日')
      .replace(/yesterday/gi, '昨日')
      .replace(/Yesterday/gi, '昨日')
      .replace(/tomorrow/gi, '明日')
      .replace(/Tomorrow/gi, '明日')
      .replace(/now/gi, '今')
      .replace(/Now/gi, '今')
      .replace(/morning/gi, '朝')
      .replace(/Morning/gi, '朝')
      .replace(/afternoon/gi, '午後')
      .replace(/Afternoon/gi, '午後')
      .replace(/evening/gi, '夕方')
      .replace(/Evening/gi, '夕方')
      .replace(/night/gi, '夜')
      .replace(/Night/gi, '夜');
  }
  // 참고: 다른 언어에 대한 규칙이 필요하면 여기에 'else if (lang === 'es')' 등을 추가할 수 있습니다.

  return modifiedText;
};


const UserMessageView: React.FC<Props> = ({ message, channel, isFirstMessageOfGroup, userInfo, isLastMessage }) => {
  const { sdk } = useRootContext();
  const { language } = useLanguage();
  const [translatedMessage, setTranslatedMessage] = useState<string>('');
  const [isRead, setIsRead] = useState(false);
  const [isLoadingTranslation, setIsLoadingTranslation] = useState(false);

  const flatListRef = useRef<FlatList<BaseMessage>>(null);
  const isOutgoing = isMyMessage(message, sdk.currentUser?.userId);

  // Clean up TTS on language change
  useEffect(() => {
    return () => {
      // Stop Google TTS when language changes
      GoogleTTS.stop().catch(() => {});
    };
  }, [language]);

  // Stop TTS when component unmounts (leaving the page)
  useEffect(() => {
    return () => {
      // Clean up Google TTS when leaving the page
      GoogleTTS.stop().catch(() => {});
    };
  }, []);

  const updateReadStatus = useCallback(() => {
    if (!isOutgoing) return;
    const unreadCount = channel.getUnreadMemberCount(message);
    setIsRead(unreadCount === 0);
  }, [channel, message, isOutgoing]);


  const translateMessageWithRetry = useCallback(async (attempt = 1) => {
    setIsLoadingTranslation(true);
    const userMessage = message as UserMessage;
    const messageId = userMessage.messageId;
    const targetLanguages = ['es', 'ko', 'en', 'ja'];

    try {
      console.log(`Attempt ${attempt}: Translating message ${messageId} for language ${language}`);
      const translated = await channel.translateUserMessage(userMessage, targetLanguages);
      const translations = translated.translations as Record<string, string> | undefined;

      if (translations) {
        // 캐시에 원본 API 번역 결과 저장
        translationCache[messageId] = translations;
        // ⭐️ [수정] 현재 언어에 맞는 번역을 가져와서 커스텀 번역 함수를 적용
        // Sendbird API uses 'ja' for Japanese, but our app uses 'jp'
        const apiLanguage = language === 'jp' ? 'ja' : language;
        const currentApiTranslation = translations[apiLanguage] || userMessage.message || '';
        const finalText = applyCustomTranslations(currentApiTranslation, language);
        setTranslatedMessage(finalText);
        console.log(`Attempt ${attempt}: Translation successful for ${messageId}`);
      } else {
        // ⭐️ [수정] 번역 결과가 없으면 원본 메시지에 커스텀 번역 적용
        const finalText = applyCustomTranslations(userMessage.message || '', language);
        setTranslatedMessage(finalText);
        console.log(`Attempt ${attempt}: No translations returned for ${messageId}`);
      }
      setIsLoadingTranslation(false);

    } catch (error: any) {
      console.error(`Attempt ${attempt}: Translation error for ${messageId}:`, error);

      if (error.message?.includes('Too many requests') && attempt < MAX_RETRY_ATTEMPTS) {
        const retryAfterSeconds = error.retry_after ?? (RETRY_DELAY_MS / 1000);
        const delay = Math.max(RETRY_DELAY_MS, retryAfterSeconds * 1000 + 100);

        console.log(`Attempt ${attempt}: Rate limited. Retrying message ${messageId} in ${delay}ms...`);
        setTimeout(() => translateMessageWithRetry(attempt + 1), delay);
      } else {
         // ⭐️ [수정] 재시도 불가 시 원본 메시지에 커스텀 번역 적용
        console.log(`Attempt ${attempt}: Translation failed definitively for ${messageId}. Using original message.`);
        const finalText = applyCustomTranslations(userMessage.message || '', language);
        setTranslatedMessage(finalText);
        setIsLoadingTranslation(false);
      }
    }
  }, [message, channel, language]);


  useEffect(() => {
    const userMessage = message as UserMessage;
    const originalMessageText = userMessage?.message || '';

    if (userMessage && !isOutgoing && originalMessageText) {
      const messageId = userMessage.messageId;
      const cachedTranslations = translationCache[messageId];

      // ⭐️ [수정] 캐시를 사용할 때도 커스텀 번역 함수를 적용
      // Sendbird API uses 'ja' for Japanese, but our app uses 'jp'
      const apiLanguage = language === 'jp' ? 'ja' : language;
      if (cachedTranslations && cachedTranslations[apiLanguage]) {
        const finalText = applyCustomTranslations(cachedTranslations[apiLanguage], language);
        setTranslatedMessage(finalText);
        setIsLoadingTranslation(false);
      } else {
        translateMessageWithRetry();
      }
    } else {
      // ⭐️ [수정] 나가는 메시지에도 커스텀 번역 적용 (오타 교정 등)
      const finalText = applyCustomTranslations(originalMessageText, language);
      setTranslatedMessage(finalText);
      setIsLoadingTranslation(false);
    }

    if (isOutgoing) {
      updateReadStatus();
    }

    const handlerId = `UserMessageView_ReadStatus_${message.messageId}`;
    const channelHandler = new GroupChannelHandler({
      onUnreadMemberStatusUpdated: (updatedChannel) => {
        if (updatedChannel.url === channel.url && isOutgoing) {
          updateReadStatus();
        }
      },
    });
    sdk.groupChannel.addGroupChannelHandler(handlerId, channelHandler);

    return () => {
      sdk.groupChannel.removeGroupChannelHandler(handlerId);
    };
  }, [message, channel, isOutgoing, language, sdk, updateReadStatus, translateMessageWithRetry]);


  const messageTime = new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const handleTTS = async () => {
    if (translatedMessage && !isLoadingTranslation) {
      // Stop any currently playing TTS
      try {
        await GoogleTTS.stop();
      } catch (error) {
        // Ignore error if nothing was playing
      }

      // Use Google TTS for all languages
      try {
        console.log(`Using Google TTS for ${language}`);
        await GoogleTTS.speak(translatedMessage, language);
      } catch (error) {
        console.error('Google TTS failed:', error);
        Alert.alert(
          'TTS Error',
          'Failed to play text-to-speech. Please check your internet connection.'
        );
      }
    } else if (isLoadingTranslation) {
       Alert.alert('Translating...', 'Please wait until translation is complete.');
    } else {
      Alert.alert('No message to read');
    }
  };


  return (
    <View style={[styles.messageWrapper, !isFirstMessageOfGroup && styles.messageWithoutProfile]}>
      {!isOutgoing && isFirstMessageOfGroup && (
        <Image source={{ uri: (message as any).sender?.profileUrl }} style={styles.profileImage} />
      )}
      <View style={styles.messageContent}>
        {!isOutgoing && isFirstMessageOfGroup && (
          <Text style={styles.senderName}>{(message as any).sender?.nickname || 'Unknown'}</Text>
        )}
        <View style={[styles.messageRow, isOutgoing ? styles.outgoingMessageRow : styles.incomingMessageRow]}>
          {isOutgoing &&  (
            <View style={styles.statusContainer}>
              <SendingStatus channel={channel} message={message} />
              <Text style={styles.timeTextOutgoing}>{messageTime}</Text>
            </View>
          )}

          <View style={[styles.messageContainer, isOutgoing ? styles.outgoingMessage : styles.incomingMessage]}>
            {isLoadingTranslation && !isOutgoing ? (
                <Text style={[styles.messageText, styles.translatingText, { color: '#888' }]}>
                    Translating...
                </Text>
            ) : (
                 <Text style={[styles.messageText, { color: isOutgoing ? '#FFFFFF' : '#2F3637' }]}>
                    {translatedMessage || ''}
                 </Text>
            )}
          </View>
          {!isOutgoing && (
            <View style={styles.statusContainer}>
              <Text style={styles.timeTextIncoming}>{messageTime}</Text>
              <TouchableOpacity onPress={handleTTS} disabled={isLoadingTranslation}>
                <Image
                    source={require('../assets/TTS_Button.png')}
                    style={[styles.ttsButton, isLoadingTranslation && styles.ttsButtonDisabled]}
                 />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  translatingText: {
    fontStyle: 'italic',
  },
  ttsButtonDisabled: {
    opacity: 0.5,
  },
  messageWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginHorizontal: 1,
    marginVertical: 2,
    marginBottom: 10,
  },
  messageWithoutProfile: {
    marginLeft: 43,
    marginTop: -4,
  },
  profileImage: {
    width: 35,
    height: 35,
    borderRadius: 20,
    marginRight: 8,
    marginTop: 4,
  },
  messageContent: {
    flex: 1,
    flexDirection: 'column',
  },
  senderName: {
    fontSize: 15,
    lineHeight: 20,
    color: '#5E5E5E',
    fontFamily: 'Figtree-Bold',
    marginBottom: 4,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  outgoingMessageRow: {
    justifyContent: 'flex-end',
  },
  incomingMessageRow: {
    justifyContent: 'flex-start',
  },
  messageContainer: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    maxWidth: '70%',
    marginTop: -4,
    minHeight: 38,
    justifyContent: 'center',
  },
  outgoingMessage: {
    backgroundColor: '#01B6CD',
    alignSelf: 'flex-end',
  },
  incomingMessage: {
    backgroundColor: '#EFF2F3',
    alignSelf: 'flex-start',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 18,
    paddingVertical: 2,
    fontFamily: 'Figtree-Regular',
  },
  timeTextIncoming: {
    fontSize: 11,
    color: '#B9C3C4',
    marginLeft: 3,
    marginRight: 3,
    alignSelf: 'flex-end',
    fontFamily: 'Figtree-Regular',
  },
  timeTextOutgoing: {
    fontSize: 11,
    color: '#B9C3C4',
    marginRight: 3,
    marginLeft: 3,
    alignSelf: 'flex-end',
    fontFamily: 'Figtree-Regular',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 2,
    marginRight: 2,
  },
  ttsButton: {
    width: 30,
    height: 30,
    marginLeft: 5,
  },
});

export default UserMessageView;