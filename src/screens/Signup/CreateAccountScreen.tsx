// 회원가입 화면 - 이메일과 비밀번호를 입력받아 계정을 생성하는 컴포넌트
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  AppState,
  AppStateStatus,
  Dimensions,
  PixelRatio,
  BackHandler,
  ActivityIndicator,
  Vibration,
  NativeModules,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppNavigation, Routes } from '../../libs/navigation';
import { useLanguage } from '../../contexts/LanguageContext';
import { useUserContext } from '../../contexts/UserContext';
import { signupAndSendVerification, authInstance, deleteUserAccount, login } from '../../../Firebase';
import axios from 'axios';
import { APP_IP, APP_PORT } from '../../../App';
import CreateAccountExitModal from './CreateAccountExitModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 390;

// 화면 크기에 따른 폰트 사이즈 조정 함수
function normalize(size: number) {
  return Math.round(PixelRatio.roundToNearestPixel(size * scale));
}

// 진행 상태 표시 바 컴포넌트
const ProgressBar: React.FC<{ progress: number }> = ({ progress }) => {
  const steps = 2;
  const activeSteps = Math.round(progress * steps);

  return (
    <View style={styles.progressBarWrapper}>
      {[...Array(steps)].map((_, index) => (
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

const CreateAccountScreen: React.FC = () => {
  const { navigation } = useAppNavigation();
  const { language } = useLanguage();
  const { userInfo, setUserInfo } = useUserContext();

  const [email, setEmail] = useState<string>(userInfo.email);
  const [password, setPassword] = useState<string>(userInfo.password || '');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
  const [isNextEnabled, setIsNextEnabled] = useState<boolean>(false);
  const [emailExistsError, setEmailExistsError] = useState<string | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [navigationGuard, setNavigationGuard] = useState<boolean>(false);
  const [passwordIsValid, setPasswordIsValid] = useState<boolean>(false);
  const [exitModalVisible, setExitModalVisible] = useState(false);
  const [confirmPasswordHasError, setConfirmPasswordHasError] = useState<boolean>(false);
  const [isVerificationCompleted, setIsVerificationCompleted] = useState<boolean>(false);

  const [isPasswordVisible, setIsPasswordVisible] = useState<boolean>(false);
  const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState<boolean>(false);
  const [refreshKey, setRefreshKey] = useState<number>(0);

  const [doPasswordsMatch, setDoPasswordsMatch] = useState<boolean>(false);
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);

  const [isLoading, setIsLoading] = useState<boolean>(false);

  const [emailBorderColor, setEmailBorderColor] = useState('#d3d3d3');
  const [passwordBorderColor, setPasswordBorderColor] = useState('#d3d3d3');

  const [canNavigate, setCanNavigate] = useState<boolean>(false);
  const [shouldNavigateToProfile, setShouldNavigateToProfile] = useState(false);

  useEffect(() => {
    if (shouldNavigateToProfile && canNavigate) {
      console.log('CreateAccountScreen: Navigating to SetProfile');
      navigation.navigate(Routes.SetProfile, { from: 'CreateAccount' });
      setShouldNavigateToProfile(false);
    }
  }, [shouldNavigateToProfile, canNavigate, navigation]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      console.log(`CreateAccountScreen: beforeRemove event - canNavigate: ${canNavigate}, exitModalVisible: ${exitModalVisible}`);
      if (!canNavigate && !exitModalVisible) {
        console.log('CreateAccountScreen: Preventing navigation and showing modal');
        e.preventDefault();
        setExitModalVisible(true);
      } else {
        console.log('CreateAccountScreen: Navigation allowed');
      }
    });

    return unsubscribe;
  }, [canNavigate, exitModalVisible, navigation]); 

  useEffect(() => {
    const onBackPress = () => {
      if (!exitModalVisible) {
        setExitModalVisible(true);
      }
      return true;
    };
  
    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [exitModalVisible]);

  useEffect(() => {
    const clearStoredEmailOnPageLoad = async () => {
      setEmail('');
      setPassword('');
      setConfirmPassword('');
    };
  
    clearStoredEmailOnPageLoad();
  }, []);

  useEffect(() => {
    if (isVerifying) {
      setNavigationGuard(true);
    } else {
      setNavigationGuard(false);
    }
  }, [isVerifying]);  

  // 이메일 유효성 검증 함수 - 이메일 형식이 올바른지 확인
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    return emailRegex.test(email);
  };

  // 비밀번호 유효성 검증 함수 - 8-15자, 대소문자, 숫자, 특수문자 포함 확인
  const validatePassword = (password: string): boolean => {
    let errorParts = [];
  
    // 길이 확인 (8-15자)
    if (password.length < 8 || password.length > 15) {
      errorParts.push(language === 'en' ? '8-15 characters' : language === 'es' ? 'entre 8 y 15 caracteres' : language === 'ko' ? '8-15자' : '8-15文字');
    }
  
    // 대문자 포함 확인
    if (!/[A-Z]/.test(password)) {
      errorParts.push(language === 'en' ? 'one uppercase letter' : language === 'es' ? 'una letra mayúscula' : language === 'ko' ? '대문자 1개' : '大文字1つ');
    }
  
    // 소문자 포함 확인
    if (!/[a-z]/.test(password)) {
      errorParts.push(language === 'en' ? 'one lowercase letter' : language === 'es' ? 'una letra minúscula' : language === 'ko' ? '소문자 1개' : '小文字1つ');
    }
  
    // 숫자 포함 확인
    if (!/\d/.test(password)) {
      errorParts.push(language === 'en' ? 'one number' : language === 'es' ? 'un número' : language === 'ko' ? '숫자 1개' : '数字1つ');
    }
  
    // 특수문자 포함 확인
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errorParts.push(language === 'en' ? 'one special character' : language === 'es' ? 'un carácter especial' : language === 'ko' ? '특수문자 1개' : '特殊文字1つ');
    }
  
    // 유효성 검사 실패 시 에러 메시지 설정
    setPasswordIsValid(errorParts.length === 0);

    return errorParts.length === 0;
  };

  useEffect(() => {
    if (isEmailVerified && passwordIsValid) {
      setPasswordBorderColor('#01B6CD');  // 이메일 인증 후에도 비밀번호가 유효하면 즉시 파란색으로 변경
    }
  }, [isEmailVerified, passwordIsValid]);

  useEffect(() => {
    setIsNextEnabled(isEmailVerified && doPasswordsMatch);
  }, [isEmailVerified, doPasswordsMatch]);

  const checkRingerModeAndVibrate = async () => {
    if (Platform.OS === 'android') {
      try {
        const { AudioManager } = NativeModules;
        const ringerMode = await AudioManager.getRingerMode();
  
        if (ringerMode === 'normal' || ringerMode === 'vibrate') {
          Vibration.vibrate(500);
        }
      } catch (error) {
        console.error('Error getting ringer mode:', error);
      }
    } else {
      Vibration.vibrate(500);
    }
  };


  const handleDiscard = () => {
    setExitModalVisible(false);
    BackHandler.exitApp = () => false;
    setCanNavigate(true);
    navigation.navigate(Routes.LoginDetail, {});
  };
  
  const handleKeepEditing = () => {
    setExitModalVisible(false);
  };

  const checkEmailVerification = async (email: string): Promise<boolean> => {
    try {
      const response = await axios.post(
        `http://${APP_IP}:${APP_PORT}/api/check-email-verification`,
        { email },
        { headers: { 'Content-Type': 'application/json' } }
      );
  
      if (response.data.success && response.data.emailVerified) {
        console.log("Email is verified!");
        setIsEmailVerified(true);
        setEmailError(
          language === 'en'
            ? 'Email verified successfully!'
            : language === 'es'
            ? '¡Correo electrónico verificado con éxito!'
            : '이메일 인증이 완료되었습니다!'
        );
        return true; // 인증 성공
      } else {
        console.log("Email is not verified yet.");
        return false;
      }
    } catch (error) {
      console.error("Error checking email verification status:", error);
      return false;
    }
  };
  
  const startVerificationCheck = () => {
    let isVerifiedLocally = false;
  
    const intervalId = setInterval(async () => {
      const emailVerified = await checkEmailVerification(email);
  
      if (emailVerified) {
        isVerifiedLocally = true;
        clearInterval(intervalId);
      }
    }, 1000);
  };
  
  const handleSignupAndVerification = async () => {
    setIsLoading(true);
    setIsVerifying(true);
  
    try {
      const trimmedEmail = email.trim();
  
      if (!trimmedEmail) {
        setEmailError(
          language === 'en'
            ? 'Email Address is required'
            : language === 'es'
            ? 'Se requiere la dirección de correo electrónico'
            : '이메일 주소를 입력해주세요'
        );
        checkRingerModeAndVibrate();
        setIsLoading(false);
        setIsVerifying(false);
        return;
      }
  
      if (!validateEmail(trimmedEmail)) {
        setEmailError(
          language === 'en'
            ? 'Please enter a valid email address'
            : language === 'es'
            ? 'Por favor, ingrese una dirección de correo electrónico válida'
            : language === 'jp'
            ? '有効なメールアドレスを入力してください'
            : '유효한 이메일 주소를 입릉해주세요'
        );
        setIsLoading(false);
        setIsVerifying(false);
        return;
      }
  
      // 1단계: SocialLogin API를 사용하여 사용자 존재 여부 확인
      const checkUserResponse = await axios.post(
        `http://${APP_IP}:${APP_PORT}/SocialLogin`,
        { email: trimmedEmail },
        { headers: { 'Content-Type': 'application/json' } }
      );
  
      if (checkUserResponse.data.success) {
        setEmailError(
          language === 'en'
            ? 'The email you entered is already registered'
            : language === 'es'
            ? 'El correo electrónico que ingresó ya está registrado'
            : '이미 등록된 이메일 주소입니다'
        );
        checkRingerModeAndVibrate();
        setIsLoading(false);
        setIsVerifying(false);
        return;
      }
  
      console.log('SocialLogin 결과: ', checkUserResponse.data.success);
  
      // 2단계: firebaseUserDelete API를 사용하여 기존 미인증 사용자 삭제 시도
      try {
        const deleteUserResponse = await axios.post(
          `http://${APP_IP}:${APP_PORT}/firebaseUserDelete`,
          { email: trimmedEmail },
          { headers: { 'Content-Type': 'application/json' } }
        );
  
        if (deleteUserResponse.data.success) {
          console.log('firebaseUserDelete 결과: 사용자 삭제 성공');
        } else {
          console.log('firebaseUserDelete 결과: 삭제할 사용자 없음. 계속 진행');
        }
      } catch (deleteError: any) {
        console.warn('firebaseUserDelete 중 오류 발생. 무시하고 계속 진행:', deleteError?.message || deleteError);
      }
  
      // 3단계: userEmailVerification API 호출하여 이메일 인증 링크 전송
      const verificationResponse = await axios.post(
        `http://${APP_IP}:${APP_PORT}/userEmailVerification`,
        { email: trimmedEmail },
        { headers: { 'Content-Type': 'application/json' } }
      );
  
      console.log('userEmailVerification 결과: ', verificationResponse.data);
  
      if (verificationResponse.data.success) {
        setEmailError(
          language === 'en'
            ? "Please check your inbox to verify your email address.\nIf you don't see the email, be sure to check your spam or junk folder"
            : language === 'es'
            ? 'Por favor revise su bandeja de entrada de correo electrónico y verifique su dirección de correo electrónico. Si no ha recibido el correo de verificación, revise también su bandeja de entrada, incluyendo las carpetas de correo no deseado o spam.'
            : language === 'jp'
            ? '受信ボックスを確認してメールアドレスを確認してください。\nメールが届かない場合は、迷惑メールフォルダもご確認ください'
            : '이메일 받은 편지함을 확인하고 이메일 주소를 인증해주세요. 인증 이메일을 받지 못하셨다면, 스팸 메일함이나 정크 메일함도 확인해보세요.'
        );
        setEmailBorderColor('#00C823');

        startVerificationCheck();
        
      } else {
        setEmailError(
          language === 'en'
            ? 'Failed to send verification email.'
            : language === 'es'
            ? 'Error al enviar el correo de verificación.'
            : '이메일 인증 이메일 전송 실패'
        );
      }
    } catch (error: any) {
      console.error('회원가입 및 인증 실패:', error);
      if (error?.response) {
        console.error('서버 오류 응답:', error.response.data);
      }
      setEmailError(
        language === 'en'
          ? 'An error occurred during the verification process.'
          : language === 'es'
          ? 'Ocurrió un error durante el proceso de verificación.'
          : '인증 과정에서 오류가 발생했습니다.'
      );
    } finally {
      setIsLoading(false);
      setIsVerifying(false);
    }
  };  

// 이메일 입력 변경 처리 함수 - 실시간 유효성 검증 및 기존 사용자 정리
const handleEmailChange = async (text: string) => {
  // 이메일 값을 업데이트
  setEmail(text);

  // 이메일 관련 에러를 초기화
  setEmailError(null);
  setEmailExistsError(null);

  // 이메일 형식을 확인 - 실시간 유효성 검증
  if (text.length > 0) {
      const isEmailValid = validateEmail(text);
      if (!isEmailValid) {
          setEmailError(
            language === 'en'
              ? 'Please enter a valid email address'
              : language === 'es'
              ? 'Por favor, ingrese una dirección de correo electrónico válida'
              : language === 'jp'
              ? '有効なメールアドレスを入力してください'
              : '유효한 이메일 주소를 입력해주세요'
          );
      } else {
          setEmailError(null); // 이메일 형식이 맞으면 에러 제거
      }
  } else {
      setEmailError(null); // 이메일이 비어있으면 에러 제거
  }

  // 이메일이 수정되거나 삭제된 경우 기존 미인증 유저를 Firebase에서 삭제
  if (isEmailVerified || emailError === 'Please check your email.' || emailError === 'Por favor verifique su correo electrónico.' || emailError === '이메일을 확인해주세요.') {
      try {
          const storedEmail = await AsyncStorage.getItem('storedEmail');
          if (storedEmail && storedEmail !== text) {
              await login({ email: storedEmail, password: 'Password1234!' });
              await deleteUserAccount();
              await AsyncStorage.removeItem('storedEmail');
              await AsyncStorage.removeItem('storedPassword');
              console.log('기존 유저 삭제 완료');
          }
          setIsEmailVerified(false); // 이메일 인증 상태 해제
          setIsNextEnabled(false); // 다음 버튼 비활성화
      } catch (error) {
          console.error('이메일 변경 시 사용자 삭제 실패:', error);
      }
  }
};

  // 이메일 입력 필드 포커스 시 처리 - 에러 메시지 초기화 및 유효성 재검증
  const handleEmailFocus = () => {
    setEmailError(null);
    setEmailExistsError(null);

    if (email.length > 0) {
      const isEmailValid = validateEmail(email);
      if (!isEmailValid) {
        setEmailError(
          language === 'en'
            ? 'Please enter a valid email address'
            : language === 'es'
            ? 'Por favor, ingrese una dirección de correo electrónico válida'
            : language === 'jp'
            ? '有効なメールアドレスを入力してください'
            : '유효한 이메일 주소를 입력해주세요'
        );
      } else {
        setEmailError(null); // 이메일 형식이 맞으면 오류 메시지 제거
      }
    }
  };

  // 페이지 로드 시 이메일 에러 메시지 초기화
  useEffect(() => {
    // 페이지가 로드되면 emailError와 관련된 메시지를 초기화
    setEmailError(null);
    setEmailExistsError(null);
  }, []);  // 빈 배열을 사용해 처음 로드될 때만 실행되도록 설정

  // 다음 버튼 클릭 처리 - 프로필 설정 화면으로 이동
  const handleNext = async () => {
    if (isEmailVerified && doPasswordsMatch) {
      try {
        // Firebase에서 기존 미인증 사용자 삭제 (중복 방지)
        await axios.post(
          `http://${APP_IP}:${APP_PORT}/firebaseUserDelete`,
          { email },
          { headers: { 'Content-Type': 'application/json' } }
        );
        console.log('Firebase 사용자 삭제 성공 또는 무시');
      } catch (error) {
        console.warn('사용자 삭제 실패: 무시하고 진행', error);
      } finally {
        // UserContext에 이메일과 비밀번호 저장
        setUserInfo({ ...userInfo, email, password });

        // 네비게이션 허용 플래그 설정
        console.log('CreateAccountScreen: 프로필 설정 화면으로 이동');
        setCanNavigate(true);
        setShouldNavigateToProfile(true); // useEffect를 통해 네비게이션 하도록 설정
      }
    }
  };
  
  // Next 버튼 활성화 조건 설정 - 이메일 인증 완료 & 비밀번호 일치 시 활성화
  useEffect(() => {
    setIsNextEnabled(isEmailVerified && doPasswordsMatch);
  }, [isEmailVerified, doPasswordsMatch]);
  
  
  // 비밀번호 표시/숨김 토글 함수
  const togglePasswordVisibility = () => {
    setIsPasswordVisible(!isPasswordVisible);
  };

  // 비밀번호 확인 필드 표시/숨김 토글 함수
  const toggleConfirmPasswordVisibility = () => {
    setIsConfirmPasswordVisible(!isConfirmPasswordVisible);
  };

  // 비밀번호 입력 변경 처리 함수 - 실시간 유효성 검증 및 UI 업데이트
  const handlePasswordChange = async (text: string) => {
    setPassword(text);
  
    const isValid = validatePassword(text);
    const passwordsMatch = text === confirmPassword;
  
    // 비밀번호 유효성과 확인 비밀번호 일치 여부에 따라 Next 버튼 상태를 업데이트
    setPasswordIsValid(isValid);
    setDoPasswordsMatch(passwordsMatch);
  
    // 테두리 색상 설정: 기본(회색), 유효(파란색), 무효(빨간색)
    if (text.length === 0) {
      setPasswordBorderColor('#d3d3d3'); // 기본 회색
    } else if (isValid) {
      setPasswordBorderColor('#01B6CD'); // 유효한 비밀번호는 파란색
    } else {
      setPasswordBorderColor('red'); // 유효하지 않은 비밀번호는 빨간색
    }
  
    // 비밀번호 규칙 위반 시 에러 메시지 표시
    if (text.length > 0) {
      if (isValid) {
        setPasswordError(null);
      } else {
        setPasswordError(
          language === 'en'
            ? 'Password must be 8-15 characters and include uppercase, lowercase, number, and special character.'
            : language === 'es'
            ? 'La contraseña debe tener entre 8 y 15 caracteres e incluir mayúsculas, minúsculas, números y caracteres especiales.'
            : language === 'ko'
            ? '비밀번호는 8-15자의 대문자, 소문자, 숫자, 특수문자를 포함해야 합니다.'
            : 'パスワードは8～15文字で、大文字、小文字、数字、特殊文字を含む必要があります'
        );
      }
    } else {
      setPasswordError(null); // 입력값이 없으면 에러 메시지 초기화
    }
  
    if (confirmPassword.length > 0) {
      if (text === confirmPassword) {
        setConfirmPasswordError(null);
        setDoPasswordsMatch(true);
      } else {
        setConfirmPasswordError(language === 'en' ? 'Passwords do not match' : language === 'es' ? 'Las contraseñas no coinciden' : language === 'ko' ? '비밀번호가 일치하지 않습니다' : 'パスワードが一致しません');
        setDoPasswordsMatch(false);
      }
    }
  
    setIsNextEnabled(isEmailVerified && isValid && text === confirmPassword);
  };  

  // 비밀번호 확인 입력 처리 함수 - 비밀번호 일치 여부 확인
  const handleConfirmPasswordChange = async (text: string) => {
    setConfirmPassword(text);

    const passwordsMatch = text === password;
    setIsNextEnabled(isEmailVerified && validatePassword(password) && passwordsMatch);

    if (passwordsMatch) {
      setConfirmPasswordError(null);
    } else {
      setConfirmPasswordError(language === 'en' ? 'Passwords do not match' : 'Las contraseñas no coinciden');
    }
    
    if (text.length > 1 && password !== text && !confirmPasswordHasError) {
      setConfirmPasswordHasError(true);
    }
  
    if (text.length > 0) {
      if (password === text) {
        setConfirmPasswordError(null);
        setDoPasswordsMatch(true);
        setConfirmPasswordHasError(false);
      } else {
        setConfirmPasswordError(language === 'en' ? 'Passwords do not match' : language === 'es' ? 'Las contraseñas no coinciden' : language === 'ko' ? '비밀번호가 일치하지 않습니다' : 'パスワードが一致しません');
        setDoPasswordsMatch(false);
        setConfirmPasswordHasError(true);
      }
    } else {
      setConfirmPasswordError(null);
      setDoPasswordsMatch(false);
      setConfirmPasswordHasError(false);
    }
  
    const isPasswordValid = validatePassword(password);
    setIsNextEnabled(isEmailVerified && isPasswordValid && password === text);
  };
  

  // 입력 필드 포커스 해제 시 처리 - 비어있는 필드의 에러 메시지 제거
  const handleBlur = (field: 'password' | 'confirmPassword') => {
    if (field === 'password' && !password) {
      setPasswordError(null);
    }
    if (field === 'confirmPassword' && !confirmPassword) {
      setConfirmPasswordError(null);
    }
  };

  // 다국어 텍스트 설정 - 영어, 스페인어, 한국어, 일본어 지원
  const currentTexts = {
    en: {
      createAccount: 'Create Account',
      signUpToContinue: 'Enter your email address to sign up',
      emailPlaceholder: 'Email',
      passwordPlaceholder: 'Password',
      confirmPasswordPlaceholder: 'Confirm Password',
      verification: 'Verification',
      verified: 'Verified',
      invalidEmail: 'Please enter a valid email address',
      passwordsDoNotMatch: 'Passwords not match',
      nextButton: 'Next',
      emailInstruction: 'After enter you email address,\nplease click the verification button',
      enterActiveEmail: 'Please enter active email address',
    },
    es: {
      createAccount: 'Crear Cuenta',
      signUpToContinue: 'Ingrese su dirección de correo electrónico para registrarse',
      emailPlaceholder: 'Correo electrónico',
      passwordPlaceholder: 'Contraseña',
      confirmPasswordPlaceholder: 'Confirmar Contraseña',
      verification: 'Verificación',
      verified: 'Verificado',
      invalidEmail: 'Por favor, introduce una dirección de correo electrónico válida',
      passwordsDoNotMatch: 'Contraseñas no coinciden',
      nextButton: 'Siguiente',
      emailInstruction: 'Después de ingresar su correo electrónico,\nverifique su bandeja de entrada para la verificación',
      enterActiveEmail: 'Por favor ingrese una dirección de correo electrónico activa',
    },
    ko: {
      createAccount: '계정 만들기',
      signUpToContinue: '회원가입을 위해 이메일을 입력해주세요',
      emailPlaceholder: '이메일',
      passwordPlaceholder: '비밀번호',
      confirmPasswordPlaceholder: '비밀번호 확인',
      verification: '인증',
      verified: '인증됨',
      invalidEmail: '유효한 이메일 주소를 입력해주세요',
      passwordsDoNotMatch: '비밀번호가 일치하지 않습니다',
      nextButton: '다음',
      emailInstruction: '이메일 주소를 입력한 후,\n인증 메일을 받은 편지함에서 확인해주세요',
      enterActiveEmail: '실제로 사용하는 이메일 주소를 입력해주세요',
    },
    jp: {
      createAccount: 'アカウント作成',
      signUpToContinue: 'サインアップするにはメールアドレスを入力してください',
      emailPlaceholder: 'メールアドレス',
      passwordPlaceholder: 'パスワード',
      confirmPasswordPlaceholder: 'パスワード確認',
      verification: '確認',
      verified: '確認済み',
      invalidEmail: '有効なメールアドレスを入力してください',
      passwordsDoNotMatch: 'パスワードが一致しません',
      nextButton: '次へ',
      emailInstruction: 'メールアドレスを入力後、\n受信ボックスで確認メールをご確認ください',
      enterActiveEmail: '有効なメールアドレスを入力してください',
    }
  }[language];

  // 메인 렌더링 - 회원가입 화면 UI 구성
  return (
    <KeyboardAvoidingView
      key={refreshKey}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 84}
    >
      {/* 진행 상태 바 (1/3 단계) */}
      <View style={styles.progressBarWrapper}>
        <ProgressBar progress={1 / 3} />
      </View>
      <ScrollView contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps='handled'
        >
        <View style={styles.innerContainer}>
          {/* 타이틀 및 서브타이틀 */}
          <Text style={styles.title}>{currentTexts.createAccount}</Text>
          <Text style={styles.subtitle}>{currentTexts.signUpToContinue}</Text>
            {/* 이메일 입력 필드 - 상태에 따라 테두리 색상 변경 */}
            <View
              style={[
                styles.inputContainer,
                email
                  ? (isEmailVerified
                      ? styles.validInputContainer  // 인증 완료: 파란색
                      : emailError
                      ? (emailError === "Please check your inbox to verify your email address.\nIf you don't see the email, be sure to check your spam or junk folder" ||
                        emailError === 'Por favor revise su bandeja de entrada de correo electrónico y verifique su dirección de correo electrónico. Si no ha recibido el correo de verificación, revise también su bandeja de entrada, incluyendo las carpetas de correo no deseado o spam.' ||
                        emailError === '이메일 받은 편지함을 확인하고 이메일 주소를 인증해주세요. 인증 이메일을 받지 못하셨다면, 스팸 메일함이나 정크 메일함도 확인해보세요.' ||
                        emailError === '受信ボックスを確認してメールアドレスを確認してください。\nメールが届かない場合は、迷惑メールフォルダもご確認ください')
                        ? styles.greenInputContainer  // 인증 진행 중: 초록색
                        : styles.invalidInputContainer  // 에러: 빨간색
                      : styles.blackInputContainer)  // 입력됨: 검정색
                  : emailError
                  ? styles.invalidInputContainer  // 에러: 빨간색
                  : styles.grayInputContainer,  // 기본: 회색
              ]}
            >
            <Image
              source={email.length > 0 ? require('../../assets/email_icon_active.png') : require('../../assets/email_icon.png')}
              style={styles.inputIcon}
            />
            <TextInput
                style={[
                  styles.input,
                  {
                    color: '#000', // 텍스트 색상: 검정
                  },
                ]}
              onChangeText={handleEmailChange}
              value={email}
              placeholder={currentTexts.emailPlaceholder}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor="#aaaaaa"
              editable={!isLoading && !isVerifying}
              underlineColorAndroid="transparent"
              onFocus={() => {
                handleEmailFocus
              }}
            />
            {/* 이메일 지우기 버튼 */}
            {email.length > 0 && !isLoading && (
              <TouchableOpacity onPress={() => {
              setEmail('');
              setEmailError(null); // 에러 메시지 초기화
              setEmailExistsError(null); // 이메일 존재 에러 초기화
              setIsEmailVerified(false); // 이메일 인증 상태를 초기화
              setIsNextEnabled(false); // 다음 버튼을 비활성화
              }} disabled={isVerifying}>
                <Image source={require('../../assets/clear_icon.png')} style={styles.clearIcon} />
              </TouchableOpacity>
            )}
          </View>

          {/* 이메일 인증 상태 메시지 표시 영역 */}
          <View style={styles.emailInstructionContainer}>
        <View style={styles.emailInstructionTextWrapper}>
          {isEmailVerified ? (
            // 인증 완료 메시지
            <Text style={[styles.completedText, { color: '#01B6CD' }]}>
              {language === 'en' ? 'Email Authentication Completed' : 
              language === 'es' ? 'Verificación de correo completada' :
              language === 'ko' ? '이메일 인증완료' :
              'メール認証完了'}
            </Text>
          ) : emailError ? (
            <Text
              style={[
                emailError === "Please check your inbox to verify your email address.\nIf you don't see the email, be sure to check your spam or junk folder" || 
                emailError === 'Por favor revise su bandeja de entrada de correo electrónico y verifique su dirección de correo electrónico. Si no ha recibido el correo de verificación, revise también su bandeja de entrada, incluyendo las carpetas de correo no deseado o spam.'  || 
                emailError === '이메일 받은 편지함을 확인하고 이메일 주소를 인증해주세요. 인증 이메일을 받지 못하셨다면, 스팸 메일함이나 정크 메일함도 확인해보세요.' ||
                emailError === '受信ボックスを確認してメールアドレスを確認してください。\nメールが届かない場合は、迷惑メールフォルダもご確認ください'
                  ? styles.verificationText
                  : styles.errorText,
              ]}
            >
              {emailError}
            </Text>
          ) : (
            <Text style={styles.emailInstructionText}>
              {currentTexts.emailInstruction}
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.emailInstructionButton,
            isEmailVerified && styles.verifiedButton,
          ]}
          onPress={isEmailVerified ? undefined : handleSignupAndVerification}
          disabled={isEmailVerified || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#01B6CD" />
          ) : (
            <Text
              style={[
                styles.emailInstructionButtonText,
                isEmailVerified && styles.verifiedButtonText,
              ]}
            >
              {isEmailVerified ? currentTexts.verified : currentTexts.verification}
            </Text>
          )}
        </TouchableOpacity>
      </View>
      
        <View style={[
  styles.inputContainer,
  { borderBottomColor: passwordBorderColor }, // 비밀번호 유효성에 따른 테두리 색상
]}>
  <Image
    source={password.length > 0 ? require('../../assets/password_icon_active.png') : require('../../assets/password_icon.png')}
    style={styles.inputIcon}
  />
  <TextInput
    style={[
      styles.input,
      {
        color: passwordError
          ? 'red'
          : passwordIsValid
          ? '#01B6CD'
          : '',
      }
    ]}
    onChangeText={handlePasswordChange}
    value={password}
    placeholder={currentTexts.passwordPlaceholder}
    secureTextEntry={!isPasswordVisible}
    autoCapitalize="none"
    placeholderTextColor="#aaaaaa"
    underlineColorAndroid="transparent"
    onBlur={() => handleBlur('password')}
  />
  {password.length > 0 && (
    <TouchableOpacity onPress={togglePasswordVisibility}>
      <Image
        source={
          isPasswordVisible
            ? require('../../assets/show_password_icon.png')
            : require('../../assets/hide_password_icon.png')
        }
        style={styles.visibilityIcon}
      />
    </TouchableOpacity>
  )}
