import React, { useState, useEffect, useRef, useCallback } from 'react';
import { SafeAreaView, View, Text, Image, StyleSheet, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, TextInput, Alert, Animated, ActivityIndicator, BackHandler, ToastAndroid, Modal } from 'react-native';
import { useAppNavigation, Routes, RouteParamsUnion } from '../../libs/navigation';
import { login, googleSignIn } from '../../../Firebase';
import { useLanguage, Language } from '../../contexts/LanguageContext';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import appleAuth from '@invertase/react-native-apple-authentication';
import auth from '@react-native-firebase/auth';
import { useUserContext } from '../../contexts/UserContext';
import axios from 'axios';
import { useFocusEffect } from '@react-navigation/native';
import messaging from '@react-native-firebase/messaging';
import { logger } from '../../libs/logger';
import { authHandler } from '../../libs/auth';
import { permissionHandler } from '../../libs/permissions';
import DeviceInfo from 'react-native-device-info';
import { useRootContext } from '../../contexts/RootContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LanguageSelectorOverlay from './LanguageSelectOverlay';
import { APP_IP, APP_PORT, AUTH_PORT } from '../../../App';
import { normalize, normalizeHeight, normalizeFont } from '../Main/Clinic/ChooseClinicScreen';

type Props = {
  route?: {
    params: Extract<RouteParamsUnion, { route: Routes.LoginDetail }>['params'];
  };
};

