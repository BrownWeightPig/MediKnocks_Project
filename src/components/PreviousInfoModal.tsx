import React, { useEffect, useRef, useState, useContext } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  ScrollView,
  ActivityIndicator,
  Platform,
  TouchableWithoutFeedback,
  TextInput,
  Alert,
} from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import axios from 'axios';
import { useUserContext } from '../contexts/UserContext';
import { useLanguage } from '../contexts/LanguageContext'; // LanguageContext import
import { APP_IP, APP_PORT } from '../../App';

export interface EmrData {
  user_weight?: string;
  user_height_feet?: string;
  user_height_inch?: string;
  user_bmi?: string;
  social_history_smoke?: string;
  social_history_alcohol?: string;
  pregnancy?: string;
  chief_complaints?: string;
  specific_cosc?: string;
  past_history?: string;
  family_history?: string;
  medication?: string;
  allergies?: string;
  reason_visit?: string;
  createdAt?: string;
  _id?: string;
}

// 번역 객체 정의
const translations = {
  en: {
    title: "Your Previous Information",
    weight: "Weight",
    height: "Height",
    smoke: "Smoke",
    alcohol: "Alcohol",
    pregnant: "Pregnant",
    pastHistory: "Past History",
    familyHistory: "Family History",
    currentMedications: "Current Medications and Supplements",
    allergies: "Allergies",
    feet: "feet",
    inch: "inch",
    lbs: "lbs",
    save: "Save",
    noDataAvailable: "No previous information available to edit.",
    allFieldsEmpty: "All available fields are currently empty.",
    // Dropdown options
    neverSmoked: "Never smoked",
    quitSmoking: "Quit smoking",
    currentlySmoking: "Currently smoking",
    doNotDrink: "Do not drink",
    drinkOccasionally: "Drink occasionally",
    drinkFrequently: "Drink frequently",
    possible: "Possible",
    impossible: "Impossible",
    // Placeholders
    selectSmokeStatus: "Select smoke status",
    selectAlcoholStatus: "Select alcohol status",
    selectPregnancyStatus: "Select pregnancy status",
    describePastHistory: "Describe past medical history",
    describeFamilyHistory: "Describe family medical history",
    listMedications: "List medications",
    listAllergies: "List allergies",
    // Alert messages
    errorTitle: "Error",
    saveErrorTitle: "Save Error",
    saveFailedTitle: "Save Failed",
    dataFetchFailedTitle: "Data Fetch Failed",
    noUserInfo: "Cannot retrieve previous records as user information is not available.",
    cannotFetchPatientInfo: "Cannot retrieve patient information.",
    errorFetchingPatientInfo: "An error occurred while retrieving patient information.",
    noPatientRecordId: "Cannot save as patient record ID is not available. Please load data first.",
    noChannelInfo: "Cannot save as channel information (channelUrl) is not available.",
    noUserEmail: "Cannot save as user email information is not available.",
    invalidServerResponse: "Received invalid response from server.",
    errorSavingInfo: "An error occurred while saving information.",
  },
  es: {
    title: "Su Información Anterior",
    weight: "Peso",
    height: "Altura",
    smoke: "Fumar",
    alcohol: "Alcohol",
    pregnant: "Embarazada",
    pastHistory: "Historial Médico",
    familyHistory: "Historial Familiar",
    currentMedications: "Medicamentos y Suplementos Actuales",
    allergies: "Alergias",
    feet: "pies",
    inch: "pulgadas",
    lbs: "libras",
    save: "Guardar",
    noDataAvailable: "No hay información anterior disponible para editar.",
    allFieldsEmpty: "Todos los campos disponibles están actualmente vacíos.",
    // Dropdown options
    neverSmoked: "Nunca ha fumado",
    quitSmoking: "Dejó de fumar",
    currentlySmoking: "Actualmente fuma",
    doNotDrink: "No bebe",
    drinkOccasionally: "Bebe ocasionalmente",
    drinkFrequently: "Bebe frecuentemente",
    possible: "Posible",
    impossible: "Imposible",
    // Placeholders
    selectSmokeStatus: "Seleccionar estado de fumador",
    selectAlcoholStatus: "Seleccionar estado de alcohol",
    selectPregnancyStatus: "Seleccionar estado de embarazo",
    describePastHistory: "Describir historial médico pasado",
    describeFamilyHistory: "Describir historial médico familiar",
    listMedications: "Listar medicamentos",
    listAllergies: "Listar alergias",
    // Alert messages
    errorTitle: "Error",
    saveErrorTitle: "Error de Guardado",
    saveFailedTitle: "Guardado Fallido",
    dataFetchFailedTitle: "Error al Obtener Datos",
    noUserInfo: "No se pueden recuperar registros anteriores ya que la información del usuario no está disponible.",
    cannotFetchPatientInfo: "No se puede recuperar la información del paciente.",
    errorFetchingPatientInfo: "Ocurrió un error al recuperar la información del paciente.",
    noPatientRecordId: "No se puede guardar ya que el ID del registro del paciente no está disponible. Por favor, cargue los datos primero.",
    noChannelInfo: "No se puede guardar ya que la información del canal (channelUrl) no está disponible.",
    noUserEmail: "No se puede guardar ya que la información del correo electrónico del usuario no está disponible.",
    invalidServerResponse: "Se recibió una respuesta inválida del servidor.",
    errorSavingInfo: "Ocurrió un error al guardar la información.",
  },
  ko: {
    title: "이전 정보",
    weight: "체중",
    height: "신장",
    smoke: "흡연",
    alcohol: "음주",
    pregnant: "임신",
    pastHistory: "과거 병력",
    familyHistory: "가족력",
    currentMedications: "현재 복용 중인 약물 및 보조제",
    allergies: "알레르기",
    feet: "피트",
    inch: "인치",
    lbs: "파운드",
    save: "저장",
    noDataAvailable: "편집할 수 있는 이전 정보가 없습니다.",
    allFieldsEmpty: "사용 가능한 모든 필드가 현재 비어 있습니다.",
    // Dropdown options
    neverSmoked: "흡연 경험 없음",
    quitSmoking: "금연함",
    currentlySmoking: "현재 흡연 중",
    doNotDrink: "음주 안 함",
    drinkOccasionally: "가끔 음주",
    drinkFrequently: "자주 음주",
    possible: "가능성 있음",
    impossible: "가능성 없음",
    // Placeholders
    selectSmokeStatus: "흡연 상태 선택",
    selectAlcoholStatus: "음주 상태 선택",
    selectPregnancyStatus: "임신 상태 선택",
    describePastHistory: "과거 병력 설명",
    describeFamilyHistory: "가족 병력 설명",
    listMedications: "복용 중인 약물 목록",
    listAllergies: "알레르기 목록",
    // Alert messages
    errorTitle: "오류",
    saveErrorTitle: "저장 오류",
    saveFailedTitle: "저장 실패",
    dataFetchFailedTitle: "데이터 조회 실패",
    noUserInfo: "사용자 정보가 없어 이전 기록을 조회할 수 없습니다.",
    cannotFetchPatientInfo: "환자 정보를 가져올 수 없습니다.",
    errorFetchingPatientInfo: "환자 정보를 가져오는 중 오류가 발생했습니다.",
    noPatientRecordId: "환자 기록 ID가 없어 저장할 수 없습니다. 데이터를 먼저 로드해주세요.",
    noChannelInfo: "채널 정보(channelUrl)가 없어 저장할 수 없습니다.",
    noUserEmail: "사용자 이메일 정보가 없어 저장할 수 없습니다.",
    invalidServerResponse: "서버로부터 올바르지 않은 응답을 받았습니다.",
    errorSavingInfo: "정보 저장 중 오류가 발생했습니다.",
  },
  jp: {
    title: "以前の情報",
    weight: "体重",
    height: "身長",
    smoke: "喫煙",
    alcohol: "飲酒",
    pregnant: "妊娠",
    pastHistory: "既往歴",
    familyHistory: "家族歴",
    currentMedications: "現在服用中の薬とサプリメント",
    allergies: "アレルギー",
    feet: "フィート",
    inch: "インチ",
    lbs: "ポンド",
    save: "保存",
    noDataAvailable: "編集可能な以前の情報がありません。",
    allFieldsEmpty: "利用可能なすべてのフィールドが現在空です。",
    // Dropdown options
    neverSmoked: "喫煙経験なし",
    quitSmoking: "禁煙済み",
    currentlySmoking: "現在喫煙中",
    doNotDrink: "飲酒しない",
    drinkOccasionally: "時々飲酒",
    drinkFrequently: "頻繁に飲酒",
    possible: "可能性あり",
    impossible: "可能性なし",
    // Placeholders
    selectSmokeStatus: "喫煙状態を選択",
    selectAlcoholStatus: "飲酒状態を選択",
    selectPregnancyStatus: "妊娠状態を選択",
    describePastHistory: "既往歴を説明",
    describeFamilyHistory: "家族の病歴を説明",
    listMedications: "服用中の薬のリスト",
    listAllergies: "アレルギーのリスト",
    // Alert messages
    errorTitle: "エラー",
    saveErrorTitle: "保存エラー",
    saveFailedTitle: "保存失敗",
    dataFetchFailedTitle: "データ取得失敗",
    noUserInfo: "ユーザー情報がないため、以前の記録を取得できません。",
    cannotFetchPatientInfo: "患者情報を取得できません。",
    errorFetchingPatientInfo: "患者情報の取得中にエラーが発生しました。",
    noPatientRecordId: "患者記録IDがないため保存できません。まずデータを読み込んでください。",
    noChannelInfo: "チャンネル情報（channelUrl）がないため保存できません。",
    noUserEmail: "ユーザーのメール情報がないため保存できません。",
    invalidServerResponse: "サーバーから無効な応答を受信しました。",
    errorSavingInfo: "情報の保存中にエラーが発生しました。",
  },
};

