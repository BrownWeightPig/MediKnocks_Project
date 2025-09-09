import { AdminMessage } from '@sendbird/chat/message';
import React, { useEffect, useState } from 'react';
import { GroupChannel } from '@sendbird/chat/groupChannel';
import { View, StyleSheet, Text, ActivityIndicator } from 'react-native';
import axios from 'axios';
import { useLanguage, Language } from '../contexts/LanguageContext';
import { useRootContext } from '../contexts/RootContext';
import { SENDBIRD_API_TOKEN } from '../../App';
import { normalizeFont } from '../screens/Main/Clinic/ChooseClinicScreen';

type Props = {
  channel: GroupChannel;
  message: AdminMessage;
};

// --- [수정] '사전 시험'을 '예진'으로 교체하는 헬퍼 함수 추가 ---
const applyCustomAdminTranslation = (text: string, lang: string): string => {
  if (!text) return '';

  let modifiedText = text;

  if (lang === 'ko') {
    modifiedText = modifiedText
      .replace(/전문가/gi, '의사')
      .replace(/시험 전/g, '예진')
      .replace(/자동 질문/g, '사전 질문')
      .replace(/자동 증상 확인/gi, '사전 질문 확인')
      .replace(/사전 시험/g, '예진');
  }

  if (lang === 'jp') {
    modifiedText = modifiedText
      // Medical professionals
      .replace(/expert/gi, '医師')
      .replace(/Expert/gi, '医師')
      .replace(/specialist/gi, '医師')
      .replace(/Specialist/gi, '医師')
      .replace(/doctor/gi, '医師')
      .replace(/Doctor/gi, '医師')
      .replace(/physician/gi, '医師')
      .replace(/Physician/gi, '医師')
      
      // Examination and consultation
      .replace(/Pre-examination/gi, '事前診察')
      .replace(/pre-examination/gi, '事前診察')
      .replace(/Pre examination/gi, '事前診察')
      .replace(/pre examination/gi, '事前診察')
      .replace(/Preexamination/gi, '事前診察')
      .replace(/preexamination/gi, '事前診察')
      .replace(/consultation/gi, '診察')
      .replace(/Consultation/gi, '診察')
      .replace(/examination/gi, '診察')
      .replace(/Examination/gi, '診察')
      
      // Automated messages
      .replace(/Automated questions/gi, '事前質問')
      .replace(/automated questions/gi, '事前質問')
      .replace(/Automated symptom check/gi, '事前質問確認')
      .replace(/automated symptom check/gi, '事前質問確認')
      .replace(/Auto questions/gi, '自動質問')
      .replace(/auto questions/gi, '自動質問')
      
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
      .replace(/finished/gi, '終了')
      .replace(/Finished/gi, '終了')
      
      // Chat actions
      .replace(/joined the chat/gi, 'がチャットに参加しました')
      .replace(/Joined the chat/gi, 'がチャットに参加しました')
      .replace(/has joined/gi, 'が参加しました')
      .replace(/Has joined/gi, 'が参加しました')
      .replace(/joined/gi, '参加')
      .replace(/Joined/gi, '参加')
      .replace(/left the chat/gi, 'がチャットを退出しました')
      .replace(/Left the chat/gi, 'がチャットを退出しました')
      .replace(/has left/gi, 'が退出しました')
      .replace(/Has left/gi, 'が退出しました')
      .replace(/left/gi, '退出')
      .replace(/Left/gi, '退出')
      
      // Payment
      .replace(/Payment request/gi, '支払いリクエスト')
      .replace(/payment request/gi, '支払いリクエスト')
      .replace(/Payment requested/gi, '支払いがリクエストされました')
      .replace(/payment requested/gi, '支払いがリクエストされました')
      .replace(/Payment/gi, '支払い')
      .replace(/payment/gi, '支払い')
      
      // Welcome and greeting
      .replace(/Welcome/gi, 'ようこそ')
      .replace(/welcome/gi, 'ようこそ')
      .replace(/Hello/gi, 'こんにちは')
      .replace(/hello/gi, 'こんにちは')
      
      // Common actions
      .replace(/Please wait/gi, 'お待ちください')
      .replace(/please wait/gi, 'お待ちください')
      .replace(/waiting/gi, '待機中')
      .replace(/Waiting/gi, '待機中')
      .replace(/connecting/gi, '接続中')
      .replace(/Connecting/gi, '接続中')
      .replace(/connected/gi, '接続済み')
      .replace(/Connected/gi, '接続済み')
      .replace(/disconnected/gi, '切断')
      .replace(/Disconnected/gi, '切断')
      
      // Questions and answers
      .replace(/question/gi, '質問')
      .replace(/Question/gi, '質問')
      .replace(/answer/gi, '回答')
      .replace(/Answer/gi, '回答')
      .replace(/response/gi, '返答')
      .replace(/Response/gi, '返答')
      
      // Time
      .replace(/minutes/gi, '分')
      .replace(/minute/gi, '分')
      .replace(/seconds/gi, '秒')
      .replace(/second/gi, '秒')
      .replace(/hours/gi, '時間')
      .replace(/hour/gi, '時間')
      .replace(/days/gi, '日')
      .replace(/day/gi, '日')
      
      // Status
      .replace(/available/gi, '利用可能')
      .replace(/Available/gi, '利用可能')
      .replace(/unavailable/gi, '利用不可')
      .replace(/Unavailable/gi, '利用不可')
      .replace(/online/gi, 'オンライン')
      .replace(/Online/gi, 'オンライン')
      .replace(/offline/gi, 'オフライン')
      .replace(/Offline/gi, 'オフライン')
      
      // Common phrases
      .replace(/Please/gi, 'お願いします')
      .replace(/please/gi, 'お願いします')
      .replace(/Thank you/gi, 'ありがとうございます')
      .replace(/thank you/gi, 'ありがとうございます')
      .replace(/Sorry/gi, '申し訳ございません')
      .replace(/sorry/gi, '申し訳ございません');
  }

  return modifiedText;
};


