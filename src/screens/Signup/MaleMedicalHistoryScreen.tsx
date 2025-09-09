// 의료 기록 입력 화면 - 사용자의 과거 병력, 가족력, 복용약물, 알레르기 정보를 수집하는 컴포넌트
import React, { useState, useContext, useEffect, useRef } from 'react';
import { Platform, BackHandler, SafeAreaView, View, Text, TextInput, StyleSheet, Modal, FlatList, TouchableOpacity, ActivityIndicator, Image, ScrollView, Dimensions } from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import { useAppNavigation, Routes } from '../../libs/navigation';
import { useLanguage } from '../../contexts/LanguageContext';
import { UserContext, UserInfo, UserContextType } from '../../contexts/UserContext';
import axios from 'axios';
import { signup } from '../../../Firebase';
import { APP_IP, APP_PORT } from '../../../App'

// 질병 타입 정의
type Disease = {
  id: string;
  name: string;
};

type Props = {
  route: {
    params: {
      isSocialLogin: boolean;
    };
  };
};


const { width: SCREEN_WIDTH } = Dimensions.get('window');
const baseWidth = 390; // 디자인 기준 화면 너비

// 화면 크기에 따른 반응형 크기 조정 함수
const scale = (size: number) => (SCREEN_WIDTH / baseWidth) * size;

// 진행 상태 표시 바 컴포넌트 - 소셜 로그인은 2단계, 일반 회원가입은 3단계
const ProgressBar: React.FC<{ progress: number, isSocialLogin: boolean }> = ({ progress, isSocialLogin }) => {
  const totalSteps = isSocialLogin ? 2 : 3; // 소셜 로그인: 2단계, 일반: 3단계
  const activeSteps = Math.round(progress * totalSteps);

  return (
    <View style={styles.progressBarWrapper}>
      {[...Array(totalSteps)].map((_, index) => (
        <Image
          key={index}
          source={
            index < activeSteps
              ? require('../../assets/ActiveBar.png')  // 활성 상태 바 이미지
              : require('../../assets/InactiveBar.png')  // 비활성 상태 바 이미지
          }
          style={styles.progressImage}
        />
      ))}
    </View>
  );
};