// 서버에서 받아오는 다국어 값들을 표준 영어 값으로 매핑하는 함수
const mapServerValueToStandardValue = (serverValue: string, fieldType: 'smoke' | 'alcohol' | 'pregnancy'): string => {
  const mappings: { [key: string]: { [key: string]: string } } = {
    smoke: {
      // 영어
      'Never smoked': 'Never smoked',
      'Quit smoking': 'Quit smoking', 
      'Currently smoking': 'Currently smoking',
      // 스페인어
      'Nunca ha fumado': 'Never smoked',
      'Dejó de fumar': 'Quit smoking',
      'Actualmente fuma': 'Currently smoking',
      // 한국어
      '흡연 경험 없음': 'Never smoked',
      '금연함': 'Quit smoking',
      '현재 흡연 중': 'Currently smoking',
      // 일본어
      '喫煙経験なし': 'Never smoked',
      '禁煙済み': 'Quit smoking',
      '現在喫煙中': 'Currently smoking',
    },
    alcohol: {
      // 영어
      'Do not drink': 'Do not drink',
      'Drink occasionally': 'Drink occasionally',
      'Drink frequently': 'Drink frequently',
      // 스페인어
      'No bebe': 'Do not drink',
      'Bebe ocasionalmente': 'Drink occasionally',
      'Bebe frecuentemente': 'Drink frequently',
      // 한국어
      '음주 안 함': 'Do not drink',
      '가끔 음주': 'Drink occasionally',
      '자주 음주': 'Drink frequently',
      // 일본어
      '飲酒しない': 'Do not drink',
      '時々飲酒': 'Drink occasionally',
      '頻繁に飲酒': 'Drink frequently',
    },
    pregnancy: {
      // 영어
      'Possible': 'Possible',
      'Impossible': 'Impossible',
      // 스페인어
      'Posible': 'Possible',
      'Imposible': 'Impossible',
      // 한국어
      '가능성 있음': 'Possible',
      '가능성 없음': 'Impossible',
      // 일본어
      '可能性あり': 'Possible',
      '可能性なし': 'Impossible',
    }
  };

  const fieldMapping = mappings[fieldType];
  return fieldMapping?.[serverValue] || serverValue;
};