</View>

          {password.length === 0 && (
          <Text style={{ color: '#6B7677', fontFamily: 'Figtree-Regular', fontSize: normalize(12), lineHeight: normalize(16) }}>
              {language === 'en'
            ? 'Password must be 8-15 characters and include uppercase, lowercase, number, and special character.'
            : language === 'es'
            ? 'La contraseña debe tener entre 8 y 15 caracteres e incluir mayúsculas, minúsculas, números y caracteres especiales.'
            : language === 'ko'
            ? '비밀번호는 8-15자의 대문자, 소문자, 숫자, 특수문자를 포함해야 합니다.'
            : 'パスワードは8～15文字で、大文字、小文字、数字、特殊文字を含む必要があります'}
            </Text>
          )}
          {password.length > 0 && passwordError && (
            <Text style={styles.errorText}>{passwordError}</Text>
          )}

          {password.length > 1 && !passwordError && (
            <Text style={{ color: '#01B6CD', fontFamily: 'Figtree-Regular', fontSize: normalize(12), lineHeight: normalize(16) }}>
              {language === 'en' ? 'Correct password' :
              language === 'es' ? 'Contraseña correcta' :
              language === 'ko' ? '올바른 비밀번호입니다' :
              '正しいパスワードです'}
            </Text>
          )}

    <View style={[
      styles.inputContainer,
      {
        borderBottomColor: 
          confirmPassword.length > 0
            ? (doPasswordsMatch ? '#01B6CD' : 'red')
            : '#d3d3d3',
      }
    ]}>
      <Image
        source={confirmPassword.length > 0 ? require('../../assets/password_icon_active.png') : require('../../assets/password_icon.png')}
        style={styles.inputIcon}
      />
      <TextInput
        style={[
          styles.input,
          {
            color: confirmPasswordError
              ? 'red'
              : doPasswordsMatch
              ? '#01B6CD'
              : '#000',
            
          }
        ]}
        onChangeText={handleConfirmPasswordChange}
        value={confirmPassword}
        placeholder={currentTexts.confirmPasswordPlaceholder}
        secureTextEntry={!isConfirmPasswordVisible}
        autoCapitalize="none"
        placeholderTextColor="#aaaaaa"
        underlineColorAndroid="transparent"
        onBlur={() => handleBlur('confirmPassword')}
      />
      {confirmPassword.length > 0 && (
        <TouchableOpacity onPress={toggleConfirmPasswordVisibility}>
          <Image
            source={
              isConfirmPasswordVisible
                ? require('../../assets/show_password_icon.png')
                : require('../../assets/hide_password_icon.png')
            }
            style={styles.visibilityIcon}
          />
        </TouchableOpacity>
      )}
    </View>

      {confirmPassword.length > 0 && (
        <Text style={{ color: doPasswordsMatch ? '#01B6CD' : 'red', marginBottom: normalize(10), fontFamily: 'Figtree-Regular', fontSize: normalize(12), lineHeight: normalize(16) }}>
          {doPasswordsMatch
            ? (language === 'en' ? 'Correct password' :
              language === 'es' ? 'Contraseña correcta' :
              language === 'ko' ? '올바른 비밀번호입니다' :
              '正しいパスワードです')
            : (language === 'en' ? 'Passwords not match' :
              language === 'es' ? 'contraseñas no coinciden' :
              language === 'ko' ? '비밀번호가 일치하지 않습니다' :
              'パスワードが一致しません')}
        </Text>
          )}

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[
                styles.button,
                styles.nextButton,
                !isNextEnabled && styles.disabledButton, // 활성화 여부에 따라 스타일 변경
              ]}
              onPress={handleNext}
              disabled={!isNextEnabled} // 활성화 조건
            >
              <Text style={styles.buttonText}>{currentTexts.nextButton}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
      <CreateAccountExitModal
        visible={exitModalVisible}
        onDiscard={handleDiscard}
        onKeep={handleKeepEditing}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  progressBarWrapper: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: normalize(7),
  },
  progressImage: {
    width: normalize(64),
    height: normalize(8),
    marginHorizontal: normalize(10),
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: normalize(20),
  },
  innerContainer: {
    flex: 1,
  },
  title: {
    marginTop: normalize(16),
    fontSize: normalize(38),
    lineHeight: normalize(44),
    fontFamily: 'Figtree-Regular',
    color: '#2F3637',
    marginLeft: normalize(4),
  },
  subtitle: {
    fontSize: normalize(14),
    lineHeight: normalize(18),
    fontFamily: 'Corbel Regular',
    color: '#2F3637',
    padding: normalize(5),
    marginLeft: normalize(5),
    marginBottom: normalize(62),
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: normalize(5 / 3),
    borderBottomColor: '#d3d3d3',
    backgroundColor: 'white',
    marginBottom: normalize(9),
  },
  invalidInputContainer: {
    borderBottomColor: 'red',
  },
  blackInputContainer: {
    borderBottomColor: 'black',
  },
  greenInputContainer: {
    borderBottomColor: '#00C823',
  },
  validInputContainer: {
    borderBottomColor: '#01B6CD',
  },
  inputIcon: {
    width: normalize(45),
    height: normalize(45),
  },
  input: {
    flex: 1,
    height: normalize(47),
    borderBottomWidth: 0,
    backgroundColor: 'white',
    fontSize: normalize(16),
    marginBottom: 1,
    fontFamily: 'Figtree-Regular',
  },
  clearIcon: {
    width: normalize(45),
    height: normalize(45),
    marginLeft: normalize(10),
  },
  visibilityIcon: {
    width: normalize(45),
    height: normalize(45),
  },
  buttonContainer: {
    justifyContent: 'center',
  },
  button: {
    flex: 1,
    width: normalize(342),
    height: normalize(60),
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: normalize(50),
    marginTop: normalize(130),
  },
  nextButton: {
    backgroundColor: '#01B6CD',
  },
  buttonText: {
    color: 'white',
    fontSize: normalize(22),
    fontFamily: 'Figtree-Bold',
  },
  errorText: {
    fontSize: normalize(12),
    color: 'red',
    marginBottom: normalize(10),
    fontFamily: 'Figtree-Regular',
  },
  disabledButton: {
    backgroundColor: '#9CABAD',
  },
  emailInstructionContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start', // 상단 정렬로 변경
    justifyContent: 'space-between',
    marginBottom: normalize(34),
  },
  emailInstructionTextWrapper: {
    flex: 1,
    marginRight: normalize(10), // 버튼과의 간격 설정
    paddingRight: normalize(10), // 추가 여백
  },
  emailInstructionText: {
    flex: 1,
    color: '#6B7677',
    fontSize: normalize(12),
    fontFamily: 'Figtree-Regular',
  },
  emailInstructionButton: {
    borderColor: '#01B6CD',
    borderWidth: normalize(2),
    backgroundColor: '#fff',
    borderRadius: normalize(5),
    width: normalize(82),
    height: normalize(32),
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0, // 버튼 크기 고정
  },
  verifiedButton: {
    backgroundColor: '#01B6CD',
    borderWidth: 0,
  },
  emailInstructionButtonText: {
    color: '#01B6CD',
    fontSize: normalize(12),
    lineHeight: normalize(14),
    fontFamily: 'Figtree-Regular',
  },
  verificationText: {
    color: '#00C823',
    fontSize: normalize(12),
    fontFamily: 'Figtree-Regular',
    flexShrink: 1, // 텍스트가 공간을 넘어갈 경우 줄바꿈
  },
  loadingOverlay: {
    position: 'absolute',  // 절대 위치로 설정
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',  // 수직 중앙 정렬
    alignItems: 'center',  // 수평 중앙 정렬
    backgroundColor: 'rgba(255, 255, 255, 0.5)', // 반투명 배경으로 설정
    zIndex: 999,  // 화면 위에 표시되도록 설정
  },
  completedText: {
    color: '#01B6CD', // 파란색
    fontSize: normalize(12),
    fontFamily: 'Figtree-Regular',
  },
  grayInputContainer: {
    borderBottomColor: '#d3d3d3', // 기본 회색 밑줄
  },
  verifiedButtonText: {
    color: '#fff',
    fontSize: normalize(12),
    lineHeight: normalize(14),
    fontFamily: 'Figtree-Regular',
  },
});

export default CreateAccountScreen;