// 의료 기록 화면 메인 컴포넌트 - 과거 병력, 복용약물, 부작용, 기타 정보 수집
const MaleMedicalHistoryScreen: React.FC<Props> = ({ route }) => {
  const { navigation } = useAppNavigation<Routes.MaleMedicalHistory>();
  const { language } = useLanguage();

  const userContext = useContext<UserContextType | undefined>(UserContext);
  if (!userContext) {
    throw new Error("사용자 컨텍스트가 제공되지 않음");
  }

  const { userInfo, setUserInfo } = userContext;

  const [medicalHistory, setMedicalHistory] = useState<string[]>([]);
  const [medication, setMedication] = useState<string>('');
  const [adverseDrugEffect, setAdverseDrugEffect] = useState<string>('');
  const [etc, setEtc] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [fullNamesModalVisible, setFullNamesModalVisible] = useState<boolean>(false);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<string | null>(null);
  const [scrollEnabled, setScrollEnabled] = useState<boolean>(true);
  const [dropdownMaxHeight, setDropdownMaxHeight] = useState<number>(200);
  const scrollViewRef = useRef<ScrollView>(null);
  const [dropdownZIndex, setDropdownZIndex] = useState(3000);

  // 질병 목록 - 언어별 질병명 리스트
  const diseases = {
    en: [
      { label: 'Diabetes mellitus (DM)', value: 'Diabetes mellitus (DM)' },
      { label: 'Hypertension (HT)', value: 'Hypertension (HT)' },
      { label: 'Chronic inflammatory lung disease (COPD)', value: 'Chronic inflammatory lung disease (COPD)' },
      { label: 'Heart Problem', value: 'Heart Problem' },
      { label: 'Stroke', value: 'Stroke' },
      { label: 'Chronic kidney disease (CKD)', value: 'Chronic kidney disease (CKD)' },
      { label: 'Illicit Drug', value: 'Illicit Drug' },
      { label: 'Alcohol dependence', value: 'Alcohol dependence' },
      { label: 'AIDS', value: 'AIDS' },
      { label: 'Dementia', value: 'Dementia' },
    ],
    es: [
      { label: 'Diabetes mellitus (DM)', value: 'Diabetes mellitus (DM)' },
      { label: 'Hipertensión (HT)', value: 'Hipertensión (HT)' },
      { label: 'Enfermedad pulmonar inflamatoria crónica (COPD)', value: 'Enfermedad pulmonar inflamatoria crónica (COPD)' },
      { label: 'Problema cardíaco', value: 'Problema cardíaco' },
      { label: 'Derrame cerebral', value: 'Derrame cerebral' },
      { label: 'Enfermedad renal crónica (ERC)', value: 'Enfermedad renal crónica (ERC)' },
      { label: 'Droga ilícita', value: 'Droga ilícita' },
      { label: 'Dependencia del alcohol', value: 'Dependencia del alcohol' },
      { label: 'SIDA', value: 'SIDA' },
      { label: 'Demencia', value: 'Demencia' },
    ],
    ko: [
      { label: '당뇨병 (DM)', value: '당뇨병 (DM)' },
      { label: '고혈압 (HT)', value: '고혈압 (HT)' },
      { label: '만성 폐질환 (COPD)', value: '만성 폐질환 (COPD)' },
      { label: '심장 질환', value: '심장 질환' },
      { label: '뇌졸중', value: '뇌졸중' },
      { label: '만성 신장질환 (CKD)', value: '만성 신장질환 (CKD)' },
      { label: '불법 약물', value: '불법 약물' },
      { label: '알코올 의존증', value: '알코올 의존증' },
      { label: '에이즈', value: '에이즈' },
      { label: '치매', value: '치매' },
    ],
  };

  const [items, setItems] = useState(diseases[language]);

  useEffect(() => {
    setItems(diseases[language]);
  }, [language]);

  // 드롭다운 높이 설정 - 화면 높이의 20%로 제한
  useEffect(() => {
    const screenHeight = Dimensions.get('window').height;
    setDropdownMaxHeight(screenHeight * 0.2); // 화면 높이의 20%로 설정
  }, []);

  useEffect(() => {
    const backAction = () => {
      navigation.goBack();
      return true;
    };
  
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
  
    return () => backHandler.remove();
  }, [navigation]);  

  const [focusedInput, setFocusedInput] = useState<string | null>(null);

  const handleRemoveDisease = (index: number) => {
    const removedDisease = medicalHistory[index]; // 삭제된 항목 가져오기
  
    // 선택된 질병 목록에서 해당 항목 제거
    const updatedMedicalHistory = medicalHistory.filter((_, i) => i !== index);
    setMedicalHistory(updatedMedicalHistory);
  
    // 삭제된 항목을 다시 원래의 순서대로 드롭다운 목록에 추가
    setItems((prevItems) => {
      const allDiseases = diseases[language]; // 모든 질병 리스트
      const updatedItems = [...prevItems, { label: removedDisease, value: removedDisease }];
      
      // 원래의 질병 순서에 따라 정렬
      return updatedItems.sort((a, b) => {
        const allDiseasesIndexA = allDiseases.findIndex(d => d.value === a.value);
        const allDiseasesIndexB = allDiseases.findIndex(d => d.value === b.value);
        return allDiseasesIndexA - allDiseasesIndexB;
      });
    });
  };
  

  const isSocialLogin = userInfo.isSocialLogin;

  const handleCreateAccount = async () => {
    setLoading(true);

    const updatedUserInfo: UserInfo = {
      ...userInfo,
      medication,
      adverseDrugEffect,
      etc,
      medicalHistory,
    };
    setUserInfo(updatedUserInfo);

    try {
      if (!isSocialLogin) {
        const user = await signup({
          name: `${userInfo.firstName} ${userInfo.lastName}`,
          email: userInfo.email,
          password: userInfo.password,
        });
        console.log('User signed up:', user);
      }

      await axios.post(`http://${APP_IP}:${APP_PORT}/userRegister_info1`, {
        email: updatedUserInfo.email,
        password: isSocialLogin ? '' : updatedUserInfo.password,
        firstname: updatedUserInfo.firstName,
        lastname: updatedUserInfo.lastName,
        birth: updatedUserInfo.birth,
        gender: updatedUserInfo.gender,
      }, {
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (isSocialLogin) {
        navigation.navigate(Routes.Connect);
      } else {
        navigation.navigate(Routes.CompleteSignup);
      }
    } catch (error) {
      console.error("There was an error!", error);
    } finally {
      setLoading(false);
    }
  };

  const texts = {
    en: {
      lastStep: 'Last Step',
      completeProfile: 'Please enter your profile to complete the sign up.',
      medicalHistory: 'Medical History',
      searchMedicalHistory: 'Select your chronic illnesses',
      medication: 'Medication',
      adverseDrugEffect: 'Adverse drug effect',
      enterAdverseDrugEffects: 'Enter medications with side effects',
      etc: 'ETC.',
      anyOtherInfo: 'Enter any information you wish to share with your doctor in advance',
      createAccount: 'Next',
      searchDiseases: 'Search diseases',
      cancel: 'Cancel',
      confirm: 'Confirm',
      addMedication: 'Enter your current medications',
      backToProfile: 'Back',
    },
    la: {
      lastStep: 'Último Paso',
      completeProfile: 'Quaeso intra tuae informationes ut ad signandum perficiendum.',
      medicalHistory: 'Historia Médica',
      searchMedicalHistory: 'Seleccione sus enfermedades crónicas',
      medication: 'Medicamentum',
      adverseDrugEffect: 'Effectus Adversus Medicamentorum',
      enterAdverseDrugEffects: 'Inserere effectus adversos medicamentorum',
      etc: 'Cetera',
      anyOtherInfo: 'Aliae informationes',
      createAccount: 'Siguiente',
      searchDiseases: 'Morbus Quaerere',
      cancel: 'Cancelare',
      confirm: 'Confirmare',
      addMedication: 'Add Medicamentum',
    },
    es: {
      lastStep: 'Último Paso',
      completeProfile: 'Por favor ingrese su perfil para completar el registro.',
      medicalHistory: 'Historia Médica',
      searchMedicalHistory: 'Seleccione sus enfermedades crónicas',
      medication: 'Medicación',
      adverseDrugEffect: 'Efecto Adverso del Medicamento',
      enterAdverseDrugEffects: 'Ingrese medicamentos con efectos secundarios',
      etc: 'ETC.',
      anyOtherInfo: 'Ingrese cualquier otra información que desee compartir con su médico',
      createAccount: 'Siguiente',
      searchDiseases: 'Buscar enfermedades',
      cancel: 'Cancelar',
      confirm: 'Confirmar',
      addMedication: 'Ingrese sus medicamentos actuales',
      backToProfile: 'Volver',
    },
    ko: {
      lastStep: '마지막 단계',
      completeProfile: '가입을 완료하기 위해 프로필을 입력해주세요.',
      medicalHistory: '병력',
      searchMedicalHistory: '만성 질환을 선택해주세요',
      medication: '복용 중인 약',
      adverseDrugEffect: '약물 부작용',
      enterAdverseDrugEffects: '부작용이 있는 약물을 입력해주세요',
      etc: '기타',
      anyOtherInfo: '의사와 사전에 공유하고 싶은 정보를 입력해주세요',
      createAccount: '다음',
      searchDiseases: '질병 검색',
      cancel: '취소',
      confirm: '확인',
      addMedication: '현재 복용 중인 약을 입력해주세요',
      backToProfile: '뒤로',
    }
  
  };

  const currentTexts = texts[language];

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={styles.progressBarWrapper}>
        <ProgressBar progress={isSocialLogin ? 2 / 2 : 3 / 3} isSocialLogin={isSocialLogin} />
      </View>
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={scrollEnabled}
        nestedScrollEnabled={true}
      >
        <View style={styles.container}>
        <Text style={styles.title}>
          {currentTexts.lastStep}{' '}
          <Text style={styles.optionalText}>
            {language === 'en' ? '(optional)' : 
            language === 'es' ? '(opcional)' :
            '(선택사항)'}
          </Text>
        </Text>
          <Text style={styles.subtitle}>{currentTexts.completeProfile}</Text>

          <View style={[styles.inputWrapper, {zIndex: 1000}, {elevation: 1000}]}>
            <Text style={styles.label}>{currentTexts.medicalHistory}</Text>
              <Dropdown
                style={[
                  styles.dropdownPicker,
                  focusedInput === 'medicalHistory' && styles.focusedDropdownPicker, // 포커스 시 스타일 적용
                  items.length === 0 && styles.disabledDropdownPicker,
                ]}
                itemTextStyle={{
                  color: 'black', // 리스트 텍스트 색상을 검은색으로 고정
                  fontSize: scale(16),
                  fontFamily: 'Figtree-Regular',
                }}
                containerStyle={styles.dropdownPickerContainer}
                data={items}
                labelField="label"
                valueField="value"
                placeholder={currentTexts.searchMedicalHistory}
                value={value}
                itemContainerStyle={styles.dropdownItemContainer}
                onChange={item => {
                  setMedicalHistory(prev => [...prev, item.value]);
                  setItems(prevItems => prevItems.filter(i => i.value !== item.value));
                  setValue(null);
                }}
                onFocus={() => setFocusedInput('medicalHistory')} // 포커스 시 상태 업데이트
                onBlur={() => setFocusedInput(null)} // 포커스 해제 시 상태 초기화
                selectedTextStyle={styles.dropdownSelectedText}
                placeholderStyle={styles.dropdownPlaceholderText}
                disable={items.length === 0}
              />
              {medicalHistory.length > 0 && (
                <View style={[styles.selectedDiseasesContainer, { zIndex: 1 }, {elevation: 1}]}>
                  {medicalHistory.map((disease, index) => (
                    <View key={index} style={styles.medicationItem}>
                      <Text style={styles.selectedDiseaseText}>
                        {disease.length > 6 ? `${disease.slice(0, 6)}...` : disease}
                      </Text>
                      <TouchableOpacity onPress={() => handleRemoveDisease(index)}>
                        <Image source={require('../../assets/clear_icon_big.png')} style={styles.clearIcon} />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <View style={styles.dotsIconContainer}>
                    <TouchableOpacity onPress={() => setFullNamesModalVisible(true)}>
                      <Image source={require('../../assets/dots.png')} style={styles.dotsIcon} />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
  
            <View style={[styles.inputWrapper, { zIndex: 1 }, {elevation: 1}]}>
              <Text style={styles.label}>{currentTexts.medication}</Text>
              <TextInput
                style={[styles.loginDetailInput, styles.inputWithPadding, { color: 'black' }]}
                onChangeText={setMedication}
                value={medication}
                placeholder={currentTexts.addMedication}
                onFocus={() => setFocusedInput('medication')}
                onBlur={() => setFocusedInput(null)}
                multiline={true}
                placeholderTextColor="#9CABAD"
              />
            </View>
    
            <View style={[styles.inputWrapper, { zIndex: 1 }, {elevation: 1}]}>
              <Text style={styles.label}>{currentTexts.adverseDrugEffect}</Text>
              <TextInput
                style={[styles.loginDetailInput, styles.inputWithPadding, { color: 'black' }]}
                onChangeText={setAdverseDrugEffect}
                value={adverseDrugEffect}
                placeholder={currentTexts.enterAdverseDrugEffects}
                onFocus={() => setFocusedInput('adverseDrugEffect')}
                onBlur={() => setFocusedInput(null)}
                multiline={true}
                placeholderTextColor="#9CABAD"
              />
            </View>
    
            <View style={[styles.inputWrapper, { zIndex: 1 }, {elevation: 1,}]}>
              <Text style={styles.label}>{currentTexts.etc}</Text>
              <TextInput
                style={[styles.longTextInput, styles.inputWithPadding, { color: 'black' }]} // 스타일 수정
                onChangeText={setEtc}
                value={etc}
                placeholder={currentTexts.anyOtherInfo}
                onFocus={() => setFocusedInput('etc')}
                onBlur={() => setFocusedInput(null)}
                multiline={true} // 여러 줄 입력 가능
                placeholderTextColor="#9CABAD"
              />
            </View>
            
            <TouchableOpacity style={styles.createAccountButton} onPress={handleCreateAccount}>
              <Text style={styles.createAccountButtonText}>{currentTexts.createAccount}</Text>
            </TouchableOpacity>
        </View>
      </ScrollView>
  
      {loading && (
        <Modal transparent={true} animationType="none" visible={loading}>
          <View style={styles.loadingContainer}>
            <View style={styles.loadingIndicator}>
              <ActivityIndicator size="large" color="#01B6CD" />
            </View>
          </View>
        </Modal>
      )}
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
          {language === 'en' ? 'Medical History' :
        language === 'es' ? 'Historia Médica' :
        '병력'}
        </Text>
      </View>
      <ScrollView 
        style={styles.selectedDiseasesScroll}
        contentContainerStyle={styles.scrollContentContainer}
        showsVerticalScrollIndicator={false}
      >
        {medicalHistory.map((disease, index) => (
          <View key={index} style={styles.modalSelectedDiseaseItem}>
            <Text style={styles.modalSelectedDiseaseText}>
              {disease.includes('Chronic inflammatory lung disease (COPD)') 
                ? 'Chronic inflammatory\nlung disease (COPD)' 
                : disease.includes('chronic kidney') 
                ? 'chronic kidney\ndisease (CKD)' 
                : disease}
            </Text>
            <TouchableOpacity onPress={() => handleRemoveDisease(index)}>
              <Image source={require('../../assets/clear_icon_big.png')} style={styles.clearIcon} />
            </TouchableOpacity>
          </View>
        ))}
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

    </SafeAreaView>
  );  
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollViewContent: {
    flexGrow: 1,
    paddingBottom: scale(20),
  },
  progressBarWrapper: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: scale(7),
  },
  container: {
    padding: scale(20),
  },
  progressBarContainer: {
    height: scale(6),
    backgroundColor: '#e0e0e0',
    borderRadius: scale(3),
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#01B6CD',
    borderRadius: scale(3),
  },
  title: {
    fontSize: scale(40),
    lineHeight: scale(45),
    marginBottom: scale(10),
    marginTop: scale(26),
    fontFamily: 'Figtree-Regular',
    color: 'black',
  },
  optionalText: {
    fontSize: scale(20), // (optional) 또는 (opcional) 부분에만 20 사이즈 적용
    color: 'black', // 필요시 색상도 조정 가능
  },
  subtitle: {
    fontSize: scale(14),
    lineHeight: scale(17),
    marginBottom: scale(20),
    color: '#2F3637',
    fontFamily: 'Figtree-Regular',
  },
  dropdownPicker: {
    borderWidth: scale(1),
    borderColor: '#9CABAD',
    borderRadius: scale(15),
    paddingHorizontal: scale(15),
    backgroundColor: 'white',
    marginBottom: scale(20),
    zIndex: 6000,
    elevation: 6000,
    height: scale(48),
  },
  dropdownPickerContainer: {
    borderWidth: scale(1),
    borderColor: '#d3d3d3',
    borderRadius: scale(15),
    backgroundColor: 'white',
    marginTop: -scale(2.5),
    zIndex: 6000,
    elevation: 6000,
  },
  selectedDiseasesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: -scale(20),
    marginBottom: -scale(10),
    zIndex: 1000,
  },
  dotsIcon: {
    width: scale(25),
    height: scale(25),
    marginRight: scale(10),
  },
  input: {
    borderWidth: scale(1),
    borderColor: '#d3d3d3',
    borderRadius: scale(5),
    backgroundColor: 'white',
    padding: scale(10),
    marginBottom: scale(20),
  },
  focusedInputWrapper: {
    borderColor: '#01B6CD',
  },
  focusedLoginDetailInput: {
    borderColor: '#01B6CD',
  },
  loginDetailInput: {
    borderWidth: scale(1),
    borderColor: '#9CABAD',
    borderRadius: scale(15),
    backgroundColor: 'white',
    paddingHorizontal: scale(6),
    paddingVertical: scale(3),
  },
  label: {
    fontSize: scale(16),
    lineHeight: scale(18),
    color: '#9CABAD',
    marginBottom: scale(5),
    fontFamily: 'Figtree-Regular',
    marginLeft: scale(5),
  },
  button: {
    borderWidth: scale(1),
    borderColor: '#000',
    backgroundColor: '#fff',
    padding: scale(10),
    marginBottom: scale(20),
    alignItems: 'center',
  },
  buttonText: {
    color: '#000',
  },
  modalView: {
    width: scale(300),
    height: scale(400),
    margin: scale(20),
    backgroundColor: 'white',
    borderRadius: scale(20),
    padding: 0, // Remove padding to allow header to extend full width
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: scale(2),
    },
    shadowOpacity: 0.25,
    shadowRadius: scale(4),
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
    borderWidth: scale(1),
    borderColor: '#d3d3d3',
    borderRadius: scale(5),
    backgroundColor: 'white',
    padding: scale(10),
    marginBottom: scale(20),
    width: '100%',
  },
  item: {
    padding: scale(10),
    marginVertical: scale(8),
    backgroundColor: 'white',
    borderRadius: scale(10),
  },
  selectedItem: {
    backgroundColor: 'lightgray',
  },
  itemText: {
    textAlign: 'center',
  },
  modalButton: {
    marginTop: scale(20),
    backgroundColor: '#01B6CD',
    borderRadius: scale(10),
    padding: scale(10),
    width: '100%',
  },
  modalButtonText: {
    color: 'white',
    fontWeight: 'bold',
    alignSelf: 'center',
  },
  createAccountButton: {
    backgroundColor: '#01B6CD',
    borderRadius: scale(15),
    padding: scale(15),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: scale(20),
    height: scale(60),
  },
  createAccountButtonText: {
    color: 'white',
    fontSize: scale(24),
    lineHeight: scale(28),
    fontFamily: 'Figtree-Bold',
  },
  removeItemButton: {
    color: 'black',
    fontWeight: 'bold',
    marginLeft: scale(10),
  },
  medicationItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: scale(2),
    margin: scale(5),
    borderBottomWidth: scale(1),
    borderBottomColor: 'black',
  },
  selectedDiseaseText: {
    fontSize: scale(14),
    lineHeight: scale(16),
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
    padding: scale(20),
    borderRadius: scale(10),
    alignItems: 'center',
  },
  inputWrapper: {
    marginBottom: scale(20),
    justifyContent: 'center', // 컨테이너 내에서 세로 중앙 정렬
  },
  progressImage: {
    width: scale(64),
    height: scale(8),
    marginHorizontal: scale(5),
  },
  dotsIconContainer: {
    marginLeft: 'auto',
  },
  dropdownPlaceholderText: {
    fontSize: scale(16),
    lineHeight: scale(18),
    fontFamily: 'Figtree-Regular',
    color: '#9CABAD',
  },
  dropdownSelectedText: {
    fontSize: scale(16),
    lineHeight: scale(18),
    fontFamily: 'Figtree-Regular',
    color: '#2F3637',
  },
  focusedDropdownPicker: {
    borderColor: '#01B6CD',
    borderWidth: scale(2),
  },
  longTextInput: {
    borderWidth: scale(1),
    borderColor: '#9CABAD',
    borderRadius: scale(15),
    backgroundColor: 'white',
    paddingHorizontal: scale(6),
    paddingVertical: scale(10),
    minHeight: scale(48),
  },

  inputWithPadding: {
    paddingHorizontal: scale(15),
    lineHeight: scale(17),
    fontSize: scale(16),
    fontFamily: 'Figtree-Regular',
    color: '#9CABAD',
    ...Platform.select({
      ios: {
        paddingBottom: scale(8),
        paddingTop: scale(11),
      },
    }),
  },
  selectedDiseasesScroll: {
    width: '100%',
    paddingHorizontal: scale(35),
  },
  scrollContentContainer: {
    paddingBottom: scale(10), // Add padding to account for the button
  },
  scrollBottomPadding: {
    height: 60, // Additional padding at the bottom of scroll content
  },
  selectedDiseaseItem: {
    borderBottomWidth: scale(1),
    borderBottomColor: '#E0E0E0',
    paddingVertical: scale(10),
  },
  buttonWrapper: {
    position: 'absolute',
    bottom: scale(0),
    left: scale(35),
    right: scale(35),
    backgroundColor: 'white',
  },
  backButton: {
    backgroundColor: '#01B6CD',
    paddingVertical: scale(15),
    borderRadius: scale(15),
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    marginBottom: scale(10),
    marginTop: scale(10),
  },
  backButtonText: {
    color: 'white',
    fontSize: scale(22),
    fontFamily: 'Figtree-Bold',
  },
  clearIcon: {
    width: scale(20),
    height: scale(20),
    marginLeft: scale(5),
  },
  modalSelectedDiseaseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: scale(13),
  },
  modalSelectedDiseaseText: {
    fontSize: scale(16),
    lineHeight: scale(18),
    fontFamily: 'Figtree-Regular',
    color: 'black',
  },
  modalHeader: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: scale(20),
    backgroundColor: 'white',
    borderTopLeftRadius: scale(20),
    borderTopRightRadius: scale(20),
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
    fontSize: scale(22),
    lineHeight: scale(25),
    fontFamily: 'Figtree-Regular',
    color: 'black',
  },
  disabledDropdownPicker: {
    backgroundColor: '#f0f0f0',
    borderColor: '#d3d3d3',
  },
  dropdownItemContainer: {
    borderRadius: 15,
  },
});

export default MaleMedicalHistoryScreen;
