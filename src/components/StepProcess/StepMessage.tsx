import React, { useRef, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { GroupChannel } from '@sendbird/chat/groupChannel';
import { useLanguage, Language } from '../../contexts/LanguageContext';

type TranslationKeys =
  | 'lbs' | 'feet' | 'inch' | 'currentlySmoking' | 'quitSmoking' | 'neverSmoked'
  | 'drinkFrequently' | 'drinkOccasionally' | 'doNotDrink' | 'possible' | 'impossible'
  | 'pleaseOpenChat' | 'iDontRememberExactly' | 'or' | 'yes' | 'no' | 'send'
  | 'symptomPlaceholder'
  | 'symptomExamplePlaceholder7'
  | 'symptomExamplePlaceholder8'
  | 'symptomExamplePlaceholder9'
  | 'symptomExamplePlaceholder10'
  | 'symptomExamplePlaceholder11'
  | 'Not sure' | 'noSkip' | 'confirm'
  | 'edit'; 

const translationsData: Record<Language, Record<TranslationKeys, string>> = {
  // ... 번역 데이터는 동일 ...
  en: {
    lbs: 'lbs', feet: 'feet', inch: 'inch',
    currentlySmoking: 'Currently smoking', quitSmoking: 'Quit smoking', neverSmoked: 'Never smoked',
    drinkFrequently: 'Drink frequently', drinkOccasionally: 'Drink occasionally', doNotDrink: 'Do not drink',
    possible: 'Possible', impossible: 'Impossible',
    pleaseOpenChat: 'Please open the chat\nand type your answer', iDontRememberExactly: 'I don’t remember exactly',
    or: 'or', yes: 'Yes', no: 'No', send: 'Send',
    symptomPlaceholder: 'e.g., “Stomach pain for 3 days”',
    symptomExamplePlaceholder7: 'e.g., “Maybe a cold or the flu”',
    symptomExamplePlaceholder8: 'e.g., “Diabetes, diagnosed 2 years ago“',
    symptomExamplePlaceholder9: 'e.g., “Father has heart disease“',
    symptomExamplePlaceholder10: 'e.g., “Ibuprofen occasionally for headaches“',
    symptomExamplePlaceholder11: 'e.g., “Allergic to penicillin“',
    'Not sure': 'Not sure', noSkip: 'No (Skip)',
    confirm: 'Confirm',
    edit: 'Edit',
  },
  es: {
    lbs: 'libras', feet: 'pies', inch: 'pulgadas',
    currentlySmoking: 'Actualmente fuma', quitSmoking: 'Dejó de fumar', neverSmoked: 'Nunca ha fumado',
    drinkFrequently: 'Bebe frecuentemente', drinkOccasionally: 'Bebe ocasionalmente', doNotDrink: 'No bebe',
    possible: 'Posible', impossible: 'Imposible',
    pleaseOpenChat: 'Por favor, abra el chat\ny escriba su respuesta', iDontRememberExactly: 'No recuerdo exactamente',
    or: 'o', yes: 'Sí', no: 'No', send: 'Enviar',
    symptomPlaceholder: 'p.ej., “Dolor de estómago por 3 días”',
    symptomExamplePlaceholder7: 'p.ej., “Quizás un resfriado o gripe”',
    symptomExamplePlaceholder8: 'p.ej., “Diabetes, diagnosticada hace 2 años”',
    symptomExamplePlaceholder9: 'p. ej., “Padre tiene una enfermedad cardíaca”',
    symptomExamplePlaceholder10: 'p.ej., “Ibuprofeno ocasionalmente para dolores de cabeza”',
    symptomExamplePlaceholder11: 'p.ej., “Alérgico a la penicilina”',
    'Not sure': 'No estoy seguro', noSkip: 'No (Saltar)',
    confirm: 'Confirmar',
    edit: 'Editar',
  },
  ko: {
    lbs: '파운드', feet: '피트', inch: '인치',
    currentlySmoking: '현재 흡연 중', quitSmoking: '금연함', neverSmoked: '흡연 경험 없음',
    drinkFrequently: '자주 음주', drinkOccasionally: '가끔 음주', doNotDrink: '음주 안 함',
    possible: '가능성 있음', impossible: '가능성 없음',
    pleaseOpenChat: '채팅창을 열고\n답변을 입력해주세요', iDontRememberExactly: '정확히 기억나지 않습니다',
    or: '또는', yes: '예', no: '아니요', send: '전송',
    symptomPlaceholder: '예) 3일 동안 복통이 있었음',
    symptomExamplePlaceholder7: '예) 감기나 독감인 것 같아요',
    symptomExamplePlaceholder8: '예) 2년 전 당뇨병 진단받음',
    symptomExamplePlaceholder9: '예) 아버지가 심장병을 앓고 계심',
    symptomExamplePlaceholder10: '예) 두통 때문에 가끔 이부프로펜 복용',
    symptomExamplePlaceholder11: '예) 페니실린에 알레르기 있음',
    'Not sure': '잘 모르겠어요', noSkip: '아니요 (건너뛰기)',
    confirm: '확인',
    edit: '수정',
  },
  jp: {
    lbs: 'ポンド', feet: 'フィート', inch: 'インチ',
    currentlySmoking: '現在喫煙中', quitSmoking: '禁煙済み', neverSmoked: '喫煙経験なし',
    drinkFrequently: '頻繁に飲酒', drinkOccasionally: '時々飲酒', doNotDrink: '飲酒しない',
    possible: '可能性あり', impossible: '可能性なし',
    pleaseOpenChat: 'チャットを開いて\n回答を入力してください', iDontRememberExactly: '正確には覚えていません',
    or: 'または', yes: 'はい', no: 'いいえ', send: '送信',
    symptomPlaceholder: '例）3日間腹痛が続いています',
    symptomExamplePlaceholder7: '例）風邪かインフルエンザだと思います',
    symptomExamplePlaceholder8: '例）2年前に糖尿病と診断されました',
    symptomExamplePlaceholder9: '例）父が心臓病を患っています',
    symptomExamplePlaceholder10: '例）頭痛のため時々イブプロフェンを服用',
    symptomExamplePlaceholder11: '例）ペニシリンアレルギーがあります',
    'Not sure': 'わからない', noSkip: 'いいえ（スキップ）',
    confirm: '確認',
    edit: '編集',
  },
};
const getTranslatedStringInternal = (language: Language, key: TranslationKeys): string => translationsData[language]?.[key] || translationsData['en']?.[key] || key.toString();

type Props = {
  channel: GroupChannel;
  step: number;
  onChoiceSelected?: (step: number, choice: string) => void;
  onRequestInputFocus?: (step: number) => void;
  onStep1ValueChange?: (field: 'feet' | 'inch' | 'lbs', value: string) => void;
  step1LbsValue?: string;
  step2FeetValue?: string;
  step2InchValue?: string;
  onStep6TextChange?: (text: string) => void;
  step6Text?: string;
  onEdit?: () => void;
};

const StepMessage: React.FC<Props> = ({
  step,
  onChoiceSelected,
  onRequestInputFocus,
  onStep1ValueChange,
  step1LbsValue,
  step2FeetValue,
  step2InchValue,
  onStep6TextChange,
  step6Text,
  onEdit,
}) => {
  const { language } = useLanguage();
  
  const feetInputRef = useRef<TextInput>(null);
  const inchInputRef = useRef<TextInput>(null);
  const lbsInputRef = useRef<TextInput>(null);
  const [isInchInvalid, setIsInchInvalid] = useState(false);

  const t = (key: TranslationKeys): string => getTranslatedStringInternal(language, key);
  const handleChoice = (value: string) => onChoiceSelected?.(step, value);

  // ⭐️ [수정] 6단계 입력을 위한 내부 상태(symptomText)와 useEffect를 모두 제거하여 코드를 단순화합니다.

  const handleInchChange = (text: string) => {
    onStep1ValueChange?.('inch', text);
    const inchValue = parseInt(text, 10);
    const isInvalid = !isNaN(inchValue) && inchValue >= 12;
    setIsInchInvalid(isInvalid);
  };
  
  // ⭐️ [수정] 6단계 입력을 위한 renderTextInput 함수를 부모의 상태와 직접 연결하도록 수정
  const renderTextInput = (placeholderKey: TranslationKeys, currentStep: number) => (
    <View style={styles.step5InputContainer}>
      <TextInput
        style={styles.step5TextInput}
        value={step6Text} // 내부 상태 대신 부모에게 받은 step6Text prop을 직접 사용
        onChangeText={onStep6TextChange} // 부모에게 받은 onStep6TextChange prop을 직접 사용
        placeholder={t(placeholderKey)}
        placeholderTextColor="#9CABAD"
        multiline={true}
        autoFocus={true}
        onFocus={() => onRequestInputFocus?.(currentStep)}
      />
    </View>
  );

  switch (step) {
    case 1:
      return (
        <View style={styles.stepContainer}>
          <View style={styles.inputWrapper}>
            <TextInput 
              ref={lbsInputRef} 
              style={styles.textInput}
              value={step1LbsValue} 
              onChangeText={(text) => onStep1ValueChange?.('lbs', text)} 
              keyboardType="numeric" 
              maxLength={3} 
              autoFocus={true} 
              returnKeyType="done" 
            />
            <Text style={styles.label}>{t('lbs')}</Text>
          </View>
        </View>
      );
    case 2:
      return (
        <View style={styles.stepContainer}>
          <View style={styles.inputWrapper}>
            <TextInput 
              ref={feetInputRef} 
              style={[styles.textInput, isInchInvalid && styles.invalidInput]} 
              value={step2FeetValue} 
              onChangeText={(text) => { onStep1ValueChange?.('feet', text); if (text.length === 1) { inchInputRef.current?.focus(); } }} 
              keyboardType="numeric" 
              maxLength={1} 
              autoFocus={true} 
              returnKeyType="next" 
              onSubmitEditing={() => inchInputRef.current?.focus()} 
            />
            <Text style={[styles.label, isInchInvalid && styles.invalidLabel]}>{t('feet')}</Text>
          </View>
          <View style={styles.inputWrapper}>
            <TextInput 
              ref={inchInputRef} 
              style={[styles.textInput, isInchInvalid && styles.invalidInput]}
              value={step2InchValue}
              onChangeText={handleInchChange}
              keyboardType="numeric" 
              maxLength={2} 
              returnKeyType="done" 
            />
            <Text style={[styles.label, isInchInvalid && styles.invalidLabel]}>{t('inch')}</Text>
          </View>
        </View>
      );
      
    // ⭐️ [수정된 부분 시작]
    case 3:
      return (
        <View style={styles.stepButtonsContainer}>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#01B6CD' }]} onPress={() => handleChoice(t('currentlySmoking'))}><Text style={[styles.choiceText, { color: '#01B6CD' }]}>{t('currentlySmoking')}</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#01B6CD' }]} onPress={() => handleChoice(t('quitSmoking'))}><Text style={[styles.choiceText, { color: '#01B6CD' }]}>{t('quitSmoking')}</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#FA5252' }]} onPress={() => handleChoice(t('neverSmoked'))}><Text style={[styles.choiceText, { color: '#FA5252' }]}>{t('neverSmoked')}</Text></TouchableOpacity>
        </View>
      );
    case 4:
      return (
        <View style={styles.stepButtonsContainer}>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#01B6CD' }]} onPress={() => handleChoice(t('drinkFrequently'))}><Text style={[styles.choiceText, { color: '#01B6CD' }]}>{t('drinkFrequently')}</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#01B6CD' }]} onPress={() => handleChoice(t('drinkOccasionally'))}><Text style={[styles.choiceText, { color: '#01B6CD' }]}>{t('drinkOccasionally')}</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#FA5252' }]} onPress={() => handleChoice(t('doNotDrink'))}><Text style={[styles.choiceText, { color: '#FA5252' }]}>{t('doNotDrink')}</Text></TouchableOpacity>
        </View>
      );
    case 5:
      return (
        <View style={styles.stepButtonsContainer}>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#01B6CD' }]} onPress={() => handleChoice(t('possible'))}><Text style={[styles.choiceText, { color: '#01B6CD' }]}>{t('possible')}</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#FA5252' }]} onPress={() => handleChoice(t('impossible'))}><Text style={[styles.choiceText, { color: '#FA5252' }]}>{t('impossible')}</Text></TouchableOpacity>
        </View>
      );
    // ... TextInput을 사용하는 case들은 변경사항 없음 ...
    case 6:
      return renderTextInput('symptomPlaceholder', 6);
    case 5.5:
      return renderTextInput('symptomExamplePlaceholder7', 6.5);
    case 6.5:
      return renderTextInput('symptomExamplePlaceholder8', 7.5);
    case 7.5:
      return renderTextInput('symptomExamplePlaceholder9', 8.5);
    case 8.5:
      return renderTextInput('symptomExamplePlaceholder10', 9.5);
    case 9.5:
      return renderTextInput('symptomExamplePlaceholder11', 10.5);
    case 6.1:
      return (
          <View style={styles.stepButtonsContainer}>
            <TouchableOpacity style={[styles.choiceButton, { borderColor: '#01B6CD' }]} onPress={() => handleChoice(t('yes'))}><Text style={[styles.choiceText, { color: '#01B6CD' }]}>{t('yes')}</Text></TouchableOpacity>
            <TouchableOpacity style={[styles.choiceButton, { borderColor: '#FA5252' }]} onPress={() => handleChoice(t('no'))}><Text style={[styles.choiceText, { color: '#FA5252' }]}>{t('noSkip')}</Text></TouchableOpacity>
          </View>
      );
    case 7:
    case 8:
    case 9:
    case 10:
      return (
        <View style={styles.stepButtonsContainer}>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#01B6CD' }]} onPress={() => handleChoice(t('yes'))}><Text style={[styles.choiceText, { color: '#01B6CD' }]}>{t('yes')}</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#FBBC04' }]} onPress={() => handleChoice(t('Not sure'))}><Text style={[styles.choiceText, { color: '#FBBC04' }]}>{t('Not sure')}</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#FA5252' }]} onPress={() => handleChoice(t('no'))}><Text style={[styles.choiceText, { color: '#FA5252' }]}>{t('no')}</Text></TouchableOpacity>
        </View>
      );

    case 11:
      return (
        <View style={styles.stepButtonsContainer}>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#01B6CD' }]} onPress={() => handleChoice(t('confirm'))}><Text style={[styles.choiceText, { color: '#01B6CD' }]}>{t('confirm')}</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.choiceButton, { borderColor: '#FA5252' }]} onPress={onEdit}><Text style={[styles.choiceText, { color: '#FA5252' }]}>{t('edit')}</Text></TouchableOpacity>
        </View>
      );
      
    default:
      return null;
  }
};

const styles = StyleSheet.create({
  stepContainer: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', marginBottom: 10, gap: 8, marginRight: 5 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center' },
  textInput: { width: 50, height: 40, backgroundColor: '#fff', borderWidth: 2, borderColor: '#01B6CD', borderRadius: 10, textAlign: 'center', color: '#01B6CD', fontSize: 16, lineHeight: 20, fontFamily: 'Figtree-Regular' },
  label: { marginLeft: 8, fontSize: 16, lineHeight: 20, color: '#01B6CD', fontFamily: 'Figtree-Regular' },
  stepButtonsContainer: { alignSelf: 'flex-end', alignItems: 'flex-end', marginBottom: 10, gap: 10, marginRight: 5 },
  choiceButton: { width: 'auto', height: 38, borderWidth: 2, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', paddingHorizontal: 12 },
  choiceText: { fontSize: 16, lineHeight: 20, fontFamily: 'Figtree-Regular' },
  step5InputContainer: { alignSelf: 'flex-end', width: '80%', marginRight: 10, marginBottom: 10, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#01B6CD', borderRadius: 20, paddingVertical: 10, paddingHorizontal: 10, minHeight: 80 },
  step5TextInput: { fontSize: 16, lineHeight: 20, color: '#000', fontFamily: 'Figtree-Regular', paddingTop: 0, paddingBottom: 0 },
  invalidInput: {
    borderColor: '#FA5252',
    color: '#FA5252',
  },
  invalidLabel: {
    color: '#FA5252',
  },
});

export default StepMessage;