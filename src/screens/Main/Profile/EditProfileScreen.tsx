// User profile editing screen with form validation and address autocomplete
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, SafeAreaView, ScrollView, Alert, Image, Modal, BackHandler, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import axios from 'axios';
import DropDownPicker from 'react-native-dropdown-picker';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { GooglePlacesAutocomplete, GooglePlaceData, GooglePlaceDetail } from 'react-native-google-places-autocomplete';
import { useAppNavigation } from '../../../libs/navigation';
import { useUserContext, UserInfo } from '../../../contexts/UserContext';
import { useLayoutEffect } from 'react';
import { Dropdown } from 'react-native-element-dropdown';
import { useLanguage } from '../../../contexts/LanguageContext';
import { Dimensions, PixelRatio } from 'react-native';
import 'react-native-get-random-values';
import { APP_IP, APP_PORT } from '../../../../App'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const scale = SCREEN_WIDTH / 390;

export function normalize(size: number) {
  const newSize = size * scale;
  return Math.round(PixelRatio.roundToNearestPixel(newSize));
}

const EditProfileScreen: React.FC = () => {
  const { navigation } = useAppNavigation();
  const { userInfo, setUserInfo } = useUserContext();
  console.log('확인용: ', userInfo);

  const [firstName, setFirstName] = useState(userInfo.firstName || '');
  const [lastName, setLastName] = useState(userInfo.lastName || '');
  const [birthDate, setBirthDate] = useState(userInfo.birth || '');
  const [phoneNumber, setPhoneNumber] = useState(userInfo.phoneNumber || '');
  const [gender, setGender] = useState(userInfo.gender || 'male');
  const [zipCode, setZipCode] = useState(userInfo.zipCode || '');
  const [city, setCity] = useState(userInfo.city || '');
  const [address1, setAddress1] = useState(userInfo.address || '');
  const [address2, setAddress2] = useState('');
  const [state, setState] = useState<string | null>(userInfo.state || null);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [scrollEnabled, setScrollEnabled] = useState<boolean>(true);
  const [phoneNumberError, setPhoneNumberError] = useState<boolean>(false);


  const [medicalHistory, setMedicalHistory] = useState<string[]>([]);
  const [medication, setMedication] = useState<string>('');
  const [adverseDrugEffect, setAdverseDrugEffect] = useState<string>('');
  const [etc, setEtc] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [fullNamesModalVisible, setFullNamesModalVisible] = useState<boolean>(false);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<string | null>(null);
  const [dropdownMaxHeight, setDropdownMaxHeight] = useState<number>(200);
  const scrollViewRef = useRef<ScrollView>(null);
  const [openGenderDropdown, setOpenGenderDropdown] = useState(false);

  // Dropdown control callbacks to manage scroll and focus states
  const onGenderOpen = useCallback(() => {
    setOpenStateDropdown(false);
    setScrollEnabled(false);
    setFocusedInput('gender');
  }, []);

  const onStateOpen = useCallback(() => {
    setOpenGenderDropdown(false);
    setScrollEnabled(false);
    setFocusedInput('state');
  }, []);

  const onDropdownClose = useCallback(() => {
    setScrollEnabled(true);
    setFocusedInput(null);
  }, []);

  const { language } = useLanguage();
  
  const [genderItems, setGenderItems] = useState([
    { 
      label: language === 'en' ? 'Male' : (language === 'ko' ? '남성' : (language === 'jp' ? '男性' : 'Hombre')), 
      value: 'male' 
    },
    { 
      label: language === 'en' ? 'Female' : (language === 'ko' ? '여성' : (language === 'jp' ? '女性' : 'Mujer')), 
      value: 'female' 
    },
  ]);

  const [openStateDropdown, setOpenStateDropdown] = useState(false);
  const [stateItems, setStateItems] = useState([
    { label: 'AL', value: 'AL' }, { label: 'AK', value: 'AK' }, { label: 'AZ', value: 'AZ' }, { label: 'AR', value: 'AR' },
    { label: 'CA', value: 'CA' }, { label: 'CO', value: 'CO' }, { label: 'CT', value: 'CT' }, { label: 'DE', value: 'DE' },
    { label: 'FL', value: 'FL' }, { label: 'GA', value: 'GA' }, { label: 'HI', value: 'HI' }, { label: 'ID', value: 'ID' },
    { label: 'IL', value: 'IL' }, { label: 'IN', value: 'IN' }, { label: 'IA', value: 'IA' }, { label: 'KS', value: 'KS' },
    { label: 'KY', value: 'KY' }, { label: 'LA', value: 'LA' }, { label: 'ME', value: 'ME' }, { label: 'MD', value: 'MD' },
    { label: 'MA', value: 'MA' }, { label: 'MI', value: 'MI' }, { label: 'MN', value: 'MN' }, { label: 'MS', value: 'MS' },
    { label: 'MO', value: 'MO' }, { label: 'MT', value: 'MT' }, { label: 'NE', value: 'NE' }, { label: 'NV', value: 'NV' },
    { label: 'NH', value: 'NH' }, { label: 'NJ', value: 'NJ' }, { label: 'NM', value: 'NM' }, { label: 'NY', value: 'NY' },
    { label: 'NC', value: 'NC' }, { label: 'ND', value: 'ND' }, { label: 'OH', value: 'OH' }, { label: 'OK', value: 'OK' },
    { label: 'OR', value: 'OR' }, { label: 'PA', value: 'PA' }, { label: 'RI', value: 'RI' }, { label: 'SC', value: 'SC' },
    { label: 'SD', value: 'SD' }, { label: 'TN', value: 'TN' }, { label: 'TX', value: 'TX' }, { label: 'UT', value: 'UT' },
    { label: 'VT', value: 'VT' }, { label: 'VA', value: 'VA' }, { label: 'WA', value: 'WA' }, { label: 'WV', value: 'WV' },
    { label: 'WI', value: 'WI' }, { label: 'WY', value: 'WY' }
  ]);

  // Multilingual text translations
  const texts = {
    en: {
      phoneNumber: 'Phone Number',
      birthPlaceholder: 'Date of birth',
      information: 'Information',
      firstName: 'First Name',
      lastName: 'Last Name',
      dateOfBirth: 'Date of Birth',
      gender: 'Gender',
      address: 'Address',
      zipCode: 'Zip Code',
      state: 'State',
      city: 'City',
      addressLine1: 'Address Line 1',
      addressLine2: 'Address Line 2 (Optional)',
      yourMedicalHistory: 'Your Medical History',
      medicalHistory: 'Medical History',
      searchDiseases: 'Search diseases',
      medication: 'Medication',
      enterYourCurrentMedications: 'Enter your current medications',
      adverseDrugEffect: 'Adverse drug effect',
      enterMedicationsWithSideEffects: 'Enter medications with side effects',
      etc: 'ETC',
      enterAnyInfoToShareWithDoctor: 'Enter any information you wish to share with your doctor in advance',
      stateSelectPlaceholder: 'State',
      updateSuccess: 'Profile updated successfully!',
      updateFailed: 'Update failed. Please try again.',
      updating: 'Updating...',
      errorPhoneNumber: 'Phone number is required.',
      errorFirstName: 'First name is required.',
      errorLastName: 'Last name is required.',
      errorBirthDate: 'Birth date is required.',
      errorGender: 'Gender is required.',
    },
    es: {
      phoneNumber: 'Número de teléfono',
      birthPlaceholder: 'Fecha de nacimiento',
      information: 'Información',
      firstName: 'Nombre',
      lastName: 'Apellido',
      dateOfBirth: 'Fecha de nacimiento',
      gender: 'Género',
      address: 'Dirección',
      zipCode: 'Código postal',
      state: 'Estado',
      city: 'Ciudad',
      addressLine1: 'Línea de Dirección 1',
      addressLine2: 'Línea de Dirección 2 (Opcional)',
      yourMedicalHistory: 'Su Historial Médico',
      medicalHistory: 'Historial médico',
      searchDiseases: 'Buscar enfermedades',
      medication: 'Medicación',
      enterYourCurrentMedications: 'Ingrese sus medicamentos actuales',
      adverseDrugEffect: 'Efecto adverso de drogas',
      enterMedicationsWithSideEffects: 'Ingrese medicamentos con efectos secundarios',
      etc: 'ETC',
      enterAnyInfoToShareWithDoctor: 'Ingrese cualquier información que desee compartir con su médico de antemano',
      stateSelectPlaceholder: 'Estado',
      // Feedback Messages
      updateSuccess: '¡Perfil actualizado con éxito!',
      updateFailed: 'Actualización fallida. Por favor, inténtelo de nuevo.',
      updating: 'Actualizando...',
      // Validation Error Messages
      errorPhoneNumber: 'Se requiere número de teléfono.',
      errorFirstName: 'Se requiere el nombre.',
      errorLastName: 'Se requiere el apellido.',
      errorBirthDate: 'Se requiere la fecha de nacimiento.',
      errorGender: 'Se requiere el género.',
    },
    ko: {
      phoneNumber: '전화번호',
      birthPlaceholder: '생년월일',
      information: '정보',
      firstName: '이름',
      lastName: '성',
      dateOfBirth: '생년월일',
      gender: '성별',
      address: '주소',
      zipCode: '우편번호',
      state: '주',
      city: '도시',
      addressLine1: '주소 1',
      addressLine2: '주소 2 (선택 사항)',
      yourMedicalHistory: '의료 기록',
      medicalHistory: '의료 기록',
      searchDiseases: '질병 검색',
      medication: '복용 중인 약',
      enterYourCurrentMedications: '현재 복용 중인 약을 입력하세요',
      adverseDrugEffect: '약물 부작용',
      enterMedicationsWithSideEffects: '부작용이 있는 약을 입력하세요',
      etc: '기타',
      enterAnyInfoToShareWithDoctor: '의사와 미리 공유하고 싶은 정보를 입력하세요',
      stateSelectPlaceholder: '주',
      // Feedback Messages
      updateSuccess: '프로필이 성공적으로 업데이트되었습니다!',
      updateFailed: '업데이트 실패. 다시 시도해주세요.',
      updating: '업데이트 중...',
      // Validation Error Messages
      errorPhoneNumber: '전화번호를 입력해주세요.',
      errorFirstName: '이름을 입력해주세요.',
      errorLastName: '성을 입력해주세요.',
      errorBirthDate: '생년월일을 입력해주세요.',
      errorGender: '성별을 선택해주세요.',
    },
    jp: {
      phoneNumber: '電話番号',
      birthPlaceholder: '生年月日',
      information: '情報',
      firstName: '名',
      lastName: '姓',
      dateOfBirth: '生年月日',
      gender: '性別',
      address: '住所',
      zipCode: '郵便番号',
      state: '州',
      city: '市',
      addressLine1: '住所1',
      addressLine2: '住所2（任意）',
      yourMedicalHistory: '医療履歴',
      medicalHistory: '医療履歴',
      searchDiseases: '病気を検索',
      medication: '服用中の薬',
      enterYourCurrentMedications: '現在服用中の薬を入力してください',
      adverseDrugEffect: '薬物副作用',
      enterMedicationsWithSideEffects: '副作用のある薬を入力してください',
      etc: 'その他',
      enterAnyInfoToShareWithDoctor: '医師と事前に共有したい情報を入力してください',
      stateSelectPlaceholder: '州',
      // Feedback Messages
      updateSuccess: 'プロフィールが正常に更新されました！',
      updateFailed: '更新に失敗しました。もう一度お試しください。',
      updating: '更新中...',
      // Validation Error Messages
      errorPhoneNumber: '電話番号を入力してください。',
      errorFirstName: '名前を入力してください。',
      errorLastName: '姓を入力してください。',
      errorBirthDate: '生年月日を入力してください。',
      errorGender: '性別を選択してください。',
    },
  };

  // Form validation state variables
  const [zipCodeError, setZipCodeError] = useState<boolean>(false);
  const [cityError, setCityError] = useState<boolean>(false);
  const [address1Error, setAddress1Error] = useState<boolean>(false);
  const [stateError, setStateError] = useState<boolean>(false);
  const [focusedInput, setFocusedInput] = useState<string | null>(null);
  const [birthDateFocused, setBirthDateFocused] = useState<boolean>(false);
  const [firstNameError, setFirstNameError] = useState<string | null>(null);
  const [lastNameError, setLastNameError] = useState<string | null>(null);
  const [birthDateError, setBirthDateError] = useState<string | null>(null);
  const [genderError, setGenderError] = useState<string | null>(null);

  const isIOS = Platform.OS === 'ios';

  const handleBirthDateChange = (date: Date) => {
    const formattedDate = `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
    setBirthDate(formattedDate);
    setDatePickerVisible(false);
  };

  const handleOpenDatePicker = () => {
    setBirthDateFocused(true);
    setDatePickerVisible(true);
  };

  // Handle Android back button to go to previous screen
  useEffect(() => {
    const backAction = () => {
      navigation.goBack();
      return true;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);

    return () => backHandler.remove();
  }, [navigation]);

  // Validate and save user profile changes to backend
  const handleSaveChanges = useCallback(async () => {
    let isValid = true;

    // Reset validation errors
    setFirstNameError(null);
    setLastNameError(null);
    setPhoneNumberError(false);
    setBirthDateError(null);
    setGenderError(null);

    // Validate required fields
    if (!firstName.trim()) { setFirstNameError(texts[language].errorFirstName); isValid = false; }
    if (!lastName.trim()) { setLastNameError(texts[language].errorLastName); isValid = false; }
    if (!phoneNumber.trim()) { setPhoneNumberError(true); isValid = false; }
    if (!birthDate) { setBirthDateError(texts[language].errorBirthDate); isValid = false; }
    if (!gender) { setGenderError(texts[language].errorGender); isValid = false; }

    if (!isValid) {
        Alert.alert(
          language === 'en' ? 'Validation Error' : 
          language === 'es' ? 'Error de Validación' : 
          language === 'ko' ? '유효성 검사 오류' : 
          '検証エラー',
          language === 'en' ? 'Please fill in all required Information fields correctly.' :
          language === 'es' ? 'Por favor complete todos los campos de información requeridos correctamente.' :
          language === 'ko' ? '모든 필수 정보 필드를 올바르게 입력해주세요.' :
          'すべての必須情報フィールドを正しく入力してください。'
        );
        return;
    }

    // Prepare data for backend API call
    const backendPayload = {
      email: userInfo.email,
      firstname: firstName.trim(),
      lastname: lastName.trim(),
      birth: birthDate,
      gender: gender,
      city: city.trim() || '',
      state: state || '',
      zipcode: zipCode.trim() || '',
      address: address1.trim() || '',
      address2: address2.trim() || '',
      userPhoneNumber: phoneNumber.trim(),
    };

    // Prepare data for context update
     const contextUpdateData: UserInfo = {
        ...userInfo,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: phoneNumber.trim(),
        birth: birthDate,
        gender: gender || '',
        address: address1.trim(),
        address2: address2.trim(),
        city: city.trim(),
        state: state || '',
        zipCode: zipCode.trim(),
    };


    // Send update request to backend
    setLoading(true);
    try {
      console.log('Sending update payload:', backendPayload);
      const response = await axios.post(`http://${APP_IP}:${APP_PORT}/UserProfile/userUpdate_info`, backendPayload);
      console.log('Update response:', response.status, response.data);

      if (response.status === 200) {
        setUserInfo(contextUpdateData);
        navigation.goBack();
      } else {
         Alert.alert(
           language === 'en' ? 'Update Info' :
           language === 'es' ? 'Actualizar Información' :
           language === 'ko' ? '정보 업데이트' :
           '情報更新',
           response.data || texts[language].updateFailed
         );
      }
    } catch (error: any) {
      console.error('Error updating profile:', error);
      if (error.response) {
        console.error('Error response data:', error.response.data);
        console.error('Error response status:', error.response.status);
        Alert.alert(
          language === 'en' ? 'Error' :
          language === 'es' ? 'Error' :
          language === 'ko' ? '오류' :
          'エラー',
          `${language === 'en' ? 'Update failed' : language === 'es' ? 'Actualización fallida' : language === 'ko' ? '업데이트 실패' : '更新失敗'}: ${error.response.data || error.message}`
        );
      } else if (error.request) {
        console.error('Error request:', error.request);
        Alert.alert(
          language === 'en' ? 'Error' :
          language === 'es' ? 'Error' :
          language === 'ko' ? '오류' :
          'エラー',
          language === 'en' ? 'Update failed: No response from server.' :
          language === 'es' ? 'Actualización fallida: Sin respuesta del servidor.' :
          language === 'ko' ? '업데이트 실패: 서버 응답 없음.' :
          '更新失敗：サーバーからの応答がありません。'
        );
      } else {
        console.error('Error message:', error.message);
        Alert.alert(
          language === 'en' ? 'Error' :
          language === 'es' ? 'Error' :
          language === 'ko' ? '오류' :
          'エラー',
          `${language === 'en' ? 'Update failed' : language === 'es' ? 'Actualización fallida' : language === 'ko' ? '업데이트 실패' : '更新失敗'}: ${error.message}`
        );
      }
    } finally {
      setLoading(false);
    }
  }, [
      userInfo, firstName, lastName, birthDate, phoneNumber, gender, zipCode, city,
      address1, address2, state, medicalHistory, medication, adverseDrugEffect,
      etc, language, navigation, setUserInfo, texts
  ]);
    
  // Add save button to header
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={handleSaveChanges}>
          <Image
            source={require('../../../assets/check_icon.png')}
            style={styles.headerIcon}
          />
        </TouchableOpacity>
      ),
    });
  }, [navigation, handleSaveChanges]);
  
  return (
    
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollViewContainer}
        keyboardShouldPersistTaps='handled'
        scrollEnabled={scrollEnabled}
        enableOnAndroid={true}
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 0}
      >
        <View style={styles.profileHeader}>
          <Text style={styles.name}>{firstName} {lastName}</Text>
          <Text style={styles.email}>{userInfo.email}</Text>
        </View>

        <View style={[styles.infoContainer, { zIndex: openGenderDropdown ? 3000 : 1 }]}>
         <Text style={styles.infoTitle}>{texts[language].information}</Text>

          <View style={styles.formContainer}>

            <View style={[ styles.inputContainer, phoneNumberError ? styles.inputContainerError : phoneNumber ? styles.focusedInputContainer : null ].filter(Boolean)}>
              <Image source={phoneNumber ? require('../../../assets/Active_CallIcon.png') : require('../../../assets/CallIcon.png')} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, phoneNumber ? styles.blackText : null]}
                  onChangeText={setPhoneNumber}
                  value={phoneNumber}
                  placeholder={texts[language].phoneNumber}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                  placeholderTextColor="#aaaaaa"
                  onFocus={() => setFocusedInput('phoneNumber')}
                  onBlur={() => setFocusedInput(null)}
                />
              {phoneNumber.length > 0 && ( <TouchableOpacity onPress={() => setPhoneNumber('')}><Image source={require('../../../assets/clear_icon.png')} style={styles.clearIcon} /></TouchableOpacity> )}
            </View>

            <View style={[
              styles.inputContainer,
              firstNameError ? styles.inputContainerError : firstName ? styles.focusedInputContainer : null
            ].filter(Boolean)}>
              <Image source={firstName ? require('../../../assets/Active_login_name.png') : require('../../../assets/login_name.png')} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, firstName ? styles.blackText : null]}
                onChangeText={setFirstName}
                value={firstName}
                placeholder={texts[language].firstName}
                autoCapitalize="none"
                placeholderTextColor="#aaaaaa"
              />
              {firstName.length > 0 && (
                <TouchableOpacity onPress={() => setFirstName('')}>
                  <Image source={require('../../../assets/clear_icon.png')} style={styles.clearIcon} />
                </TouchableOpacity>
              )}
            </View>

            <View style={[
              styles.inputContainer,
              lastNameError ? styles.inputContainerError : lastName ? styles.focusedInputContainer : null
            ].filter(Boolean)}>
              <Image source={lastName ? require('../../../assets/Active_login_name.png') : require('../../../assets/login_name.png')} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, lastName ? styles.blackText : null]}
                onChangeText={setLastName}
                value={lastName}
                placeholder={texts[language].lastName}
                autoCapitalize="none"
                placeholderTextColor="#aaaaaa"
              />
              {lastName.length > 0 && (
                <TouchableOpacity onPress={() => setLastName('')}>
                  <Image source={require('../../../assets/clear_icon.png')} style={styles.clearIcon} />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.rowContainer}>
            <View style={[styles.inputFieldContainer, { marginLeft: normalize(10), zIndex: openGenderDropdown ? 5000 : 2 }]}>
          <Text style={styles.labelBirth}>{texts[language].birthPlaceholder}</Text>
          <TouchableOpacity onPress={handleOpenDatePicker}>
        <TextInput
          style={[styles.birthInput, birthDate ? styles.focusedBirthInput : null, {width: '75%', color: 'black'}]}
          value={birthDate}
          placeholder="DD/MM/YYYY"
          editable={false}
          pointerEvents="none"
        />
      </TouchableOpacity>
        </View>

              <View style={styles.inputFieldContainer}>
              <Text style={styles.label}>{texts[language].gender}</Text>
                {isIOS ? (
                  <Dropdown
                    style={[styles.dropdown,{marginTop: Platform.OS === 'ios' ? normalize(2) : normalize(0),borderBottomColor: 'black'} ,genderError ? styles.inputContainerError : null]} 
                    data={genderItems}
                    labelField="label"
                    valueField="value"
                    placeholder={'Select'}
                    value={gender}
                    onChange={item => {
                      setGender(item.value);
                      setGenderError(item.value === 'Select');
                    }}
                    containerStyle={{ ...styles.dropdownContainer, zIndex: 3000, marginTop: -normalize(1), }} // Ensure zIndex is applied
                    selectedTextStyle={styles.dropdownText}
                    placeholderStyle={styles.placeholderText} // Style for placeholder text
                  />
                  ) : (
                    <DropDownPicker
                    open={openGenderDropdown}
                    value={gender}
                    items={genderItems}
                    setOpen={(open) => {
                      setOpenGenderDropdown(open);
                      setScrollEnabled(!open); // Disable scrolling when dropdown is open
                    }}
                    setValue={(callback) => {
                      const value = callback(gender);
                      setGender(value);
                      setGenderError(value === 'Select');
                    }}
                    setItems={setGenderItems}
                    style={[
                      styles.dropdown,
                      {borderBottomColor: 'black'},
                      genderError ? styles.inputContainerError : null, // This line should already be present
                    ]}
                    dropDownContainerStyle={{ ...styles.dropdownContainer, zIndex: 5000, elevation: 5000 }}
                    zIndex={5000}
                    zIndexInverse={1000}
                    onOpen={onGenderOpen}
                    onClose={onDropdownClose}
                    scrollViewProps={{ scrollEnabled: true }}
                    textStyle={[
                      styles.dropdownText,
                      gender === 'Select' ? styles.placeholderText : styles.selectedText,
                    ]}
                    placeholderStyle={styles.placeholderText}
                    placeholder={'Select'}
                  />
                )}
                {genderError && <Text style={styles.errorText}>Please select a gender.</Text>}
              </View>
            </View>
          </View>
        </View>

          {/* Date Picker Modal */}
          <DateTimePickerModal
            isVisible={datePickerVisible}
            mode="date"
            onConfirm={handleBirthDateChange}
            onCancel={() => setDatePickerVisible(false)}
            display="spinner"
            minimumDate={new Date(1900, 0, 1)}
            maximumDate={new Date()}
          />
          
          <Modal
            animationType="slide"
            transparent={true}
            visible={fullNamesModalVisible}
            onRequestClose={() => setFullNamesModalVisible(false)}
          >
            <View style={styles.centeredView}>
              <View style={styles.modalView}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalHeaderText}>
                    {language === 'en' ? 'Medical History' : language === 'es' ? 'Historial Médico' : language === 'ko' ? '병명' : '病歴'}
                  </Text>
                </View>
                <ScrollView 
                  style={styles.selectedDiseasesScroll}
                  contentContainerStyle={styles.scrollContentContainer}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.scrollBottomPadding} />
                </ScrollView>
                <View style={styles.buttonWrapper}>
                  <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => setFullNamesModalVisible(false)}
                  >
                    <Text style={styles.backButtonText}>Back</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          <View style={[styles.infoContainer, { marginTop: 20, zIndex: openStateDropdown ? 4000 : 1 }]}>
          <Text style={styles.infoTitle}>{texts[language].address}</Text>
          <View style={styles.formContainer}>
             <View style={{ zIndex: openStateDropdown ? 1 : 5000, marginBottom: 5 }}>
             <GooglePlacesAutocomplete
            placeholder={language === 'en' ? 'Search address' : language === 'es' ? 'Buscar dirección' : language === 'ko' ? '주소 검색' : '住所を検索'}
            textInputProps={{
              placeholderTextColor: 'gray',
            }}
            onPress={(data, details = null) => {
              if (details) {
                const addressComponents = details.address_components;
                let postalCode = '';
                let locality = '';
                let administrativeArea = '';
                let streetAddress = '';
          
                addressComponents.forEach((component) => {
                  if (component.types.includes('postal_code')) {
                    postalCode = component.long_name;
                  }
                  if (component.types.includes('locality')) {
                    locality = component.long_name;
                  }
                  if (component.types.includes('administrative_area_level_1')) {
                    administrativeArea = component.short_name;
                  }
                  if (component.types.includes('street_number')) {
                    streetAddress = component.long_name + ' ';
                  }
                  if (component.types.includes('route')) {
                    streetAddress += component.long_name;
                  }
                });
          
                setZipCode(postalCode);
                setCity(locality);
                setState(administrativeArea);
                setAddress1(streetAddress);
              }
            }}
            query={{
              key: 'AIzaSyBV8_t9_FO4VZAGeXM3ff-u-Oo_JZUK6rA',
              language: language === 'jp' ? 'ja' : language === 'ko' ? 'ko' : language === 'es' ? 'es' : 'en',
              components: 'country:us',
            }}
            styles={{
              textInputContainer: {
                width: '100%',
              },
              textInput: {
                height: 37,
                width: 326,
                borderColor: '#ccc',
                borderWidth: 1,
                paddingLeft: 35,
                borderRadius: 10,
                backgroundColor: '#EFF2F3',
                fontFamily: 'Figtree-Regular',
                color: 'black'
              },
              listView: {
                backgroundColor: 'white',
                zIndex: 1000,
                maxHeight: 200,
              },
              row: {
                backgroundColor: 'white',
                color: 'black',
                padding: 10,
                height: 40,
              },
              description: {
                color: 'black',
              },
            }}
            fetchDetails={true}
            onFail={(error) => console.error(error)}
            enablePoweredByContainer={false}
            renderLeftButton={() => (
              <Image
                source={require('../../../assets/searchimg.png')}
                style={{ position: 'absolute', width: 37, height: 37, zIndex: 2000, }}
              />
            )}
            />
            </View>

            <View style={styles.rowContainer}>
              <View style={[
                styles.zipCodeContainer, 
                styles.inputContainer, 
                { flex: 7 },
                zipCode ? styles.focusedInputContainer : null,
              ].filter(Boolean)}>
                <Image source={zipCode ? require('../../../assets/Active_login_address.png') : require('../../../assets/login_address.png')} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, zipCode ? styles.blackText : null, styles.inputWithHeight]}
                  onChangeText={setZipCode}
                  value={zipCode}
                  placeholder={texts[language].zipCode}
                  keyboardType="numeric"
                  placeholderTextColor="#aaaaaa"
                />
                {zipCode.length > 0 && (
                  <TouchableOpacity onPress={() => setZipCode('')}>
                    <Image source={require('../../../assets/clear_icon.png')} style={styles.clearIcon} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

             <View style={[styles.rowContainer, {marginTop: 20}]}>
              <View style={{ flex: 5, marginRight: 10 }}>
                <View style={[
                  styles.inputContainer,
                  cityError ? styles.inputContainerError : city ? styles.focusedInputContainer : null
                ].filter(Boolean)}>
                  <Image source={city ? require('../../../assets/Active_login_address.png') : require('../../../assets/login_address.png')} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, city ? styles.blackText : null]}
                    onChangeText={setCity}
                    value={city}
                    placeholder={texts[language].city}
                    placeholderTextColor="#aaaaaa"
                  />
                  {city.length > 0 && (
                    <TouchableOpacity onPress={() => setCity('')}>
                      <Image source={require('../../../assets/clear_icon.png')} style={styles.clearIcon} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <View style={[styles.inputFieldContainer, { flex: 3, marginLeft: 0, marginTop: 5, zIndex: openStateDropdown ? 6000 : 2 }]}>
                  <Dropdown
                  style={[
                    styles.dropdown,
                    styles.stateDropdownPicker,
                    state === null || state === '' ? { borderBottomColor: '#9CABAD', borderBottomWidth: 5/3, } : styles.focusedInputContainer
                  ]}
                    data={stateItems}
                    labelField="label"
                    valueField="value"
                    placeholder={!state ? texts[language].stateSelectPlaceholder : undefined}
                    value={state}
                    onChange={item => setState(item.value)}
                    containerStyle={{ ...styles.dropdownContainer, zIndex: 6000, maxHeight: 140 }}
                    onFocus={onStateOpen}
                    onBlur={onDropdownClose}
                    selectedTextStyle={styles.dropdownText}
                    placeholderStyle={styles.placeholderText}
                  />
              </View>
            </View>
              </View>

            <View style={[ styles.inputContainer, address1 ? styles.focusedInputContainer : null, { zIndex: (openGenderDropdown || openStateDropdown) ? -1 : 1 } ].filter(Boolean)}>
              <Image source={address1 ? require('../../../assets/Active_login_address.png') : require('../../../assets/login_address.png')} style={styles.inputIcon} />
              <TextInput style={[styles.input, address1 ? styles.blackText : null]} value={address1} onChangeText={setAddress1} placeholder={texts[language].addressLine1} placeholderTextColor="#aaaaaa"/>
              {address1.length > 0 && ( <TouchableOpacity onPress={() => setAddress1('')}><Image source={require('../../../assets/clear_icon.png')} style={styles.clearIcon} /></TouchableOpacity> )}
            </View>

            <View style={[ styles.inputContainer, address2 ? styles.focusedInputContainer : null, { zIndex: (openGenderDropdown || openStateDropdown) ? -1 : 1 } ].filter(Boolean)}>
              <Image source={address2 ? require('../../../assets/Active_login_address.png') : require('../../../assets/login_address.png')} style={styles.inputIcon} />
              <TextInput style={[styles.input, address2 ? styles.blackText : null]} value={address2} onChangeText={setAddress2} placeholder={texts[language].addressLine2} placeholderTextColor="#aaaaaa"/>
              {address2.length > 0 && ( <TouchableOpacity onPress={() => setAddress2('')}><Image source={require('../../../assets/clear_icon.png')} style={styles.clearIcon} /></TouchableOpacity> )}
            </View>
          </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F1F9FC',
  },
  scrollViewContainer: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  profileHeader: {
    padding: 10,
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  name: {
    fontSize: 30,
    fontFamily: 'Figtree-Bold',
    marginBottom: 5,
    color: '#000',
  },
  email: {
    fontSize: 16,
    lineHeight: 19,
    color: '#5E5E5E',
    fontFamily: 'Figtree-Regular',
  },
  infoContainer: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  infoTitle: {
    fontSize: 24,
    lineHeight: 28,
    marginBottom: 10,
    color: '#000000',
    fontFamily: 'Figtree-Bold',
  },
  formContainer: {
    backgroundColor: '#FFF',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 5/3,
    borderBottomColor: '#9CABAD',
    marginBottom: 20,
    height: 45,
  },
  inputContainerError: {
    borderBottomColor: 'red',
  },
  focusedInputContainer: {
    borderColor: 'black',
  },
  errorAsterisk: {
    color: 'red',
  },
  inputIcon: {
    width: 45,
    height: 45,
  },
  input: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 16,
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
  },
  clearIcon: {
    width: 45,
    height: 45,
  },
  rowContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  inputFieldContainer: {
    flex: 1,
  },
  birthInput: {
    borderBottomWidth: 5/3,
    borderBottomColor: '#2F3637',
    paddingVertical: 8,
    marginTop: Platform.OS === 'ios' ? 2 : -5,
    ...Platform.select({
      ios: {
        height: 40,
        paddingBottom: 12,
      },
      android: {},
    }),
  },
  dropdown: {
    backgroundColor: 'white',
    borderWidth: 0,
    borderBottomWidth: 5 / 3, // Set border bottom width to 5/3
    borderBottomColor: '#d3d3d3',
    justifyContent: 'center',
    height: 40,
    marginTop: Platform.OS === 'ios' ? -5 : -9,
    borderRadius: 0,
    ...Platform.select({
      ios: {
        paddingBottom: 2,
      },
      android: {},
    }),
  },
  dropdownContainer: {
    borderColor: '#d3d3d3',
    borderWidth: 1,
    borderRadius: 5,
    backgroundColor: 'white',
  },
  saveButtonText: {
    color: '#FFF',
    fontSize: 16,
    lineHeight: 19,
    fontWeight: 'bold',
  },
  blackText: {
    color: 'black',
    fontFamily: 'Figtree-Regular',
  },
  label: {
    fontSize: 16,
    lineHeight: 19,
    color: '#2F3637',
    marginBottom: 7,
    fontFamily: 'Figtree-Regular',
  },
  errorText: {
    color: 'red',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 5,
  },
  dropdownText: {
    color: 'black',
    fontSize: 16,
    textAlignVertical: 'center',
    lineHeight: 40,
    fontFamily: 'Figtree-Regular',
  },
  inputWithHeight: {
    height: 40, // 동일한 높이 설정
  },
  zipCodeContainer: {
    marginTop: 24, // Zip Code inputContainer에만 marginTop 적용
  },
  placeholderText: {
    color: '#aaaaaa', // 회색 텍스트 색상
    fontSize: 16,
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
  },
  selectedText: {
    color: 'black', // 검은색 텍스트 색상
    fontSize: 16,
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
  },
  headerIcon: {
    width: 45,
    height: 45,
    marginRight: 10, // Adjust as needed for spacing in the header
  },
  selectedDiseasesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: -20,
    marginBottom: -10,
    zIndex: 1000,
  },
  dotsIcon: {
    width: 25,
    height: 25,
    marginRight: 10,
  },
  focusedInputWrapper: {
    borderColor: '#01B6CD',
  },
  focusedLoginDetailInput: {
    borderColor: '#01B6CD',
  },
  loginDetailInput: {
    borderWidth: 1,
    borderColor: '#9CABAD',
    borderRadius: 15,
    backgroundColor: 'white',
    paddingHorizontal: 6,
  },
  button: {
    borderWidth: 1,
    borderColor: '#000',
    backgroundColor: '#fff',
    padding: 10,
    marginBottom: 20,
    alignItems: 'center',
  },
  buttonText: {
    color: '#000',
  },
  modalView: {
    width: 300,
    height: 400,
    margin: 20,
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 0, // Remove padding to allow header to extend full width
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    position: 'relative',
    elevation: 10,
    zIndex: 9999,
  },
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalSearchInput: {
    borderWidth: 1,
    borderColor: '#d3d3d3',
    borderRadius: 5,
    backgroundColor: 'white',
    padding: 10,
    marginBottom: 20,
    width: '100%',
  },
  item: {
    padding: 10,
    marginVertical: 8,
    backgroundColor: 'white',
    borderRadius: 10,
  },
  selectedItem: {
    backgroundColor: 'lightgray',
  },
  itemText: {
    textAlign: 'center',
  },
  modalButton: {
    marginTop: 20,
    backgroundColor: "#01B6CD",
    borderRadius: 10,
    padding: 10,
    paddingHorizontal: 10,
    width: '100%',
  },
  modalButtonText: {
    color: "white",
    fontWeight: "bold",
    alignSelf: 'center',
  },
  createAccountButton: {
    backgroundColor: '#01B6CD',
    borderRadius: 15,
    padding: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    height: 60,
  },
  createAccountButtonText: {
    color: 'white',
    fontSize: 24,
    lineHeight: 28,
    fontFamily: 'Figtree-Bold',
  },
  removeItemButton: {
    color: 'black',
    fontWeight: 'bold',
    marginLeft: 10,
  },
  medicationItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 2,
    margin: 5,
    borderRadius: 0,
    borderBottomWidth: 1,
    borderBottomColor: 'black',
  },
  selectedDiseaseText: {
    fontSize: 14,
    lineHeight: 17,
    fontFamily: 'Figtree-Regular',
    color: 'black',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  loadingIndicator: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
  },
  inputWrapper: {
    marginBottom: 20,
  },
  progressImage: {
    width: 64,
    height: 8,
    marginHorizontal: 5,
  },
  dotsIconContainer: {
    marginLeft: 'auto',
  },
  dropdownPlaceholderText: {
    fontSize: 16,
    lineHeight: 19,
    fontFamily: 'Figtree-Regular', // 원하는 폰트
    color: '#9CABAD',
  },
  // 드롭다운에서 선택된 항목의 텍스트 스타일
  dropdownSelectedText: {
    fontSize: 16,
    lineHeight: 19,
    fontFamily: 'Figtree-Regular', // 원하는 폰트
    color: '#2F3637',
  },
  focusedDropdownPicker: {
    borderColor: '#01B6CD',
    borderWidth: 2,
  },
  // ETC 입력 필드 스타일
  longTextInput: {
    borderWidth: 1,
    borderColor: '#9CABAD',
    borderRadius: 15,
    backgroundColor: 'white',
    paddingHorizontal: 6,
    paddingVertical: 10, // 패딩 추가
    minHeight: 48, // 높이 조정
  },
  inputWithPadding: {
    paddingHorizontal: 15, // 텍스트와 입력 필드의 왼쪽 간격 조정
    paddingTop: 8,
    paddingBottom: 8,
    fontSize: 16,
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
    color: '#9CABAD',
  },
  selectedDiseasesScroll: {
    width: '100%',
    paddingHorizontal: 35,
  },
  selectedDiseaseItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    paddingVertical: 10,
  },
  modalSelectedDiseaseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
  },
  modalSelectedDiseaseText: {
    fontSize: 16,
    lineHeight: 19,
    fontFamily: 'Figtree-Regular',
    color: 'black',
  },
  modalHeader: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#2E7C9A',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
    zIndex: 1,
  },
  modalHeaderText: {
    fontSize: 22,
    lineHeight: 25,
    fontFamily: 'Figtree-Regular',
    color: 'black',
  },
  dropdownPicker: {
    borderWidth: 1,
    borderColor: '#9CABAD',
    borderRadius: 15,
    paddingHorizontal: 15,
    backgroundColor: 'white',
    marginBottom: 20,
    zIndex: 6000,
    elevation: 6000,
    height: 48,
  },
  dropdownPickerContainer: {
    borderWidth: 1,
    borderColor: '#d3d3d3',
    borderRadius: 10,
    backgroundColor: 'white',
    zIndex: 6000,
    elevation: 6000,
    marginTop: -2.5,
  },
  container: {
    padding: 10,
  },
  scrollContentContainer: {
    paddingBottom: 10, // Add padding to account for the button
  },
  scrollBottomPadding: {
    height: 60, // Additional padding at the bottom of scroll content
  },
  buttonWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 35,
    right: 35,
    backgroundColor: 'white',
  },
  backButton: {
    backgroundColor: '#01B6CD',
    paddingVertical: 15,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    marginBottom: 10,
    marginTop: 10,
  },
  backButtonText: {
    color: 'white',
    fontSize: 22,
    lineHeight: 25,
    fontFamily: 'Figtree-Bold',
  },
  disabledDropdown: {
    backgroundColor: '#E0E0E0', // 비활성화된 드롭다운에 회색 배경
    borderColor: '#9E9E9E',
  },
  disabledDropdownText: {
    color: '#9E9E9E', // 비활성화된 드롭다운의 텍스트 색상
  },
  labelBirth: {
    fontSize: normalize(16),
    lineHeight: normalize(19),
    color: '#2F3637',
    marginBottom: normalize(6),
    fontFamily: 'Figtree-Regular',
  },
  focusedBirthInput: {
    borderBottomColor: 'black',
  },
  stateDropdown: { marginTop: 0 },
  stateDropdownPicker: {
    borderBottomWidth: 1,
    borderColor: '#9CABAD',
    paddingHorizontal: 15,
    backgroundColor: 'white',
    marginBottom: 20,
    zIndex: 6000,
    elevation: 6000,
    height: 48,
  },
});

export default EditProfileScreen;