// Main login screen component with email/password and social login options
const LoginDetailScreen: React.FC<Props> = ({ route }) => {
  const { userInfo, setUserInfo } = useUserContext();
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [isEmailFocused, setIsEmailFocused] = useState<boolean>(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState<boolean>(false);
  const { language, setLanguage } = useLanguage();
  const [isLanguageModalVisible, setIsLanguageModalVisible] = useState<boolean>(false);
  const languageSlideAnim = useRef(new Animated.Value(0)).current;
  const { sdk, setUser } = useRootContext();

  // Language modal animation
  useEffect(() => {
    if (isLanguageModalVisible) {
      Animated.timing(languageSlideAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      languageSlideAnim.setValue(0);
    }
  }, [isLanguageModalVisible, languageSlideAnim]);

  // Track back button presses for exit confirmation
  const backPressCountRef = useRef(0);
  const backPressTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { navigation } = useAppNavigation();

  const animatedValue = useRef(new Animated.Value(language === 'en' ? 0 : (language === 'es' ? 1 : (language === 'ko' ? 2 : 3)))).current;

  const [backPressCount, setBackPressCount] = useState<number>(0);

  const languageOptions: Array<{ code: Language; label: string }> = [
    { code: 'en', label: 'English' },
    { code: 'es', label: 'Español' },
    { code: 'ko', label: '한국어' },
    { code: 'jp', label: '日本語' }
  ];

  const [showLanguageOverlay, setShowLanguageOverlay] = useState(true);

  // Handle Android back button for exit confirmation
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (navigation.canGoBack()) {
          console.log('[LoginDetailScreen] Back press: Navigating to previous screen.');
          return false;
        }

        if (Platform.OS === 'android') {
          if (backPressCountRef.current === 0) {
            backPressCountRef.current = 1;

            const toastMessage = language === 'ko' ? '한 번 더 누르면 종료됩니다.'
                               : language === 'es' ? 'Presione de nuevo para salir.'
                               : language === 'jp' ? 'もう一度押すと終了します'
                               : 'Press back again to exit.';
            ToastAndroid.show(toastMessage, ToastAndroid.SHORT);

            if (backPressTimeoutRef.current) {
              clearTimeout(backPressTimeoutRef.current);
            }

            backPressTimeoutRef.current = setTimeout(() => {
              backPressCountRef.current = 0;
            }, 2000);

            return true;
          } else if (backPressCountRef.current === 1) {
            BackHandler.exitApp();
            return true;
          }
        }
        return false;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      console.log('[LoginDetailScreen] Back press handler ADDED.');

      return () => {
        subscription.remove();
        if (backPressTimeoutRef.current) {
          clearTimeout(backPressTimeoutRef.current);
          backPressTimeoutRef.current = null;
        }
        backPressCountRef.current = 0;
        console.log('[LoginDetailScreen] Back press handler REMOVED.');
      };
    }, [navigation, language])
  );

  useEffect(() => {
    const checkLanguageSelected = async () => {
      try {
        const selected = await AsyncStorage.getItem('languageSelected');
        if (selected) {
          setShowLanguageOverlay(false);
          const savedLanguage = await AsyncStorage.getItem('appLanguage');
          if (savedLanguage && ['en', 'es', 'ko', 'jp'].includes(savedLanguage)) {
            setLanguage(savedLanguage as Language);
          }
        }
      } catch (e: any) { 
        console.error('Error reading language selection from AsyncStorage', e);
      }
    };
    checkLanguageSelected();
  }, [setLanguage]);

  const handleLanguageChosen = () => {
    setShowLanguageOverlay(false);
  };

  const PERMISSIONS_KEY = 'permissions_requested';

  const getPermissionStatus = async () => {
    try {
      const status = await AsyncStorage.getItem(PERMISSIONS_KEY);
      return status ? JSON.parse(status) : null;
    } catch (error) {
      console.error('Failed to get permission status', error);
      return null;
    }
  };

  const savePermissionStatus = async (status: boolean) => {
    try {
      await AsyncStorage.setItem(PERMISSIONS_KEY, JSON.stringify(status));
    } catch (error) {
      console.error('Failed to save permission status', error);
    }
  };

  // Setup FCM/APNS push notification tokens and connect to Sendbird
  async function handleFCMAndSaveToken(userEmail: string, firstName: string, lastName: string) {
    try {
      const emailForId = userEmail.replace(/@/g, '^').trim();
      const nickname = `${firstName || ''} ${lastName || ''}`.trim() || userEmail.split('@')[0];
  
      logger.info(`[Sendbird Connect] Attempting to connect with userId: ${emailForId}, nickname: ${nickname}`);
      const sbUser = await sdk.connect(emailForId);
      setUser(sbUser);
      logger.info('[Sendbird Connect] Connected user:', sbUser);
  
      await Promise.allSettled([
        authHandler.storeUser(sbUser),
        sdk.updateCurrentUserInfo({ nickname }).then(updatedSbUser => {
          setUser(updatedSbUser);
          logger.info('[Sendbird UpdateUser] Updated user info with nickname:', updatedSbUser);
        }),
      ]);
  
      const deviceToken = await (Platform.OS === 'android'
        ? messaging().getToken()
        : messaging().getAPNSToken());
      
      // userToken(FCM/APNS 토큰) 로그 출력
      console.log('========================================');
      console.log('userToken:', deviceToken);
      console.log('========================================');
      logger.info(`Device token: ${deviceToken}`);
  
      if (deviceToken) {
        if (Platform.OS === 'android') {
          await sdk.registerFCMPushTokenForCurrentUser(deviceToken);
          logger.info('[FCM Token] Registered FCM token for current user.');
        } else if (Platform.OS === 'ios') {
          await sdk.registerAPNSPushTokenForCurrentUser(deviceToken);
          logger.info('[APNS Token] Registered APNS token for current user.');
        }
  
        const uniqueId = await DeviceInfo.getUniqueId();
        const deviceModel = await DeviceInfo.getModel();
  
        console.log(`Saving token to backend: userEmail=${userEmail}, deviceToken=${deviceToken}, deviceId=${uniqueId}, deviceModel=${deviceModel}`);
        await axios.post(`http://${APP_IP}:${APP_PORT}/api/save-token`, {
          userEmail,
          userToken: deviceToken,
          deviceId: uniqueId,
          deviceModel,
        });
        logger.info('Token saved to backend successfully.');
      } else {
        logger.warn('Device token not available.');
      }
    } catch (error) {
      logger.error('FCM token processing error:', error);
    }
  }  

  const getLanguageLabel = (code: Language): string => {
    const option = languageOptions.find(opt => opt.code === code);
    return option ? option.label : 'English';
  };

  const handleLanguageChange = async (newLanguage: Language) => {
    setLanguage(newLanguage);
    setIsLanguageModalVisible(false);
    try {
      await AsyncStorage.setItem('appLanguage', newLanguage);
    } catch (e) { console.error('Error saving language change to AsyncStorage', e); }
  };
  
  useEffect(() => {
    const requestInitialPermissions = async () => {
      try {
        const alreadyAsked = await getPermissionStatus();
        if (alreadyAsked !== true) {
          logger.log('Requesting initial notification permissions from LoginDetailScreen...');
          await permissionHandler.requestPermissions();
          await savePermissionStatus(true);
        } else {
          logger.log('Initial notification permissions already handled.');
        }
      } catch(e){logger.error('Error requesting initial permissions', e)}
    };

    const timer = setTimeout(() => {
        requestInitialPermissions();
    }, 500); 
    
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: '188232379712-6g8sqpmc74gaq447o0r3i8d8jd52bfv7.apps.googleusercontent.com',
    });
  }, []);

  useEffect(() => {
    if (route?.params?.from === 'CompleteSignup' && userInfo.email) {
      setEmail(userInfo.email);
    }
  }, [route?.params?.from, userInfo.email]);

  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        if (showLanguageOverlay) {
          return true; 
        }
        if (backPressCount === 1) {
          setBackPressCount(0);
          BackHandler.exitApp();
          return true;
        } else {
          setBackPressCount(1);
          const message = language === 'ko' ? '한 번 더 누르면 종료됩니다.' :
                          language === 'es' ? 'Presiona atrás nuevamente para salir' :
                          language === 'jp' ? 'もう一度押すと終了します' :
                          'Press back again to exit';
          ToastAndroid.show(message, ToastAndroid.SHORT);
  
          if (backPressTimeoutRef.current) {
            clearTimeout(backPressTimeoutRef.current);
          }
          backPressTimeoutRef.current = setTimeout(() => {
            setBackPressCount(0);
          }, 2000);
          return true;
        }
      };
  
      BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => {
        BackHandler.removeEventListener('hardwareBackPress', onBackPress);
        if (backPressTimeoutRef.current) {
          clearTimeout(backPressTimeoutRef.current);
        }
      };
    }, [backPressCount, language, showLanguageOverlay])
  );

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: language === 'en' ? 0 : (language === 'es' ? 1 : (language === 'ko' ? 2 : 3)),
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [language, animatedValue]);

  // Email validation with regex and Korean character filtering
  const validateEmail = (emailToValidate: string): boolean => {
    if (!emailToValidate || emailToValidate.trim() === '') {
        return false;
    }
    
    const basicEmailRegex = /^[a-zA-Z0-9!#$%&'*+\-/=?^_`{|}~.]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
    if (!basicEmailRegex.test(emailToValidate)) {
      return false;
    }
    
    const nonAsciiOrNonStandardCharsRegex = /[ㄱ-ㅎㅏ-ㅣ가-힣]/;
    if (nonAsciiOrNonStandardCharsRegex.test(emailToValidate)) {
      return false;
    }
    return true;
  };

  const texts = {
    en: {
      login: 'Login',
      signIn: 'Please sign in to continue',
      emailPlaceholder: 'Email Address',
      passwordPlaceholder: 'Password',
      checkEmail: 'Please check your email',
      checkPassword: 'Please enter your password',
      forgotPassword: 'Forgot Password?',
      dontHaveAccount: "Don't have an account?",
      signUp: 'Sign up',
      userNotExist: 'User not found. Please check your email or sign up.',
      orSignInWith: 'or'
    },
    es: {
      login: 'Iniciar sesión',
      signIn: 'Por favor inicie sesión para continuar',
      emailPlaceholder: 'Dirección de correo electrónico',
      passwordPlaceholder: 'Contraseña',
      checkEmail: 'Por favor verifique su correo electrónico',
      checkPassword: 'Por favor ingrese su contraseña',
      forgotPassword: '¿Olvidaste tu contraseña?',
      dontHaveAccount: '¿No tienes una cuenta?',
      signUp: 'Regístrate',
      userNotExist: 'Usuario no encontrado. Por favor, verifica tu correo electrónico o regístrate.',
      orSignInWith: 'o'
    },
    ko: {
      login: '로그인',
      signIn: '계속하려면 로그인하세요',
      emailPlaceholder: '이메일 주소',
      passwordPlaceholder: '비밀번호',
      checkEmail: '이메일 주소를 확인해주세요.',
      checkPassword: '비밀번호를 입력해주세요.',
      forgotPassword: '비밀번호를 잊으셨나요?',
      dontHaveAccount: '계정이 없으신가요?',
      signUp: '회원가입',
      userNotExist: '가입하지 않은 아이디거나, 잘못된 비밀번호입니다.',
      orSignInWith: '또는'
    },
    jp: {
      login: 'ログイン',
      signIn: '続行するにはサインインしてください',
      emailPlaceholder: 'メールアドレス',
      passwordPlaceholder: 'パスワード',
      checkEmail: 'メールアドレスを確認してください',
      checkPassword: 'パスワードを入力してください',
      forgotPassword: 'パスワードをお忘れですか？',
      dontHaveAccount: 'アカウントをお持ちではありませんか？',
      signUp: '新規登録',
      userNotExist: 'ユーザーが見つかりません。メールアドレスを確認するか、新規登録してください。',
      orSignInWith: 'または'
    }
  };
  const currentTexts = texts[language] || texts['en'];

  // Handle standard email/password login flow
  const handleLogin = async () => {
    setLoading(true);
    setEmailError(null); 
    setPasswordError(null); 

    // userToken 가져오기 및 로그 출력
    try {
      const userToken = await (Platform.OS === 'android' 
        ? messaging().getToken() 
        : messaging().getAPNSToken());
      console.log('========================================');
      console.log('userToken:', userToken);
      console.log('========================================');
    } catch (error) {
      console.log('Failed to get userToken:', error);
    }

    const trimmedEmail = email.trim();
    const isEmailFormatValid = validateEmail(trimmedEmail);
    const isPasswordEntered = password.length > 0;

    let shouldProceed = true;

    if (!isEmailFormatValid) {
      setEmailError(currentTexts?.checkEmail || 'Please check your email');
      shouldProceed = false;
    }
    if (!isPasswordEntered) {
      setPasswordError(currentTexts?.checkPassword || 'Please enter your password');
      shouldProceed = false;
    }

    if (!shouldProceed) {
      setLoading(false);
      return;
    }
  
    try {
      // First check if user exists in database
      const checkUserResponse = await axios.post(
        `http://${APP_IP}:${AUTH_PORT}/SocialLogin`,
        { email: trimmedEmail },
        { headers: { 'Content-Type': 'application/json' } }
      );
  
      if (!checkUserResponse.data.success) {
        setEmailError(currentTexts?.userNotExist || 'User not found. Please check your email or sign up.');
        setLoading(false);
        return;
      }
  
      // Authenticate with Firebase
      const firebaseUser = await login({ email: trimmedEmail, password });
      logger.info('Firebase login successful:', firebaseUser.email);
  
      // Fetch user profile data from server
      const profileRes = await axios.post(`http://${APP_IP}:${AUTH_PORT}/UserProfile`, { email: trimmedEmail });
      if (!profileRes.data || !profileRes.data.userInfo) {
        throw new Error('Failed to fetch user profile.');
      }
      const profile = profileRes.data.userInfo;

      console.log('User profile data:', profileRes.data.user);
      
      setUserInfo(prev => ({
        ...prev,
        email: trimmedEmail,
        firstName: profile.user_firstname,
        lastName: profile.user_lastname,
        birth: profile.user_birth && profile.user_birth.length > 0 ? 
               `${profile.user_birth[0]?.user_day}/${profile.user_birth[0]?.user_month}/${profile.user_birth[0]?.user_year}` : '',
        gender: profile.user_gender,
        address: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_address : '',
        address2: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_address2 : '',
        state: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_state : '',
        zipCode: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_zipcode : '',
        phoneNumber: profileRes.data.user.user_phonenumber,
        isSocialLogin: false,
      }));

      await handleFCMAndSaveToken(
        trimmedEmail,
        profile.user_firstname || '',
        profile.user_lastname || ''
      );
  
      logger.info('Login process complete, navigating to ChooseClinic.');
      navigation.reset({
        index: 0,
        routes: [{ name: Routes.ChooseClinic }],
      });

    } catch (error: any) {
      logger.error('Login process error:', error);
      setEmailError(currentTexts?.userNotExist || 'User not found. Please check your email or sign up.'); 
    } finally {
      setLoading(false);
    }
  };
  
  const handleEmailChange = (text: string) => {
    setEmail(text);
    if (text.length > 0 && emailError) {
      setEmailError(null);
    }
  };
  
  const handlePasswordChange = (text: string) => {
    setPassword(text);
    if (text.length > 0 && passwordError) {
      setPasswordError(null);
    }
  };  

  // Handle Google OAuth login flow
  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      try {
        await auth().signOut();
        await GoogleSignin.signOut();
      } catch (err) {
      }
      await GoogleSignin.hasPlayServices();
      // Get Google credentials and user info
      const { idToken, user: googleUser } = await GoogleSignin.signIn();

      if (!idToken) {
        throw new Error('Google Sign-In: idToken not found.');
      }
      if (!googleUser || !googleUser.email) {
        throw new Error('Google Sign-In: No email returned from Google user.');
      }

      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      const firebaseUserCredential = await auth().signInWithCredential(googleCredential);
      const firebaseUser = firebaseUserCredential.user;

      const userEmail = firebaseUser.email!;
      const firstName = googleUser.givenName || firebaseUser.displayName?.split(' ')[0] || '';
      const lastName = googleUser.familyName || firebaseUser.displayName?.split(' ').slice(1).join(' ') || '';
  
      logger.info('Google Sign-In to Firebase success:', userEmail);
  
      // Check if Google user exists in database
      const response = await axios.post(
        `http://${APP_IP}:${AUTH_PORT}/SocialLogin`,
        { email: userEmail },
        { headers: { 'Content-Type': 'application/json' } }
      );
      logger.info('[Google Login] /SocialLogin API Response:', JSON.stringify(response.data, null, 2));
  
      if (!response.data.success) {
        logger.info('User not found on server (SocialLogin), navigating to SetProfile');
        setUserInfo(prev => ({
          ...prev,
          email: userEmail,
          firstName: firstName,
          lastName: lastName,
          isSocialLogin: true,
        }));
        navigation.reset({
          index: 0,
          routes: [{ name: Routes.SetProfile, params: { from: 'LoginDetail' } }],
        });
        return;
      }
  
      logger.info('User found on server (SocialLogin), requesting UserProfile info');
      const profileRes = await axios.post(`http://${APP_IP}:${AUTH_PORT}/UserProfile`, { email: userEmail });
      if (!profileRes.data || !profileRes.data.userInfo) {
        throw new Error('Failed to fetch user profile from server.');
      }
      const profile = profileRes.data.userInfo;
      const serverSideUser = profileRes.data.user;
      
      setUserInfo(prev => ({
        ...prev,
        email: userEmail,
        firstName: profile.user_first_name || firstName,
        lastName: profile.user_lastname || lastName,
        birth: profile.user_birth && profile.user_birth.length > 0 ? 
               `${profile.user_birth[0]?.user_day}/${profile.user_birth[0]?.user_month}/${profile.user_birth[0]?.user_year}` : '',
        gender: profile.user_gender,
        address: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_address : '',
        address2: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_address2 : '',
        state: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_state : '',
        zipCode: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_zipcode : '',
        phoneNumber: serverSideUser?.user_phonenumber || '',
        isSocialLogin: true,
      }));
  
      await handleFCMAndSaveToken(
        userEmail, 
        profile.user_first_name || firstName, 
        profile.user_lastname || lastName
      );
  
      logger.info('Google Login: Final navigation -> ChooseClinic');
      navigation.reset({ index: 0, routes: [{ name: Routes.ChooseClinic }] });
  
    } catch (error: any) {
      logger.error('❌ Google login failed:', error);
    } finally {
      setLoading(false);
    }
  };  
  
  // Handle Apple Sign-In OAuth flow
  async function onAppleButtonPress() {
    setLoading(true);
    try {
      // Request Apple authentication with email and name scopes
      const appleAuthRequestResponse = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
      });
  
      if (!appleAuthRequestResponse.identityToken) {
        throw new Error('Apple Sign-In failed - no identity token returned');
      }
  
      const { identityToken, nonce, fullName, email: appleEmail } = appleAuthRequestResponse;
      const appleCredential = auth.AppleAuthProvider.credential(identityToken, nonce);
      const firebaseUserCredential = await auth().signInWithCredential(appleCredential);
  
      let userEmail = firebaseUserCredential.user.email || appleEmail; 
      if (!userEmail) {
        Alert.alert("Email not available", "We couldn't retrieve your email from Apple. Please try logging in with a different method or ensure your Apple ID has an email associated.");
        throw new Error('Apple Sign-In: Email not available from Firebase or Apple response.');
      }
      userEmail = userEmail.trim();
      const firstName = fullName?.givenName || '';
      const lastName = fullName?.familyName || '';
  
      logger.info('Apple Sign-In success:', userEmail);
  
      const response = await axios.post(
        `http://${APP_IP}:${AUTH_PORT}/SocialLogin`,
        { email: userEmail },
        { headers: { 'Content-Type': 'application/json' } }
      );
  
      if (response.data.success) {
        logger.info('User found on server (SocialLogin), requesting UserProfile info');
        const profileRes = await axios.post(`http://${APP_IP}:${AUTH_PORT}/UserProfile`, { email: userEmail });
        if (!profileRes.data || !profileRes.data.userInfo) {
          throw new Error('Failed to fetch user profile from server.');
        }
        const profile = profileRes.data.userInfo;

        console.log('User profile data:', profileRes.data.user);

        setUserInfo(prev => ({
          ...prev,
          email: userEmail,
          firstName: profile.user_firstname || firstName,
          lastName: profile.user_lastname || lastName,
          birth: profile.user_birth && profile.user_birth.length > 0 ? 
                 `${profile.user_birth[0]?.user_day}/${profile.user_birth[0]?.user_month}/${profile.user_birth[0]?.user_year}` : '',
          gender: profile.user_gender,
          address: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_address : '',
          address2: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_address2 : '',
          state: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_state : '',
          zipCode: profile.user_live && profile.user_live.length > 0 ? profile.user_live[0]?.user_zipcode : '',
          phoneNumber: profileRes.data.user.user_phonenumber,
          isSocialLogin: true,
        }));
        
        await handleFCMAndSaveToken(
            userEmail, 
            profile.user_firstname || firstName, 
            profile.user_lastname || lastName
        );
        logger.info('Apple Login: Final navigation -> ChooseClinic');
        navigation.reset({ index: 0, routes: [{ name: Routes.ChooseClinic }] });

      } else {
        logger.info('User not found on server (SocialLogin), navigating to SetProfile');
        setUserInfo(prev => ({
          ...prev,
          email: userEmail,
          firstName,
          lastName,
          isSocialLogin: true,
        }));
        navigation.reset({
          index: 0,
          routes: [{ name: Routes.SetProfile, params: { from: 'LoginDetail' } }],
        });
      }
    } catch (error: any) {
      logger.error('❌ Apple login failed:', error);
      if (error.code === appleAuth.Error.CANCELED) {
        logger.warn('Apple Sign-In: User cancelled.');
      }
    } finally {
      setLoading(false);
    }
  }
  
  return (
    <SafeAreaView style={styles.container2}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
        >

        {!showLanguageOverlay && (
        <>
          <View style={styles.languageSelector}>
            <Image
              source={require('../../assets/LanguageIcon.png')}
              style={styles.languageIcon}
            />
            <TouchableOpacity
              onPress={() => setIsLanguageModalVisible(true)}
              style={styles.languageTextContainer}
            >
              <Text style={styles.languageText}>
                {getLanguageLabel(language)}
              </Text>
            </TouchableOpacity>
          </View>

          <Modal
            animationType="none"
            transparent={true}
            visible={isLanguageModalVisible}
            onRequestClose={() => setIsLanguageModalVisible(false)}
          >
            <View style={styles.modalContainer}>
              <TouchableOpacity 
                style={styles.modalOverlay}
                activeOpacity={1}
                onPress={() => setIsLanguageModalVisible(false)}
              />
              <Animated.View 
                style={[
                  styles.bottomSheetModal,
                  {
                    transform: [{
                      translateY: languageSlideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [400, 0],
                      }),
                    }],
                  },
                ]}
              >
                <Text style={styles.modalTitle}>Select Language</Text>
                {languageOptions.map((option) => (
                  <TouchableOpacity
                    key={option.code}
                    style={[
                      styles.languageOption,
                      language === option.code && styles.selectedLanguageOption
                    ]}
                    onPress={() => handleLanguageChange(option.code)}
                  >
                    <Text
                      style={[
                        styles.languageOptionText,
                        language === option.code && styles.selectedLanguageOptionText
                      ]}
                    >
                      {option.label}
                    </Text>
                    {language === option.code && (
                      <Image
                        source={require('../../assets/DropDownCheck2.png')}
                        style={styles.checkIcon}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </Animated.View>
            </View>
          </Modal>
          </>
          )}

          <View style={styles.logoContainer}>
            <Image
              source={
                language === 'en' ? require('../../assets/English_Logo.png') :
                language === 'es' ? require('../../assets/Spanish_Logo.png') :
                language === 'ko' ? require('../../assets/KoreanLogo.png') :
                require('../../assets/Japanese_Logo.png')
              }
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
          
          {showLanguageOverlay ? (
              <LanguageSelectorOverlay 
                onFinish={handleLanguageChosen} 
                selectedLanguage={language}
                onSelectLanguage={handleLanguageChange}
              />
            ) : (
              <>
              <View style={{ paddingHorizontal: normalize(20) }}> 
                <View style={[
                  styles.inputContainer, 
                  isEmailFocused ? styles.focusedInputContainer : email.length > 0 && !emailError ? styles.completedInputContainer : null, 
                  emailError ? styles.invalidInputContainer : null
                ]}>
                <Image 
                  source={email.length > 0 ? require('../../assets/email_icon_active.png') : require('../../assets/email_icon.png')} 
                  style={styles.inputIcon} 
                />
                <TextInput 
                  placeholder={currentTexts?.emailPlaceholder || 'Email Address'} 
                  value={email} 
                  onChangeText={handleEmailChange}
                  onFocus={() => setIsEmailFocused(true)}
                  onBlur={() => setIsEmailFocused(false)} 
                  style={styles.input} 
                  autoCapitalize='none'
                  keyboardType="email-address"
                  placeholderTextColor="#aaaaaa"
                />
                {email.length > 0 && (
                  <TouchableOpacity onPress={() => setEmail('')} style={styles.clearIcon}>
                    <Image source={require('../../assets/clear_icon.png')} style={styles.clearIcon} />
                  </TouchableOpacity>
                )}
              </View>
              {emailError && <Text style={styles.errorText}>{emailError}</Text>}

              <View style={[
                styles.inputContainer, 
                isPasswordFocused ? styles.focusedInputContainer : password.length > 0 && !passwordError ? styles.completedInputContainer : null, 
                passwordError ? styles.invalidInputContainer : null
                ]}>
                <Image 
                  source={password.length > 0 ? require('../../assets/password_icon_active.png') : require('../../assets/password_icon.png')} 
                  style={styles.inputIcon} 
                />
                <TextInput 
                  placeholder={currentTexts?.passwordPlaceholder || 'Password'} 
                  secureTextEntry={!showPassword} 
                  value={password} 
                  onChangeText={handlePasswordChange}
                  onFocus={() => setIsPasswordFocused(true)}
                  onBlur={() => setIsPasswordFocused(false)} 
                  style={styles.input} 
                  autoCapitalize='none'
                  placeholderTextColor="#aaaaaa"
                />
                {password.length > 0 && (
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                    <Image 
                      source={showPassword ? require('../../assets/show_password_icon.png') : require('../../assets/hide_password_icon.png')} 
                      style={styles.showPasswordIcon} 
                    />
                  </TouchableOpacity>
                )}
              </View>
              {passwordError && <Text style={styles.errorText}>{passwordError}</Text>}

              <TouchableOpacity
                onPress={handleLogin}
                style={styles.loginButton}
                disabled={loading}
              >
                <Text style={styles.loginButtonText}>{currentTexts?.login || 'Login'}</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.forgotPasswordContainer} onPress={() => navigation.navigate(Routes.ForgotPassword)}>
              <Text style={styles.forgotPasswordText}>{currentTexts?.forgotPassword || 'Forgot Password?'}</Text>
            </TouchableOpacity>

            <View style={styles.separatorContainer}>
              <View style={styles.separatorLine} />
              <Text style={styles.separatorText}>{currentTexts?.orSignInWith || 'or'}</Text>
              <View style={styles.separatorLine} />
            </View>

            <View style={styles.socialButtonsContainer}>
              {Platform.OS === 'ios' && (
                <TouchableOpacity onPress={onAppleButtonPress} style={styles.imageButton} disabled={loading}>
                  <Image
                    source={require('../../assets/AppleLogo.png')}
                    style={styles.socialButtonImage}
                  />
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={handleGoogleLogin} style={styles.imageButton} disabled={loading}>
                <Image
                  source={require('../../assets/GoogleLogo.png')}
                  style={styles.socialButtonImage}
                />
              </TouchableOpacity>
            </View>
            <View style={styles.signUpRow}>
              <Text style={styles.grayText}>{currentTexts?.dontHaveAccount || "Don't have an account?"}</Text>
                <TouchableOpacity onPress={() => {
                  setUserInfo(prev => ({
                    ...prev,
                    isSocialLogin: false, 
                  }));
                  navigation.navigate(Routes.CreateAccount);
                }}>
                <Text style={styles.signUpText}>{currentTexts?.signUp || 'Sign up'}</Text>
              </TouchableOpacity>
            </View>
          </>
          )}
        </ScrollView>

        {loading && !showLanguageOverlay && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#01B6CD" />
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  container2: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  languageToggleContainer: {
    alignItems: 'flex-end',
    paddingHorizontal: normalize(10),
    marginTop: normalizeHeight(20),
    marginBottom: normalizeHeight(-80),
    zIndex: 1000,
  },
  languageToggleBackground: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: normalize(121),
    height: normalizeHeight(30),
    borderRadius: normalize(50),
    backgroundColor: '#f0f0f0',
    padding: normalize(2),
  },
  languageToggleThumb: {
    position: 'absolute',
    width: normalize(66),
    height: normalizeHeight(30),
    borderRadius: normalize(50),
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  selectedLanguageText: {
    flex: 1,
    textAlign: 'center',
    color: '#01B6CD',
    fontWeight: 'bold',
    fontSize: normalizeFont(12),
    fontFamily: 'Figtree-Regular'
  },
  unselectedLanguageText: {
    flex: 1,
    textAlign: 'center',
    color: '#888888',
    fontSize: normalizeFont(12),
    fontFamily: 'Figtree-Regular'
  },
  content: {
    flex: 1,
    padding: normalizeFont(20),
  },
  textContainer: {
    alignSelf: 'flex-start',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: normalizeHeight(30),
    borderBottomWidth: normalize(5 / 3),
    borderBottomColor: '#d3d3d3',
    backgroundColor: 'white',
  },
  focusedInputContainer: {
    borderBottomColor: '#01B6CD',
  },
  completedInputContainer: {
    borderBottomColor: 'black',
  },
  invalidInputContainer: {
    borderBottomColor: 'red',
  },
  inputIcon: {
    width: normalize(45),
    height: normalizeHeight(46),
  },
  input: {
    flex: 1,
    fontSize: normalizeFont(18),
    borderBottomWidth: 0,
    backgroundColor: 'white',
    paddingHorizontal: normalize(5),
    paddingVertical: 1,
    fontFamily: 'Figtree-Regular',
    color:'black',
    marginBottom: normalizeHeight(5),
  },
  clearIcon: {
    width: normalize(45),
    height: normalizeHeight(45),
  },
  showPasswordIcon: {
    width: normalize(45),
    height: normalizeHeight(45),
  },
  invalidInput: {
    borderColor: 'red',
  },
  errorText: {
    fontSize: normalize(12),
    color: 'red',
    marginTop: normalizeHeight(-15),
    marginBottom: normalizeHeight(5),
    textAlign: 'right',
  },
  forgotPasswordContainer: {
    alignItems: 'center',
    paddingVertical: normalize(5),
    paddingHorizontal: normalizeHeight(10),
    marginVertical: normalize(10),
    marginBottom: normalizeHeight(80),
  },
  forgotPasswordText: {
    fontSize: normalizeFont(16),
    lineHeight: normalizeFont(18),
    color: '#839699',
    fontFamily: 'Figtree-Regular',
    textDecorationLine: 'underline',
  },
  loginButton: {
    marginTop: normalizeHeight(20),
    backgroundColor: '#01B6CD',
    borderRadius: normalizeFont(50),
    paddingVertical: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginButtonText: {
    fontFamily: 'Figtree-Bold',
    fontSize: normalizeFont(26),
    lineHeight: normalize(29),
    color: 'white',
  },
  separatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: normalizeHeight(30),
  },
  separatorLine: {
    flex: 1,
    height: normalizeHeight(3/2),
    backgroundColor: '#839699',
    marginHorizontal: normalize(20),
  },
  separatorText: {
    fontFamily: 'Figtree-Regular',
    marginHorizontal: normalize(10),
    fontSize: normalizeFont(14),
    lineHeight: normalize(16),
    color: '#839699',
  },
  socialButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: normalizeHeight(10),
    marginHorizontal: normalize(40),
  },
  imageButton: {
    width: normalize(45),
    height: normalizeHeight(46),
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  socialButtonImage: {
    width: 46,
    height: 46,
  },
  appleButton: {
    backgroundColor: '#000',
  },
  googleButton: {
    borderWidth: 1,
    borderColor: '#E9E9E9',
  },
  amazonButton: {
    backgroundColor: '#EFAC2AB2',
    opacity: 0.5,
  },
  disabledButton: {
    opacity: 0.5,
  },
  signUpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingBottom: normalizeHeight(20),
  },
  grayText: {
    color: '#9CABAD',
    textAlign: 'center',
    marginBottom: normalizeHeight(10),
    fontSize: normalizeFont(16),
    lineHeight: normalize(18),
    fontFamily: 'Figtree-Regular'
  },
  signUpText: {
    color: '#01B6CD',
    marginLeft: normalize(5),
    fontSize: normalizeFont(16),
    lineHeight: normalize(18),
    fontFamily: 'Figtree-Bold'
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  logoContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: normalizeHeight(-45),
  },
  logoImage: {
    width: normalize(390),
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 1001,
  },
  bottomSheetModal: {
    backgroundColor: 'white',
    borderTopLeftRadius: normalize(20),
    borderTopRightRadius: normalize(20),
    paddingTop: normalizeHeight(25),
    paddingBottom: normalizeHeight(40),
    paddingHorizontal: normalize(20),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 10,
    zIndex: 1002,
  },
  modalTitle: {
    fontSize: normalizeFont(23),
    fontFamily: 'Figtree-SemiBold',
    color: '#2F3637',
    marginBottom: normalizeHeight(20),
    textAlign: 'left',
  },
  languageOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: normalizeHeight(18),
  },
  selectedLanguageOption: {
    backgroundColor: 'transparent',
  },
  languageOptionText: {
    fontSize: normalizeFont(18),
    lineHeight: normalizeFont(22),
    fontFamily: 'Figtree-Regular',
    color: '#839699',
    flex: 1,
  },
  selectedLanguageOptionText: {
    color: '#839699',
  },
  checkIcon: {
    width: normalize(20),
    height: normalizeHeight(20),
    resizeMode: 'contain',
  },
  languageSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    paddingHorizontal: normalize(10),
    marginTop: normalize(20),
    marginBottom: normalize(-80),
    zIndex: 1000,
  },
  languageIcon: {
    width: normalize(45),
    height: normalizeHeight(45),
  },
  languageTextContainer: {
    marginRight: 8,
  },
  languageText: {
    fontSize: normalizeFont(16),
    lineHeight: normalize(18),
    color: 'black',
    fontFamily: 'Figtree-Regular',
  },
});

export default LoginDetailScreen;