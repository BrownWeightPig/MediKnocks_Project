// 프로필 설정 화면 - 사용자의 기본 정보(이름, 생년월일, 성별 등)를 입력받는 컴포넌트
import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  BackHandler,
  FlatList,
  Dimensions,
  PixelRatio,
  Modal,
  Animated,
  Easing,
} from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { WebView } from 'react-native-webview';
import { useAppNavigation, Routes } from '../../libs/navigation';
import { useLanguage } from '../../contexts/LanguageContext';
import { UserContext, UserInfo } from '../../contexts/UserContext';
import { signup } from '../../../Firebase';
import axios from 'axios';
import { APP_IP, APP_PORT } from '../../../App';
import { normalizeHeight } from '../Main/Clinic/ChooseClinicScreen';

// 화면 크기 및 반응형 스케일링 설정
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 390;

// 화면 크기에 따른 폰트 사이즈 조정 함수
function normalize(size: number) {
  return Math.round(PixelRatio.roundToNearestPixel(size * scale));
}

type Props = {
  navigation?: ReturnType<typeof useAppNavigation>;
  route?: {
    params: {
      isSocialLogin?: boolean;
      from?: string;
    };
  };
};

// 진행 상태 표시 바 컴포넌트 - 소셜 로그인 여부에 따라 단계 표시
const ProgressBar: React.FC<{ progress: number; isSocialLogin: boolean }> = ({ progress, isSocialLogin }) => {
  const totalSteps = isSocialLogin ? 1 : 2;  // 소셜 로그인: 1단계, 일반: 2단계
  const activeSteps = isSocialLogin ? 1 : 2;
  return (
    <View style={styles.progressBarWrapper}>
      {[...Array(totalSteps)].map((_, index) => (
        <Image
          key={index}
          source={
            index < activeSteps
              ? require('../../assets/ActiveBar.png')
              : require('../../assets/InactiveBar.png')
          }
          style={styles.progressImage}
        />
      ))}
    </View>
  );
};