const AdminMessageView = ({ channel, message }: Props) => {
  const { language } = useLanguage();
  const { sdk } = useRootContext(); // SDK 인스턴스 가져오기
  const [translatedMessage, setTranslatedMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 메시지 내용을 '.' 기준으로 나누고, 빈 줄은 제거
  const getMessageLines = (text: string) => {
    return text.split('.').filter(line => line.trim() !== '');
  }

  useEffect(() => {
    const translateMessage = async () => {
      // --- [수정] 원본 메시지도 커스텀 번역 함수를 통과하도록 수정 ---
      if (!message || !message.messageId || language === 'en') {
        const finalText = applyCustomAdminTranslation(message.message, language);
        setTranslatedMessage(finalText);
        return;
      }

      if (!sdk.appId) {
        console.error("Sendbird App ID is not available.");
        setError("번역 기능을 사용할 수 없습니다. (App ID 오류)");
        const finalText = applyCustomAdminTranslation(message.message, language);
        setTranslatedMessage(finalText);
        return;
      }

      setIsLoading(true);
      setError(null);
      setTranslatedMessage(null);

      // Sendbird API uses 'ja' for Japanese, but our app uses 'jp'
      const apiLanguage = language === 'jp' ? 'ja' : language;
      const targetLanguages: Language[] = [apiLanguage as Language];

      try {
        const apiUrl = `https://api-${sdk.appId}.sendbird.com/v3/group_channels/${channel.url}/messages/${message.messageId}/translation`;
        console.log(`[AdminMessageView] Translating message ${message.messageId} to ${language}. URL: ${apiUrl}`);
        const response = await axios.post(
          apiUrl,
          {
            target_langs: targetLanguages,
          },
          {
            headers: {
              'Api-Token': SENDBIRD_API_TOKEN,
              'Content-Type': 'application/json',
            },
          }
        );
        console.log("[AdminMessageView] Translation API Response:", response.data);

        if (response.data && response.data.translations && response.data.translations[apiLanguage]) {
          // --- [수정] API 번역 결과에 커스텀 번역 함수 적용 ---
          const apiTranslation = response.data.translations[apiLanguage];
          const finalText = applyCustomAdminTranslation(apiTranslation, language);
          setTranslatedMessage(finalText);
        } else {
          // --- [수정] 번역 결과가 없을 때도 원본 메시지에 커스텀 번역 적용 ---
          console.warn("[AdminMessageView] Translation not found. Using original message.");
          const finalText = applyCustomAdminTranslation(message.message, language);
          setTranslatedMessage(finalText);
        }
      } catch (err: any) {
        console.error('[AdminMessageView] Error translating message:', err.response?.data || err.message);
        setError('메시지를 번역하는 중 오류가 발생했습니다.');
        // --- [수정] 에러 발생 시에도 원본 메시지에 커스텀 번역 적용 ---
        const finalText = applyCustomAdminTranslation(message.message, language);
        setTranslatedMessage(finalText);
      } finally {
        setIsLoading(false);
      }
    };

    translateMessage();
  }, [message, language, channel.url, sdk.appId]);

  if (isLoading) {
    return (
      <View style={styles.messageContainer}>
        <ActivityIndicator size="small" color="#01B6CD" />
      </View>
    );
  }

  if (error && !translatedMessage) {
    return (
      <View style={styles.messageContainer}>
        <Text style={[styles.messageText, styles.errorText]}>{error}</Text>
        {getMessageLines(message.message).map((line, index, arr) => (
          <Text key={`original-${index}`} style={styles.messageText}>
            {line.trim()}{index < arr.length - 1 ? '.' : ''}
          </Text>
        ))}
      </View>
    );
  }

  const messageToDisplay = translatedMessage || message.message;
  const messageLines = getMessageLines(messageToDisplay);

  return (
    <View style={styles.messageContainer}>
      {messageLines.map((line, index, arr) => (
        <Text key={index} style={styles.messageText}>
          {line.trim()}{index < arr.length - 1 ? '.' : ''}
        </Text>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  messageContainer: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: 'center',
  },
  messageText: {
    textAlign: 'center',
    color: '#01B6CD',
    fontSize: normalizeFont(18),
    fontFamily: 'Figtree-SemiBold',
    lineHeight: normalizeFont(24),
  },
  errorText: {
    color: 'red',
    fontSize: normalizeFont(14),
    marginBottom: 5,
  }
});

export default AdminMessageView;