const normalize = (size: number): number => {
    const { width: SCREEN_WIDTH } = Dimensions.get('window');
    const BASE_WIDTH = 390;
    return Math.round((size * SCREEN_WIDTH) / BASE_WIDTH);
};
const normalizeFont = (size: number): number => {
    const { width: SCREEN_WIDTH } = Dimensions.get('window');
    const BASE_WIDTH = 390;
    const scale = SCREEN_WIDTH / BASE_WIDTH;
    const newSize = size * scale;
    return Math.round(newSize);
};
const normalizeHeight = (size: number): number => {
    const { height: SCREEN_HEIGHT } = Dimensions.get('window');
    const BASE_HEIGHT = 844;
    return Math.round((size * SCREEN_HEIGHT) / BASE_HEIGHT);
};

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface OptionType { label: string; value: string; }

interface FieldConfig {
  type: string;
  label?: string;
  fieldName?: keyof EmrData;
  unit?: string;
  placeholder?: string;
  femaleOnly?: boolean;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  appIp: string;
  channelUrl: string;
  isSaving?: boolean;
  onSaveAttemptFinished?: (success: boolean) => void;
}

const PreviousInfoModal: React.FC<Props> = ({
  visible,
  onClose,
  appIp,
  channelUrl,
  isSaving: isSavingExternal,
  onSaveAttemptFinished,
}) => {
  const { userInfo } = useUserContext();
  const { language } = useLanguage(); // LanguageContext 사용
  const userEmail = userInfo.email;
  const isUserFemale = userInfo.gender?.toLowerCase() === 'female';

  // 현재 언어에 따른 번역 가져오기
  const t = translations[language];

  // 드롭다운 옵션들을 번역에 따라 동적으로 생성
  const SMOKE_OPTIONS: OptionType[] = [
    { label: t.neverSmoked, value: "Never smoked" },
    { label: t.quitSmoking, value: "Quit smoking" },
    { label: t.currentlySmoking, value: "Currently smoking" },
  ];
  const ALCOHOL_OPTIONS: OptionType[] = [
    { label: t.doNotDrink, value: "Do not drink" },
    { label: t.drinkOccasionally, value: "Drink occasionally" },
    { label: t.drinkFrequently, value: "Drink frequently" },
  ];
  const PREGNANCY_OPTIONS: OptionType[] = [
    { label: t.possible, value: "Possible" },
    { label: t.impossible, value: "Impossible" },
  ];

  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const [isActualModalVisible, setIsActualModalVisible] = useState(visible);
  const [editableData, setEditableData] = useState<EmrData>({});
  const [isFetchingData, setIsFetchingData] = useState(false);
  const [internalMedicalHistoryId, setInternalMedicalHistoryId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldsToRender, setFieldsToRender] = useState<FieldConfig[]>([]);

  // 기본 필드 구조 정의 (번역된 라벨 사용)
  const baseFieldsToRender: FieldConfig[] = [
    { type: 'unit', label: t.weight, fieldName: "user_weight", unit: t.lbs, placeholder: "" },
    { type: 'height', label: t.height },
    { type: 'dropdown', label: t.smoke, fieldName: "social_history_smoke", placeholder: t.selectSmokeStatus },
    { type: 'dropdown', label: t.alcohol, fieldName: "social_history_alcohol", placeholder: t.selectAlcoholStatus },
    { type: 'dropdown', label: t.pregnant, fieldName: "pregnancy", placeholder: t.selectPregnancyStatus, femaleOnly: true },
    { type: 'text', label: t.pastHistory, fieldName: "past_history", placeholder: t.describePastHistory },
    { type: 'text', label: t.familyHistory, fieldName: "family_history", placeholder: t.describeFamilyHistory },
    { type: 'text', label: t.currentMedications, fieldName: "medication", placeholder: t.listMedications },
    { type: 'text', label: t.allergies, fieldName: "allergies", placeholder: t.listAllergies },
  ];

  useEffect(() => {
    if (visible) {
      setIsActualModalVisible(true);
      Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }).start();
    } else {
      Animated.timing(slideAnim, { toValue: SCREEN_HEIGHT, duration: 250, useNativeDriver: true })
        .start(() => {
          setIsActualModalVisible(false);
          setEditableData({});
          setInternalMedicalHistoryId(null);
          setFieldsToRender([]);
        });
    }
  }, [visible, slideAnim]);

  useEffect(() => {
    if (!visible) {
      setEditableData({});
      setInternalMedicalHistoryId(null);
      return;
    }

    const fetchUserDataAndEmr = async () => {
      if (!userEmail) {
        Alert.alert(t.errorTitle, t.noUserInfo);
        return;
      }

      setIsFetchingData(true);
      setEditableData({});
      setInternalMedicalHistoryId(null);
      setFieldsToRender([]);

      try {
        const response = await axios.post(`http://${APP_IP}:${APP_PORT}/UserProfile/getUserPreStatus`, {
          userEmail: userEmail,
        });

        if (response.data.success) {
          const { medical_history_id: apiResponseMedicalHistoryId, userMedical } = response.data;
          const currentId = apiResponseMedicalHistoryId || userMedical?.medical_history_id || null;
          
          if (currentId) {
            setInternalMedicalHistoryId(currentId);
          }

          let emrDetailsToSet: EmrData = { _id: currentId || undefined };

          if (userMedical?.emrInfo?.[0]) {
            const emrInfoFirst = userMedical.emrInfo[0];
            const initialEmptyData: EmrData = {
              user_weight: '', user_height_feet: '', user_height_inch: '', user_bmi: '',
              social_history_smoke: '', social_history_alcohol: '', pregnancy: '',
              chief_complaints: '', specific_cosc: '', past_history: '', family_history: '',
              medication: '', allergies: '', reason_visit: '',
              _id: currentId || undefined,
              createdAt: emrInfoFirst.createdAt || userMedical.createdAt || '',
            };
            emrDetailsToSet = { ...initialEmptyData };
            for (const key_str in emrInfoFirst) {
              const key = key_str as keyof EmrData;
              if (Object.prototype.hasOwnProperty.call(emrInfoFirst, key) && key !== '_id') {
                const value = emrInfoFirst[key];
                if (value !== null && value !== undefined) {
                  (emrDetailsToSet as any)[key] = String(value);
                }
              }
            }
          }

          if (isUserFemale) {
              // 서버에서 받은 값을 표준 영어 값으로 변환
              const mappedPregnancyValue = mapServerValueToStandardValue(emrDetailsToSet.pregnancy || '', 'pregnancy');
              if (!PREGNANCY_OPTIONS.some(option => option.value === mappedPregnancyValue)) {
                  emrDetailsToSet.pregnancy = '';
              } else {
                  emrDetailsToSet.pregnancy = mappedPregnancyValue;
              }
          } else {
              emrDetailsToSet.pregnancy = undefined;
          }
          
          // 서버에서 받은 값을 표준 영어 값으로 변환
          const mappedSmokeValue = mapServerValueToStandardValue(emrDetailsToSet.social_history_smoke || '', 'smoke');
          if (!SMOKE_OPTIONS.some(option => option.value === mappedSmokeValue)) {
            emrDetailsToSet.social_history_smoke = '';
          } else {
            emrDetailsToSet.social_history_smoke = mappedSmokeValue;
          }
          
          const mappedAlcoholValue = mapServerValueToStandardValue(emrDetailsToSet.social_history_alcohol || '', 'alcohol');
          if (!ALCOHOL_OPTIONS.some(option => option.value === mappedAlcoholValue)) {
            emrDetailsToSet.social_history_alcohol = '';
          } else {
            emrDetailsToSet.social_history_alcohol = mappedAlcoholValue;
          }
          
          setEditableData(emrDetailsToSet);

          const initialFields = baseFieldsToRender.filter(fieldConfig => {
            if (fieldConfig.femaleOnly && !isUserFemale) return false;
            if (fieldConfig.type === 'height') {
              return !!(emrDetailsToSet.user_height_feet || emrDetailsToSet.user_height_inch);
            }
            if (fieldConfig.fieldName) {
              const value = emrDetailsToSet[fieldConfig.fieldName as keyof EmrData];
              return value !== null && value !== undefined && value !== '';
            }
            return true;
          });
          setFieldsToRender(initialFields);

        } else {
          Alert.alert(t.dataFetchFailedTitle, response.data.message || t.cannotFetchPatientInfo);
        }
      } catch (error) {
        console.error('[PreviousInfoModal] /getUserPreStatus API 호출 중 오류 발생:', error);
        Alert.alert(t.errorTitle, t.errorFetchingPatientInfo);
      } finally {
        setIsFetchingData(false);
      }
    };

    fetchUserDataAndEmr();
  }, [visible, userEmail, appIp, isUserFemale, language]); // language를 dependency에 추가

  const handleInputChange = (field: keyof EmrData, value: string) => {
    setEditableData(prev => ({ ...prev, [field]: value }));
  };

  const handleSavePress = async () => {
    if (isSavingExternal || isSubmitting) {
      return;
    }
    const dataToSave: EmrData = { ...editableData };
    const medicalHistoryId = internalMedicalHistoryId || editableData._id;
    if (!medicalHistoryId) {
        Alert.alert(t.saveErrorTitle, t.noPatientRecordId);
        return;
    }
    if (!channelUrl) {
        Alert.alert(t.saveErrorTitle, t.noChannelInfo);
        return;
    }
    if (!userEmail) {
        Alert.alert(t.saveErrorTitle, t.noUserEmail);
        return;
    }
    dataToSave.chief_complaints = dataToSave.chief_complaints?.trim() || "";
    const payload = {
        userEmail: userEmail,
        channelUrl: channelUrl,
        medical_history_id: medicalHistoryId,
        weight: dataToSave.user_weight || "",
        height_feet: dataToSave.user_height_feet || "",
        height_inch: dataToSave.user_height_inch || "",
        socialHistorySmoke: dataToSave.social_history_smoke || "",
        socialHistoryAlcohol: dataToSave.social_history_alcohol || "",
        pregnancyPossibility: dataToSave.pregnancy || "",
        chiefComplaints: dataToSave.chief_complaints || "",
        specificConcerns: dataToSave.specific_cosc || "",
        pastHistory: dataToSave.past_history || "",
        familyHistory: dataToSave.family_history || "",
        currentMedications: dataToSave.medication || "",
        allergies: dataToSave.allergies || "",
        lang: language // Add current language setting
    };
    if (!isUserFemale) {
        payload.pregnancyPossibility = "";
    }
    setIsSubmitting(true);

    // Log the request for debugging
    console.log('=== PreviousInfoModal 저장 요청 ===');
    console.log('URL:', `http://${APP_IP}:${APP_PORT}/pre_MedicationDepCall/user_pastinfo_save`);
    console.log('Language:', language);
    console.log('Payload lang:', payload.lang);
    console.log('================================');

    try {
        const response = await axios.post(`http://${APP_IP}:${APP_PORT}/pre_MedicationDepCall/user_pastinfo_save`, payload);
        if (response.status === 200 || response.status === 201 && response.data.message) {
            if (onSaveAttemptFinished) onSaveAttemptFinished(true);
            onClose();
        } else {
            const errorMessage = response.data?.error || response.data?.message || t.invalidServerResponse;
            Alert.alert(t.saveFailedTitle, errorMessage);
            if (onSaveAttemptFinished) onSaveAttemptFinished(false);
        }
    } catch (error: any) {
        const errorMessage = error.response?.data?.error || error.response?.data?.message || t.errorSavingInfo;
        Alert.alert(t.saveErrorTitle, errorMessage);
        if (onSaveAttemptFinished) onSaveAttemptFinished(false);
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const renderEditableField = (
    label: string,
    fieldName: keyof EmrData,
    placeholder?: string,
    keyboardType: 'default' | 'numeric' | 'email-address' = 'default'
  ) => {
    const currentValue = editableData[fieldName] || '';
    const isDropdownField = ['social_history_smoke', 'social_history_alcohol', 'pregnancy'].includes(fieldName);
    let dropdownData: OptionType[] = [];
    if (isDropdownField) {
      if (fieldName === 'social_history_smoke') dropdownData = SMOKE_OPTIONS;
      else if (fieldName === 'social_history_alcohol') dropdownData = ALCOHOL_OPTIONS;
      else if (fieldName === 'pregnancy') dropdownData = PREGNANCY_OPTIONS;
    }
    const placeholderTextForDropdown = placeholder || `Select ${label.toLowerCase()}`;
    const isDisabled = isSavingExternal || isFetchingData || isSubmitting;
    return (
      <View style={styles.fieldContainer} key={fieldName}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {isDropdownField ? (
          <Dropdown
            style={styles.dropdownStyle}
            placeholderStyle={styles.dropdownPlaceholderStyle}
            selectedTextStyle={styles.dropdownSelectedTextStyle}
            data={dropdownData}
            labelField="label"
            valueField="value"
            placeholder={!currentValue ? placeholderTextForDropdown : ''}
            value={currentValue}
            onChange={item => { handleInputChange(fieldName, item.value || ''); }}
            disable={isDisabled}
          />
        ) : (
          <TextInput
            style={styles.textInputStyle}
            value={currentValue}
            onChangeText={(text) => handleInputChange(fieldName, text)}
            placeholder={placeholder || `Enter ${label.toLowerCase()}`}
            placeholderTextColor="#A9A9A9"
            keyboardType={keyboardType}
            editable={!isDisabled}
            multiline={['chief_complaints', 'specific_cosc', 'past_history', 'family_history', 'medication', 'allergies', 'reason_visit'].includes(fieldName)}
            numberOfLines={['chief_complaints', 'specific_cosc', 'past_history', 'family_history', 'medication', 'allergies', 'reason_visit'].includes(fieldName) ? 3 : 1}
            textAlignVertical={['chief_complaints', 'specific_cosc', 'past_history', 'family_history', 'medication', 'allergies', 'reason_visit'].includes(fieldName) ? 'top' : 'center'}
          />
        )}
      </View>
    );
  };

  const renderUnitSpecificField = (
    label: string,
    fieldName: keyof EmrData,
    unit: string,
    placeholder?: string,
    keyboardType: 'default' | 'numeric' = 'numeric'
  ) => {
    const value = editableData[fieldName] || '';
    const isDisabled = isSavingExternal || isFetchingData || isSubmitting;
    return (
      <View style={styles.fieldContainer} key={fieldName}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <View style={styles.rowFieldValueWrapper}>
          <TextInput
            style={[styles.textInputStyle, styles.unitInputStyle]}
            value={value}
            onChangeText={(text) => handleInputChange(fieldName, text)}
            placeholder={placeholder || ""}
            placeholderTextColor="#A9A9A9"
            keyboardType={keyboardType}
            editable={!isDisabled}
          />
          <Text style={styles.unitText}>{unit}</Text>
        </View>
      </View>
    );
  };

  const renderHeightField = () => {
    const feet = editableData?.user_height_feet || '';
    const inches = editableData?.user_height_inch || '';
    const isDisabled = isSavingExternal || isFetchingData || isSubmitting;
    return (
      <View style={styles.fieldContainer} key="height-field">
        <Text style={styles.fieldLabel}>{t.height}</Text>
        <View style={styles.rowFieldValueWrapper}>
          <TextInput
            style={[styles.textInputStyle, styles.unitInputStyle]}
            value={feet}
            onChangeText={(text) => handleInputChange('user_height_feet', text)}
            placeholder=""
            placeholderTextColor="#A9A9A9"
            keyboardType="numeric"
            editable={!isDisabled}
          />
          <Text style={styles.unitText}>{t.feet}</Text>
          <TextInput
            style={[styles.textInputStyle, styles.unitInputStyle, { marginLeft: normalize(10) }]}
            value={inches}
            onChangeText={(text) => handleInputChange('user_height_inch', text)}
            placeholder=""
            placeholderTextColor="#A9A9A9"
            keyboardType="numeric"
            editable={!isDisabled}
          />
          <Text style={styles.unitText}>{t.inch}</Text>
        </View>
      </View>
    );
  };

  const overallDisabled = isSavingExternal || isFetchingData || isSubmitting;

  return (
    <Modal
      transparent={true}
      visible={isActualModalVisible}
      onRequestClose={() => !(overallDisabled) && onClose()}
      animationType="none"
    >
      <View style={styles.modalOverlay}>
        <TouchableWithoutFeedback onPress={() => !(overallDisabled) && onClose()}>
          <View style={styles.modalBackdrop} />
        </TouchableWithoutFeedback>
        <Animated.View
          style={[styles.modalContainer, { transform: [{ translateY: slideAnim }] }]}
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{t.title}</Text>
          </View>
          {isFetchingData ? (
            <ActivityIndicator size="large" color="#01B6CD" style={styles.loader} />
          ) : (internalMedicalHistoryId || editableData._id) ? (
            <ScrollView 
              showsVerticalScrollIndicator={false} 
              contentContainerStyle={styles.scrollContainer}
              scrollEnabled={true}
              nestedScrollEnabled={true}
            >
              {fieldsToRender.map((fieldConfig) => {
                const key = fieldConfig.fieldName || fieldConfig.label || `field-${Math.random()}`; 
                if (fieldConfig.type === 'unit' && fieldConfig.label && fieldConfig.fieldName && fieldConfig.unit) {
                  return <View key={key}>{renderUnitSpecificField(fieldConfig.label, fieldConfig.fieldName as keyof EmrData, fieldConfig.unit, fieldConfig.placeholder)}</View>;
                }
                if (fieldConfig.type === 'height') {
                  return <View key={key+"-height"}>{renderHeightField()}</View>;
                }
                if ((fieldConfig.type === 'dropdown' || fieldConfig.type === 'text') && fieldConfig.label && fieldConfig.fieldName) {
                  return <View key={key}>{renderEditableField(fieldConfig.label, fieldConfig.fieldName as keyof EmrData, fieldConfig.placeholder)}</View>;
                }
                return null;
              })}
              {fieldsToRender.length === 0 && (internalMedicalHistoryId || editableData._id) && !isFetchingData && (
                <View style={styles.noDataView}>
                   <Text style={styles.noDataText}>{t.allFieldsEmpty}</Text>
                </View>
              )}
            </ScrollView>
          ) : (
            <View style={styles.noDataView}>
              <Text style={styles.noDataText}>{t.noDataAvailable}</Text>
            </View>
          )}
          <TouchableOpacity
            style={[styles.saveButton, (overallDisabled) && styles.saveButtonDisabled]}
            onPress={handleSavePress}
            disabled={overallDisabled}
          >
            {isSubmitting ? (<ActivityIndicator color="#FFFFFF" />) : (<Text style={styles.saveButtonText}>{t.save}</Text>)}
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0, 0, 0, 0.6)', 
    justifyContent: 'flex-end', 
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContainer: {
    backgroundColor: 'white', 
    borderTopLeftRadius: normalize(20), 
    borderTopRightRadius: normalize(20),
    paddingHorizontal: normalize(20), 
    paddingTop: normalizeHeight(10),
    paddingBottom: Platform.OS === 'ios' ? normalizeHeight(30) : normalizeHeight(20),
    width: '100%', 
    maxHeight: SCREEN_HEIGHT * 0.7,
  },
  header: { 
    alignItems: 'center', 
  },
  headerTitle: {
    fontSize: normalizeFont(20), 
    lineHeight: 24,
    fontFamily: 'Figtree-SemiBold', 
    color: '#2F3637',
    paddingVertical: normalizeHeight(15), 
    marginBottom: normalizeHeight(10),
  },
  loader: { 
    marginVertical: normalizeHeight(50), 
  },
  scrollContainer: { 
    paddingBottom: normalizeHeight(10), 
    paddingHorizontal: normalize(5),
    flexGrow: 1,
  },
  fieldContainer: { 
    marginBottom: normalizeHeight(20), 
    paddingHorizontal: normalize(5)
  },
  fieldLabel: {
    fontSize: normalizeFont(16), 
    lineHeight: normalizeFont(20), 
    fontFamily: 'Figtree-Bold',
    color: '#4A4A4A', 
    marginBottom: normalizeHeight(8),
  },
  textInputStyle: {
    backgroundColor: 'white',
    borderRadius: normalize(8),
    paddingVertical: normalizeHeight(Platform.OS === 'ios' ? 10 : 6),
    paddingHorizontal: normalize(15),
    borderWidth: 1,
    borderColor: '#839699',
    fontSize: normalizeFont(15),
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
    color: '#333',
    minHeight: normalizeHeight(40),
  },
  unitInputStyle: {
    flex: 1,
    minWidth: normalize(75),
    maxWidth: normalize(100),
    textAlign: 'left',
  },
  rowFieldValueWrapper: { 
    flexDirection: 'row', 
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  unitText: {
    fontSize: normalizeFont(16), 
    lineHeight: 20,
    fontFamily: 'Figtree-Regular', 
    color: '#2F3637',
    marginLeft: normalize(8),
    marginRight: normalize(8),
  },
  noDataView: { 
    alignItems: 'center', 
    justifyContent: 'center', 
    paddingVertical: normalizeHeight(50),
    flex: 1,
  },
  noDataText: { 
    fontSize: normalizeFont(16), 
    lineHeight: 20,
    color: '#888', 
    fontFamily: 'Figtree-Regular',
  },
  saveButton: {
    backgroundColor: '#01B6CD', 
    borderRadius: normalize(12), 
    paddingVertical: normalizeHeight(16),
    alignItems: 'center', 
    marginTop: normalizeHeight(20), 
    marginBottom: normalizeHeight(10),
    marginHorizontal: normalize(5),
  },
  saveButtonDisabled: {
    backgroundColor: '#A9A9A9',
  },
  saveButtonText: { 
    color: 'white', 
    fontSize: normalizeFont(17), 
    lineHeight: 21,
    fontFamily: 'Figtree-Bold',
  },
  dropdownStyle: {
    backgroundColor: 'white',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(15),
    borderWidth: 1,
    borderColor: '#839699',
    height: normalizeHeight(40),
  },
  dropdownPlaceholderStyle: {
    fontSize: normalizeFont(15),
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
    color: '#A9A9A9',
  },
  dropdownSelectedTextStyle: {
    fontSize: normalizeFont(15),
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
    color: '#333',
  },
  dropdownInputSearchStyle: {
    height: normalizeHeight(40),
    fontSize: normalizeFont(15),
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(10),
  },
  dropdownIconStyle: {
    width: normalize(20),
    height: normalize(20),
  },
  dropdownListContainerStyle: {
    borderRadius: normalize(8),
    borderColor: '#839699',
    borderWidth: 1,
    marginTop: normalizeHeight(1),
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,
    elevation: 2,
  },
  dropdownItemContainerStyle: {},
  dropdownItemTextStyle: {
    fontSize: normalizeFont(15),
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
    color: '#333',
    paddingHorizontal: normalize(10),
  },
});

export default PreviousInfoModal;