// 프로필 설정 화면 메인 컴포넌트 - 이름, 생년월일, 성별, 전화번호 입력
const SetProfileScreen: React.FC<Props> = ({ route }) => {
  const { navigation } = useAppNavigation();
  const { language } = useLanguage();
  const userContext = useContext(UserContext);
  const isIOS = Platform.OS === 'ios';

  if (!userContext) {
    throw new Error("사용자 컨텍스트가 제공되지 않음");
  }

  const { userInfo, setUserInfo } = userContext;
  const isSocialLogin = userInfo.isSocialLogin;

  const [firstName, setFirstName] = useState<string>(userInfo.firstName || '');
  const [lastName, setLastName] = useState<string>(userInfo.lastName || '');
  const [birthDate, setBirthDate] = useState<string>('');
  const [gender, setGender] = useState<string>('');
  const [datePickerVisible, setDatePickerVisible] = useState<boolean>(false);
  const [scrollEnabled, setScrollEnabled] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [birthDateError, setBirthDateError] = useState<string | null>(null);
  const [phoneNumber, setPhoneNumber] = useState<string>('');

  const [firstNameError, setFirstNameError] = useState<boolean>(false);
  const [lastNameError, setLastNameError] = useState<boolean>(false);
  const [genderError, setGenderError] = useState<boolean>(false);
  const [phoneNumberError, setPhoneNumberError] = useState<boolean>(false);
  
  // 약관 동의 체크박스 상태
  const [privacyChecked, setPrivacyChecked] = useState<boolean>(false);
  const [termsChecked, setTermsChecked] = useState<boolean>(false);
  
  // 웹뷰 모달 상태
  const [privacyModalVisible, setPrivacyModalVisible] = useState<boolean>(false);
  const [termsModalVisible, setTermsModalVisible] = useState<boolean>(false);

  const [firstNameFocused, setFirstNameFocused] = useState<boolean>(false);
  const [lastNameFocused, setLastNameFocused] = useState<boolean>(false);
  const [birthDateFocused, setBirthDateFocused] = useState<boolean>(false);

  const [isGenderModalVisible, setIsGenderModalVisible] = useState<boolean>(false);
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  const texts: { [key: string]: { [key: string]: string } } = {
    en: {
      profile: 'Enter Profile ',
      enterProfile: 'Please enter your profile.',
      phonePlaceholder: '(000) 123-4567',
      firstNamePlaceholder: 'First Name',
      lastNamePlaceholder: 'Last Name',
      birthPlaceholder: 'Date of birth',
      genderPlaceholder: 'Gender',
      selectGenderPlaceholder: 'Select',
      continueButton: 'Next',
      selectYourGender: 'Select your Gender',
      male: 'Male',
      female: 'Female',
      genderError: 'Please select your gender.',
      birthDateError: 'Please enter your date of birth.',
      invalidDateError: 'Please enter a valid date.',
    },
    es: {
      profile: 'Ingresar al perfil',
      enterProfile: 'Por favor, ingresa tu perfil.',
      phonePlaceholder: '(000) 123-4567',
      firstNamePlaceholder: 'Nombre',
      lastNamePlaceholder: 'Apellido',
      birthPlaceholder: 'Fecha de nacimiento',
      genderPlaceholder: 'Género',
      selectGenderPlaceholder: 'Select',
      continueButton: 'Siguiente',
      selectYourGender: 'Selecciona tu género',
      male: 'Masculino',
      female: 'Femenino',
      genderError: 'Por favor, selecciona tu género.',
      birthDateError: 'Por favor, ingresa tu fecha de nacimiento.',
      invalidDateError: 'Por favor, ingresa una fecha válida.',
    },
    ko: {
      profile: '프로필 입력',
      enterProfile: '프로필을 입력해주세요.',
      phonePlaceholder: '(000) 123-4567',
      firstNamePlaceholder: '이름',
      lastNamePlaceholder: '성',
      birthPlaceholder: '생년월일',
      genderPlaceholder: '성별',
      selectGenderPlaceholder: '선택',
      continueButton: '다음',
      birthDateError: '생년월일을 입력해주세요.',
      invalidDateError: '올바른 날짜를 입력해주세요.',
      selectYourGender: '성별을 선택해주세요',
      male: '남성',
      female: '여성',
      genderError: '성별을 선택해주세요.',
    },
    jp: {
      profile: 'プロフィール入力',
      enterProfile: 'プロフィールを入力してください。',
      phonePlaceholder: '(000) 123-4567',
      firstNamePlaceholder: '名',
      lastNamePlaceholder: '姓',
      birthPlaceholder: '生年月日',
      genderPlaceholder: '性別',
      selectGenderPlaceholder: '選択',
      continueButton: '次へ',
      birthDateError: '生年月日を入力してください。',
      invalidDateError: '有効な日付を入力してください。',
      selectYourGender: '性別を選択してください',
      male: '男性',
      female: '女性',
      genderError: '性別を選択してください。',
    }
  };
  const currentTexts = texts[(language as keyof typeof texts) || 'en'];

  const getGenderLabel = (value: string) => {
    if (!value) return currentTexts.selectGenderPlaceholder;
    const labels = {
      en: { male: 'Male', female: 'Female' },
      es: { male: 'Masculino', female: 'Femenino' },
      ko: { male: 'Male', female: 'Female' },
      jp: { male: '男性', female: '女性' },
    };
    const currentLanguageLabels = labels[(language as keyof typeof labels) || 'en'];
    return currentLanguageLabels[(value as keyof typeof currentLanguageLabels) || ''] || value;
  };

// Format phone number to (XXX) XXX-XXXX format
const formatPhoneNumber = (value: string): string => {
    // Remove non-numeric characters
    const cleaned = value.replace(/\D/g, '');

    // Limit to 10 digits (US phone number)
    const limited = cleaned.slice(0, 10);

    // Split into parts
    const parts = {
      areaCode: limited.slice(0, 3),
      middle: limited.slice(3, 6),
      last: limited.slice(6, 10),
    };

    // Format based on length
    if (parts.last) {
      return `(${parts.areaCode}) ${parts.middle}-${parts.last}`;
    } else if (parts.middle) {
      return `(${parts.areaCode}) ${parts.middle}`;
    } else if (parts.areaCode) {
      if (limited.length > 0) {
        return `(${parts.areaCode}`;
      }
    }
    return limited;
  };

  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => false);
    return () => backHandler.remove();
  }, []);

  const handleOpenDatePicker = () => {
    setBirthDateFocused(true);
    setDatePickerVisible(true);
  };

  // Handle birth date selection from date picker
  const handleBirthDateChange = (date: Date) => {
    // Use local date methods to get the correct values
    const month = date.getMonth() + 1; // getMonth() starts from 0
    const day = date.getDate();
    const year = date.getFullYear();

    // Add leading zeros for single digits
    const formattedMonth = month.toString().padStart(2, '0');
    const formattedDay = day.toString().padStart(2, '0');

    // Format as MM/DD/YYYY
    const formattedDate = `${formattedMonth}/${formattedDay}/${year}`;

    console.log('Selected date:', date);
    console.log('Formatted date:', formattedDate);

    setBirthDate(formattedDate);
    setBirthDateError(null);
    setBirthDateFocused(true);
    setDatePickerVisible(false);
  };

  const handleCreateAccount = async (profileData: {
    firstName: string;
    lastName: string;
    birth: string;
    gender: string;
    phoneNumber: string;
  }) => {
    setIsLoading(true);
    try {
      if (!isSocialLogin) {
        await signup({
          name: `${profileData.firstName} ${profileData.lastName}`,
          email: userInfo.email,
          password: userInfo.password,
        });
      }
      await axios.post(`http://${APP_IP}:${APP_PORT}/userRegister_info1`, {
        email: userInfo.email,
        password: isSocialLogin ? '' : userInfo.password,
        firstname: profileData.firstName,
        lastname: profileData.lastName,
        birth: profileData.birth,
        gender: profileData.gender,
        user_phonenumber: profileData.phoneNumber,
      }, { headers: { 'Content-Type': 'application/json' } });

      if (isSocialLogin) navigation.navigate(Routes.Connect);
      else navigation.navigate(Routes.CompleteSignup);
    } catch (error: any) {
      console.error("Account creation error!", error);
      Alert.alert("Error", error.message || "Failed to create account.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleContinue = async () => {
    setIsLoading(true);
    const [month, day, year] = birthDate.split('/').map(Number);
    let isValid = true;

    if (!firstName.trim()) { setFirstNameError(true); isValid = false; } else { setFirstNameError(false); }
    if (!lastName.trim()) { setLastNameError(true); isValid = false; } else { setLastNameError(false); }
    if (!birthDate) { setBirthDateError(currentTexts.birthDateError || 'Please select a date.'); isValid = false; }
    else if (!year || year < 1900 || year > new Date().getFullYear() || !month || month < 1 || month > 12 || !day || day < 1 || day > 31) {
      setBirthDateError(currentTexts.invalidDateError || 'Please enter a valid date.'); isValid = false;
    } else { setBirthDateError(null); }
    if (!gender) { setGenderError(true); isValid = false; } else { setGenderError(false); }
    if (!phoneNumber || phoneNumber.replace(/\D/g, '').length !== 10) { setPhoneNumberError(true); isValid = false; } else { setPhoneNumberError(false); }
    
    // 약관 동의 체크
    if (!privacyChecked || !termsChecked) {
      Alert.alert(
        language === 'en' ? 'Terms Required' : language === 'ko' ? '약관 동의 필요' : language === 'es' ? 'Términos requeridos' : '利用規約への同意が必要',
        language === 'en' ? 'Please agree to all terms and conditions.' : language === 'ko' ? '모든 약관에 동의해주세요.' : language === 'es' ? 'Por favor, acepte todos los términos y condiciones.' : 'すべての利用規約に同意してください。'
      );
      isValid = false;
    }

    if (!isValid) {
      setIsLoading(false);
      return;
    }
    const profileData = { firstName: firstName.trim(), lastName: lastName.trim(), birth: birthDate, gender, phoneNumber };
    setUserInfo((prev: UserInfo) => ({ ...prev, ...profileData }));
    await handleCreateAccount(profileData);
  };

  const allFieldsFilled = firstName.trim() && lastName.trim() && birthDate && gender && phoneNumber.replace(/\D/g, '').length === 10 && privacyChecked && termsChecked;

  const toggleGenderModal = (visible: boolean) => {
    if (visible) {
      setIsGenderModalVisible(true);
      Animated.timing(slideAnim, { toValue: 0, duration: 300, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
    } else {
      Animated.timing(slideAnim, { toValue: SCREEN_HEIGHT, duration: 300, easing: Easing.in(Easing.ease), useNativeDriver: true }).start(() => setIsGenderModalVisible(false));
    }
  };

  const renderContent = ({ item }: { item: any }) => (
    <View style={styles.innerContainer}>
      <Text style={styles.title}>{currentTexts.profile}</Text>
      <Text style={styles.subtitle}>{currentTexts.enterProfile}</Text>

      <View style={[styles.inputContainer, phoneNumberError ? styles.inputContainerError : phoneNumber ? styles.focusedInputContainer : null].filter(Boolean)}>
        <Image source={phoneNumber ? require('../../assets/Active_CallIcon.png') : require('../../assets/CallIcon.png')} style={styles.inputIcon} />
        <TextInput style={[styles.input, phoneNumber ? styles.blackText : null]} value={phoneNumber} onChangeText={(text) => setPhoneNumber(formatPhoneNumber(text))} placeholder={currentTexts.phonePlaceholder} keyboardType="number-pad" placeholderTextColor="#aaaaaa" maxLength={14} />
        {phoneNumber.length > 0 && (<TouchableOpacity onPress={() => setPhoneNumber('')}><Image source={require('../../assets/clear_icon.png')} style={styles.clearIcon} /></TouchableOpacity>)}
      </View>

      <View style={[styles.inputContainer, firstNameError ? styles.inputContainerError : firstNameFocused || firstName ? styles.focusedInputContainer : null].filter(Boolean)}>
        <Image source={firstName || firstNameFocused ? require('../../assets/Active_login_name.png') : require('../../assets/login_name.png')} style={styles.inputIcon} />
        <TextInput style={[styles.input, firstName ? styles.blackText : null]} onChangeText={(text) => setFirstName(text.replace(/[^a-zA-Z\s]/g, ''))} value={firstName} placeholder={currentTexts.firstNamePlaceholder} autoCapitalize="words" placeholderTextColor="#aaaaaa" onFocus={() => setFirstNameFocused(true)} onBlur={() => setFirstNameFocused(false)} />
        {firstName.length > 0 && (<TouchableOpacity onPress={() => setFirstName('')}><Image source={require('../../assets/clear_icon.png')} style={styles.clearIcon} /></TouchableOpacity>)}
      </View>

      <View style={[styles.inputContainer, lastNameError ? styles.inputContainerError : lastNameFocused || lastName ? styles.focusedInputContainer : null].filter(Boolean)}>
        <Image source={lastName || lastNameFocused ? require('../../assets/Active_login_name.png') : require('../../assets/login_name.png')} style={styles.inputIcon} />
        <TextInput style={[styles.input, lastName ? styles.blackText : null]} onChangeText={(text) => setLastName(text.replace(/[^a-zA-Z\s]/g, ''))} value={lastName} placeholder={currentTexts.lastNamePlaceholder} autoCapitalize="words" placeholderTextColor="#aaaaaa" onFocus={() => setLastNameFocused(true)} onBlur={() => setLastNameFocused(false)} />
        {lastName.length > 0 && (<TouchableOpacity onPress={() => setLastName('')}><Image source={require('../../assets/clear_icon.png')} style={styles.clearIcon} /></TouchableOpacity>)}
      </View>

      <View style={styles.rowContainer}>
        <View style={[styles.inputFieldContainer, { flex: 0.7}]}>
          <Text style={styles.labelBirth}>{currentTexts.birthPlaceholder}</Text>
          <TouchableOpacity
            onPress={handleOpenDatePicker}
            style={[
              styles.birthInputContainer,
              birthDateError ? styles.inputContainerError : null,
              (birthDate || birthDateFocused) && !birthDateError ? styles.focusedInputContainer : null,
            ].filter(Boolean)}
          >
            <TextInput
              style={[
                styles.birthInputText,
                { color: birthDate ? 'black' : '#aaaaaa' }
              ]}
              value={birthDate}
              placeholder="MM/DD/YYYY"
              editable={false}
              pointerEvents="none"
              placeholderTextColor="#aaaaaa"
            />
            <Image source={require('../../assets/DropDownCheck.png')} style={styles.dropdownIconBirth} />
            <DateTimePickerModal
              isVisible={datePickerVisible}
              mode="date"
              onConfirm={handleBirthDateChange}
              onCancel={() => {
                setDatePickerVisible(false);
              }}
              display="spinner"
              minimumDate={new Date(1900, 0, 1)}
              maximumDate={new Date()}
              date={birthDate ? (() => {
                const parts = birthDate.split('/');
                if (parts.length === 3) {
                  // MM/DD/YYYY format - month is 0-indexed in Date constructor
                  return new Date(parseInt(parts[2]), parseInt(parts[0]) - 1, parseInt(parts[1]));
                }
                return new Date(2000, 0, 1); // Default to Jan 1, 2000 if no date
              })() : new Date(2000, 0, 1)}
            />
          </TouchableOpacity>
          {birthDateError && <Text style={styles.errorTextBelowField}>{birthDateError}</Text>}
        </View>

        <View style={[styles.inputFieldContainer, {flex: 0.5, marginLeft: 80,}]}>
          <Text style={styles.label}>{currentTexts.genderPlaceholder}</Text>
          <TouchableOpacity onPress={() => toggleGenderModal(true)}>
            <View style={[styles.genderInputView, genderError ? styles.genderInputErrorView : null, gender ? styles.focusedGenderInputView : null]}>
              <Text style={[styles.genderInputText, { color: gender ? 'black' : '#aaaaaa' }]}>
                {getGenderLabel(gender)}
              </Text>
               <Image source={require('../../assets/DropDownCheck.png')} style={styles.dropdownIcon} />
            </View>
          </TouchableOpacity>
          {genderError && <Text style={styles.errorTextBelowField}>{currentTexts.genderError}</Text>}
        </View>
      </View>

      {/* 약관 동의 체크박스 */}
      <View style={styles.termsContainer}>
        {/* Privacy Notice 체크박스 */}
        <View style={styles.checkboxRow}>
          <TouchableOpacity 
            style={[styles.checkbox, privacyChecked && styles.checkboxChecked]}
            onPress={() => setPrivacyChecked(!privacyChecked)}
          >
            {privacyChecked && (
              <Image 
                source={require('../../assets/check_icon.png')} 
                style={styles.checkIcon}
                tintColor="white"
              />
            )}
          </TouchableOpacity>
          <View style={styles.termsTextContainer}>
            <Text style={styles.termsText}>
              {language === 'en' ? 'I have read and agree to the ' : 
               language === 'ko' ? '다음을 읽고 동의합니다: ' :
               language === 'es' ? 'He leído y acepto el ' :
               '次を読んで同意します：'}
            </Text>
            <TouchableOpacity onPress={() => setPrivacyModalVisible(true)}>
              <Text style={styles.privacyLink}>
                {language === 'en' ? 'Privacy Notice' : 
                 language === 'ko' ? '개인정보 처리방침' :
                 language === 'es' ? 'Aviso de Privacidad' :
                 'プライバシー通知'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Terms of Service 체크박스 */}
        <View style={styles.checkboxRow}>
          <TouchableOpacity 
            style={[styles.checkbox, termsChecked && styles.checkboxChecked]}
            onPress={() => setTermsChecked(!termsChecked)}
          >
            {termsChecked && (
              <Image 
                source={require('../../assets/check_icon.png')} 
                style={styles.checkIcon}
                tintColor="white"
              />
            )}
          </TouchableOpacity>
          <View style={styles.termsTextContainer}>
            <Text style={styles.termsText}>
              {language === 'en' ? 'I have read and agree to the ' : 
               language === 'ko' ? '다음을 읽고 동의합니다: ' :
               language === 'es' ? 'He leído y acepto los ' :
               '次を読んで同意します：'}
            </Text>
            <TouchableOpacity onPress={() => setTermsModalVisible(true)}>
              <Text style={styles.privacyLink}>
                {language === 'en' ? 'Terms and Conditions' : 
                 language === 'ko' ? '이용약관' :
                 language === 'es' ? 'Términos y Condiciones' :
                 '利用規約'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <TouchableOpacity style={[styles.continueButton, { backgroundColor: allFieldsFilled ? '#01B6CD' : '#9CABAD' }]} onPress={handleContinue} disabled={!allFieldsFilled || isLoading}>
        {isLoading ? <ActivityIndicator color="white" /> : <Text style={styles.continueButtonText}>{currentTexts.continueButton}</Text>}
      </TouchableOpacity>
    </View>
  );

  return (
    <>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: 'white' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
        <View style={styles.progressBarWrapper}>
          <ProgressBar progress={0.5} isSocialLogin={isSocialLogin} />
        </View>
        <FlatList data={[{ key: 'content' }]} renderItem={renderContent} keyExtractor={(item) => item.key} contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled" scrollEnabled={scrollEnabled} showsVerticalScrollIndicator={false} />
      </KeyboardAvoidingView>

      <Modal transparent={true} visible={isGenderModalVisible} onRequestClose={() => toggleGenderModal(false)} animationType="none">
        <TouchableOpacity style={styles.genderModalOverlay} activeOpacity={1} onPressOut={() => toggleGenderModal(false)}>
          <Animated.View style={[styles.genderModalContainer, { transform: [{ translateY: slideAnim }] }]} onStartShouldSetResponder={() => true}>
            <Text style={styles.genderModalTitle}>{currentTexts.selectYourGender}</Text>
            <TouchableOpacity
              style={styles.genderModalOption}
              onPress={() => { setGender('male'); setGenderError(false); toggleGenderModal(false); }}>
              <Text style={[styles.genderModalOptionText]}>
                {currentTexts.male}
              </Text>
              {gender === 'male' && (<Image source={require('../../assets/DropDownCheck2.png')} style={styles.modalOptionCheckIcon} />)}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.genderModalOption}
              onPress={() => { setGender('female'); setGenderError(false); toggleGenderModal(false); }}>
              <Text style={[styles.genderModalOptionText, {marginBottom: normalizeHeight(20)}]}>
                {currentTexts.female}
              </Text>
              {gender === 'female' && (<Image source={require('../../assets/DropDownCheck2.png')} style={styles.modalOptionCheckIcon} />)}
            </TouchableOpacity>
            {Platform.OS === 'ios' && <View style={{ height: normalizeHeight(20) }} />}
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {isLoading && (<View style={styles.fullScreenLoadingOverlay}><ActivityIndicator size="large" color="#01B6CD" /></View>)}
      
      {/* Privacy Notice 웹뷰 모달 */}
      <Modal
        visible={privacyModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setPrivacyModalVisible(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setPrivacyModalVisible(false)}
        >
          <View 
            style={styles.webViewModalContainer}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.webViewModalHeader}>
              <Text style={styles.webViewModalTitle}>
                {language === 'en' ? 'Privacy Notice' : 
                 language === 'ko' ? '개인정보 처리방침' :
                 language === 'es' ? 'Aviso de Privacidad' :
                 'プライバシー通知'}
              </Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setPrivacyModalVisible(false)}
              >
                <Image
                  source={require('../../assets/clear_icon_big.png')}
                  style={styles.modalCloseIcon}
                />
              </TouchableOpacity>
            </View>
            <WebView
              source={{ uri: 'https://www.termsfeed.com/live/3c0c4e46-ec7a-468b-8866-48f47a094847' }}
              style={styles.webViewModal}
              scrollEnabled={true}
              nestedScrollEnabled={true}
            />
          </View>
        </TouchableOpacity>
      </Modal>
      
      {/* Terms and Conditions 웹뷰 모달 */}
      <Modal
        visible={termsModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setTermsModalVisible(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setTermsModalVisible(false)}
        >
          <View 
            style={styles.webViewModalContainer}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.webViewModalHeader}>
              <Text style={styles.webViewModalTitle}>
                {language === 'en' ? 'Terms and Conditions' : 
                 language === 'ko' ? '이용약관' :
                 language === 'es' ? 'Términos y Condiciones' :
                 '利用規約'}
              </Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setTermsModalVisible(false)}
              >
                <Image
                  source={require('../../assets/clear_icon_big.png')}
                  style={styles.modalCloseIcon}
                />
              </TouchableOpacity>
            </View>
            <WebView
              source={{ uri: 'https://medi-knocks.com/policy/terms-and-conditions' }}
              style={styles.webViewModal}
              scrollEnabled={true}
              nestedScrollEnabled={true}
              startInLoadingState={true}
              renderLoading={() => (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color="#01B6CD" />
                </View>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  progressBarWrapper: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: normalize(10),
    paddingBottom: normalize(5),
    backgroundColor: 'white',
  },
  progressImage: {
    width: normalize(64),
    height: normalize(8),
    marginHorizontal: normalize(5),
  },
  innerContainer: {
    flex: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: normalize(20),
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: normalize(40),
  },
  title: {
    fontSize: normalize(38),
    lineHeight: normalize(45),
    marginBottom: normalize(5),
    marginTop: normalize(28),
    fontFamily: 'Figtree-Regular',
    color: '#2F3637',
  },
  subtitle: {
    fontSize: normalize(14),
    lineHeight: normalize(19),
    marginBottom: normalize(60),
    color: '#2F3637',
    fontFamily: 'Corbel Regular',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: normalize(30),
    borderBottomWidth: normalize(5 / 3),
    borderBottomColor: '#d3d3d3',
  },
  inputContainerError: {
    borderBottomColor: 'red',
  },
  focusedInputContainer: {
    borderBottomColor: 'black',
  },
  inputIcon: {
    width: normalize(45),
    height: normalize(45),
  },
  clearIcon: {
    width: normalize(45),
    height: normalize(45),
    marginLeft: normalize(10),
  },
  input: {
    flex: 1,
    paddingHorizontal: normalize(10),
    fontSize: normalize(14),
    fontFamily: 'Figtree-Regular',
    color: '#9CABAD',
    height: normalize(45),
  },
  blackText: {
    color: 'black',
  },
  rowContainer: {
    flexDirection: 'row',
    marginBottom: normalize(10),
  },
  inputFieldContainer: {
  },
  birthInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: normalize(5 / 3),
    borderBottomColor: '#d3d3d3',
  },
  birthInputText: {
    flex: 1,
    height: normalize(40),
    paddingHorizontal: normalize(10),
    fontSize: normalize(14),
    fontFamily: 'Figtree-Regular',
  },
  focusedBirthInput: {
    borderBottomColor: 'black',
  },
  genderInputView: {
    height: normalize(40),
    borderBottomWidth: normalize(5 / 3),
    borderBottomColor: '#d3d3d3',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: normalize(10),
  },
  focusedGenderInputView: {
    borderBottomColor: 'black',
  },
  genderInputErrorView: {
    borderBottomColor: 'red',
  },
  genderInputText: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Figtree-Regular',
    flex: 1,
  },
  dropdownIcon: {
    width: 17,
    height: 9,
  },
  dropdownIconBirth: {
    width: 17,
    height: 9,
    marginRight: normalize(10),
  },
  label: {
    fontSize: normalize(14),
    lineHeight: normalize(18),
    color: '#2F3637',
    marginBottom: normalize(6),
    fontFamily: 'Corbel Regular',
  },
  labelBirth: {
    fontSize: normalize(14),
    lineHeight: normalize(18),
    color: '#2F3637',
    marginBottom: normalize(6),
    fontFamily: 'Figtree-Regular',
  },
  continueButton: {
    width: normalize(342),
    height: normalize(60),
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: normalize(50),
    marginTop: normalize(50),
    alignSelf: 'center',
  },
  continueButtonText: {
    color: 'white',
    fontSize: normalize(22),
    lineHeight: normalize(28),
    fontFamily: 'Figtree-Bold',
  },
  errorTextBelowField: {
    color: 'red',
    fontSize: normalize(12),
    fontFamily: 'Figtree-Regular',
    marginTop: normalize(4),
    minHeight: normalize(16),
  },
  fullScreenLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    zIndex: 9999,
  },
  placeholderText: {
    color: '#aaaaaa',
    fontSize: normalize(14),
    fontFamily: 'Figtree-Regular',
  },
  // 약관 동의 체크박스 스타일
  termsContainer: {
    marginTop: normalize(20),
    marginBottom: normalize(20),
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: normalize(12),
  },
  checkbox: {
    width: normalize(20),
    height: normalize(20),
    borderWidth: 1,
    borderColor: '#9CABAD',
    borderRadius: 4,
    marginRight: normalize(10),
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#01B6CD',
    borderColor: '#01B6CD',
  },
  checkIcon: {
    width: normalize(20),
    height: normalize(20),
    tintColor: 'white',
  },
  termsTextContainer: {
    flexDirection: 'row',
    flex: 1,
    flexWrap: 'wrap',
  },
  termsText: {
    fontSize: normalize(14),
    fontFamily: 'Figtree-Regular',
    color: '#9CABAD',
    lineHeight: normalize(18),
  },
  privacyLink: {
    fontSize: normalize(14),
    fontFamily: 'Figtree-Regular',
    color: '#006AFF',
    textDecorationLine: 'underline',
    lineHeight: normalize(18),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  genderModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  genderModalContainer: {
    backgroundColor: 'white',
    borderTopLeftRadius: normalize(20),
    borderTopRightRadius: normalize(20),
    paddingHorizontal: normalize(20),
    paddingVertical: normalizeHeight(20),
  },
  genderModalTitle: {
    fontSize: normalize(20),
    fontFamily: 'Figtree-SemiBold',
    color: '#2F3637',
    textAlign: 'left',
    paddingVertical: normalize(16),
    paddingHorizontal: normalize(20),
  },
  genderModalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: normalize(15),
    paddingHorizontal: normalize(20),
  },
  genderModalOptionText: {
    fontSize: normalize(16),
    fontFamily: 'Figtree-Regular',
    color: '#9CABAD',
  },
  genderModalOptionTextSelected: {
    color: '#01B6CD',
  },
  modalOptionCheckIcon: {
    width: normalize(18),
    height: normalize(18),
  },
  // WebView 모달 스타일
  webViewModalContainer: {
    width: '90%',
    height: '85%',
    backgroundColor: 'white',
    borderRadius: normalize(20),
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  webViewModalHeader: {
    height: normalize(65),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: normalize(20),
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    backgroundColor: 'white',
  },
  webViewModalTitle: {
    fontSize: normalize(18),
    fontFamily: 'Figtree-Bold',
    color: '#2F3637',
    lineHeight: normalize(24),
  },
  modalCloseButton: {
    padding: normalize(5),
  },
  modalCloseIcon: {
    width: normalize(24),
    height: normalize(24),
  },
  webViewModal: {
    flex: 1,
    marginBottom: normalize(10),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'white',
  },
});

export default SetProfileScreen;