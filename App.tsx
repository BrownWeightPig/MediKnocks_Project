import React, { useState, useEffect, createContext, useContext } from 'react';
import { View, Image, StyleSheet, Text, Platform, Linking, Alert, AppState, Dimensions } from 'react-native';
import WebSocketManager from './src/services/WebSocketManager';
import { DialogProvider, LightUIKitTheme, ToastProvider, UIKitThemeProvider } from '@sendbird/uikit-react-native-foundation';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createStackNavigator, CardStyleInterpolators } from '@react-navigation/stack';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import auth from '@react-native-firebase/auth';
import axios from 'axios';
import { StripeProvider } from '@stripe/stripe-react-native';
import { UserProvider, useUserContext } from './src/contexts/UserContext';
import { navigationRef, Routes } from './src/libs/navigation';
import PushNotification from 'react-native-push-notification';

import GroupChannelListScreen from './src/screens/Main/Chat/GroupChannelListScreen';
import GroupChannelScreen from './src/screens/Main/Chat/GroupChannelScreen';
import CreateAccountScreen from './src/screens/Signup/CreateAccountScreen';
import { ConnectScreen, LoginDetailScreen, ForgotPasswordScreen } from './src/screens/Login';
import SetProfileScreen from './src/screens/Signup/SetProfileScreen';
import ChooseClinicScreen from './src/screens/Main/Clinic/ChooseClinicScreen';
import ProfileScreen from './src/screens/Main/Profile/ProfileScreen';
import EditProfileScreen from './src/screens/Main/Profile/EditProfileScreen';
import BeforePayment from './src/screens/Main/Clinic/BeforePayment';
import CompleteSignup from './src/screens/Signup/CompleteSignup';
import CompletePayment from './src/screens/Main/Clinic/CompletePayment';
import AccountScreen from './src/screens/Main/Profile/AccountScreen';
import CompleteAccount from './src/screens/Main/Profile/CompleteAccount';
import HelpScreen from './src/screens/Main/Profile/Help/HelpScreen';
import DevicePermissions from './src/screens/Main/Profile/DevicePermissions';
import { GroupCallRoomScreen } from './src/screens/Main/Chat/VideoCall';
import StripePaymentScreen from './src/screens/Main/Profile/StripePaymentScreen';
import AddPaymentMethod from './src/screens/Main/Profile/AddPaymentMethod';
import SplashScreen from './SplashScreen';

import { RootContextProvider } from './src/contexts/RootContext';
import { LanguageProvider } from './src/contexts/LanguageContext';
import { SendbirdCalls } from '@sendbird/calls-react-native';

import { Buffer } from 'buffer';
import { Shadow } from 'react-native-shadow-2';
import { BottomTabBar } from '@react-navigation/bottom-tabs';
global.Buffer = Buffer;

// 서버 설정
export const APP_IP = '3.133.37.25';
export const APP_PORT = '3500';
export const AUTH_PORT = '3500';

export const SENDBIRD_API_TOKEN = '28cafac2785edc8317e1ff13fc1090d6c7732c50';

const Stack = createStackNavigator();
const APP_ID = 'D3977B5D-9B96-4530-A606-88DA7E02906A';
const Tab = createBottomTabNavigator();

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BOTTOM_NAV_WIDTH = Math.round(SCREEN_WIDTH * 0.9);

SendbirdCalls.initialize(APP_ID);

// 모달 컨텍스트
const ModalContext = createContext({
  isModalVisible: false,
  newChannelUrl: null as string | null,
  showModal: (_channelUrl: string) => {},
  hideModal: () => {},
});


// 푸시 알림 채널 생성
PushNotification.createChannel(
  {
    channelId: 'sound-channel',
    channelName: 'Sound Channel',
    soundName: 'complete_payment.mp3',
    importance: 4,
  },
  (created) => console.log(`createChannel returned '${created}'`)
);

export const useModalContext = () => useContext(ModalContext);

// 하단 탭 네비게이터
const BottomTabNavigator = () => {
  const [hasOngoingConsultation, setHasOngoingConsultation] = useState(false);
  const { userInfo } = useUserContext();

  // 웹소켓 상태 업데이트 리스닝
  useEffect(() => {
    const handleWebSocketMessage = (message: any) => {
      console.log('[BottomNav] Raw WebSocket message:', JSON.stringify(message));

      // 상태 업데이트 메시지 처리
      if (message.type === 'STATUS_UPDATE') {
        if (message.data && message.data.status) {
          const status = message.data.status;
          console.log('[BottomNav] Extracted status from data.status:', status);

          // 진행 중인 예진 또는 상담 확인
          const isOngoing =
            status === 'PRE_EXAMINATION_IN_PROGRESS' ||
            status === 'MAIN_CONSULTATION_IN_PROGRESS';

          console.log('[BottomNav] Status check - isOngoing:', isOngoing);
          setHasOngoingConsultation(isOngoing);
        } else {
          console.log('[BottomNav] STATUS_UPDATE but missing data.status field');
        }
      }
    };

    // 웹소켓 연결
    if (!WebSocketManager.isConnected() && userInfo?.email) {
      WebSocketManager.connect(userInfo.email);
    }

    WebSocketManager.addMessageHandler(handleWebSocketMessage);

    // 초기 상태 요청
    if (userInfo?.email) {
      setTimeout(() => {
        const statusMessage = {
          type: 'GET_STATUS',
          userEmail: userInfo.email
        };
        WebSocketManager.send(statusMessage);
      }, 1000);
    }

    return () => {
      WebSocketManager.removeMessageHandler(handleWebSocketMessage);
    };
  }, [userInfo?.email]);

  console.log('[BottomNav] Current hasOngoingConsultation state:', hasOngoingConsultation);

  return (
    <Tab.Navigator
      screenOptions={{
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
          ...Platform.select({
            ios: {
              height: 70,
              paddingBottom: 0,
              paddingTop: 0,
            },
            android: {
              height: 68,
            },
          }),
        },
        tabBarLabelStyle: {
          display: 'none',
        },
        headerShown: false,
      }}
      tabBar={(props) => (
        <View style={{ position: 'absolute', bottom: 20, width: '100%', alignItems: 'center' }}>
          <Shadow
            distance={20}
            offset={[0, 4]}
            startColor={'#D1E4EC9D'}
            containerStyle={{ borderRadius: 50 }}
          >
            <View
              style={{
                width: BOTTOM_NAV_WIDTH,
                height: Platform.OS === 'ios' ? 70 : 68,
                borderRadius: 50,
                backgroundColor: '#fff',
                overflow: 'hidden',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <BottomTabBar {...props} />
            </View>
          </Shadow>
        </View>
      )}
    >
      <Tab.Screen
        name={Routes.ChooseClinic}
        component={ChooseClinicScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <View style={styles.tabIconContainer}>
              <Image
                source={focused ? require('./src/assets/Home.png') : require('./src/assets/Disable_Home.png')}
                style={styles.icon}
              />
              <Text style={[styles.iconText, { color: focused ? '#2E7C9A' : '#9CABAD' }]}>Home</Text>
            </View>
          ),
        }}
      />
      <Tab.Screen
        name={Routes.GroupChannelList}
        component={GroupChannelListScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <View style={styles.tabIconContainer}>
              <View style={{ position: 'relative' }}>
                <Image
                  source={focused ? require('./src/assets/History.png') : require('./src/assets/Disable_History.png')}
                  style={styles.icon}
                />
                {hasOngoingConsultation && (
                  <View style={styles.redDot} />
                )}
              </View>
              <Text style={[styles.iconText, { color: focused ? '#2E7C9A' : '#9CABAD' }]}>History</Text>
            </View>
          ),
        }}
      />
      <Tab.Screen
        name={Routes.Profile}
        component={ProfileScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <View style={styles.tabIconContainer}>
              <Image
                source={focused ? require('./src/assets/Profile.png') : require('./src/assets/Disable_Profile.png')}
                style={styles.icon}
              />
              <Text style={[styles.iconText, { color: focused ? '#2E7C9A' : '#9CABAD' }]}>Account</Text>
            </View>
          ),
        }}
      />
    </Tab.Navigator>
  );
};

const Navigations = () => {
  const { userInfo } = useUserContext();

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: '#fff' } }}
    >
      <Stack.Navigator
        initialRouteName={userInfo.email ? Routes.Connect : Routes.LoginDetail}
        screenOptions={{
          headerTitleAlign: 'center',
          cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
          headerTitleStyle: {
            fontSize: 24,
            lineHeight: 28,
            fontFamily: 'Figtree-Regular',
          },
        }}
      >
        <Stack.Screen options={{ headerShown: false }} name={Routes.LoginDetail} component={LoginDetailScreen} />
        <Stack.Screen options={{ headerShown: false }} name={Routes.Connect} component={ConnectScreen} />
        <Stack.Group>
          <Stack.Screen name={Routes.CreateAccount} component={CreateAccountScreen} options={{ headerTitle: 'Sign up', headerBackTitle: ' ' }} />
          <Stack.Screen name={Routes.SetProfile} component={SetProfileScreen} options={{ headerTitle: 'Sign up', headerBackTitle: ' ' }} />
          <Stack.Screen name={Routes.ForgotPassword} component={ForgotPasswordScreen} options={{ headerTitle: 'Forgot Password', headerBackTitle: ' ' }} />
          <Stack.Screen name={Routes.BeforePayment} component={BeforePayment} options={{ headerTitle: 'Payment Plan', headerBackTitle: ' ' }} />
          <Stack.Screen name={Routes.GroupChannel} component={GroupChannelScreen} options={{ headerTitle: ' ', headerBackTitle: ' ' }} />
          <Stack.Screen name={Routes.EditProfile} component={EditProfileScreen} options={{ headerTitle: 'Profile', headerBackTitle: ' ' }} />
          <Stack.Screen name={Routes.AccountScreen} component={AccountScreen} options={{ headerTitle: 'Account', headerBackTitle: ' ' }} />
          <Stack.Screen options={{ headerShown: false, headerBackTitle: ' ' }} name={Routes.ChooseClinic} component={BottomTabNavigator} />
          <Stack.Screen options={{ headerShown: false, headerBackTitle: ' ' }} name={Routes.CompleteSignup} component={CompleteSignup} />
          <Stack.Screen options={{ headerShown: false, headerBackTitle: ' ' }} name={Routes.CompletePayment} component={CompletePayment} />
          <Stack.Screen options={{ headerShown: false, headerBackTitle: ' ' }} name={Routes.CompleteAccount} component={CompleteAccount} />
          <Stack.Screen options={{ headerTitle: 'Help Center', headerBackTitle: ' ' }}name={Routes.Help} component={HelpScreen} />
          <Stack.Screen options={{ headerTitle: 'Permission', headerBackTitle: ' ' }}name={Routes.DevicePermissions} component={DevicePermissions} />
          <Stack.Screen options={{ headerTitle: 'Payment Methods', headerBackTitle: ' ' }} name={Routes.StripePayment} component={StripePaymentScreen} />
          <Stack.Screen
            options={{
              headerTitle: 'Add Payment Method',
              headerBackTitle: ' ',
              headerStyle: {
                shadowColor: '#000',
                shadowOffset: {
                  width: 0,
                  height: 2,
                },
                shadowOpacity: 0.15,
                shadowRadius: 3.84,
                elevation: 5,
              }
            }}
            name={Routes.AddPaymentMethod}
            component={AddPaymentMethod}
          />
          <Stack.Screen options={{ headerShown: false, headerBackTitle: ' ' }} name={Routes.GroupCallRoom} component={GroupCallRoomScreen as any} />
        </Stack.Group>
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const App = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [newChannelUrl, setNewChannelUrl] = useState<string | null>(null);
  const [isUpdateRequired, setIsUpdateRequired] = useState(false);

  // 앱 버전 호환성 체크
  const checkVersion = async () => {
    try {
      console.log('========== VERSION CHECK START ==========');
      console.log('Sending version to server:', '1.0.1');
      console.log('Server URL:', `http://${APP_IP}:${AUTH_PORT}/UserVersion`);
      
      const response = await axios.post(`http://${APP_IP}:${AUTH_PORT}/UserVersion`, {
        version: '1.0.1',
      });
      
      console.log('Server Response Status:', response.status);
      console.log('Server Response Data:', response.data);
      console.log('Server Message:', response.data.message);
  
      if (response.status === 200 && response.data.message === 'yes version') {
        console.log('✅ App version matches - Update NOT required');
        setIsUpdateRequired(false);
      } else {
        console.log('❌ App version mismatch - Update REQUIRED');
        console.log('Expected: "yes version", Got:', response.data.message);
        setIsUpdateRequired(true);
        showVersionAlert();
      }
      console.log('========== VERSION CHECK END ==========');
    } catch (error) {
      console.log('========== VERSION CHECK ERROR ==========');
      console.error('Version check failed:', error);
      if (axios.isAxiosError(error)) {
        console.error('Response status:', error.response?.status);
        console.error('Response data:', error.response?.data);
      }
      setIsUpdateRequired(true);
      showVersionAlert();
      console.log('========================================');
    } finally {
      setIsLoading(false);
    }
  };
  
  // 업데이트 알림 표시
  const showVersionAlert = () => {
    Alert.alert(
      'Update Required',
      'Your app version is not supported. Please update to the latest version.',
      [
        {
          text: 'Update Now',
          onPress: () => {
            const url =
              Platform.OS === 'ios'
                ? 'https://apps.apple.com/kr/app/mediknocks/id6737291462'
                : 'https://play.google.com/store/apps/details?id=com.mediknocksapp.login&pcampaignid=web_share';
            Linking.openURL(url).catch((err) =>
              console.error('Failed to open link:', err)
            );
          },
        },
      ],
      { cancelable: false }
    );
  };
  
  // 앱 상태 변경 모니터링
  useEffect(() => {
    const handleAppStateChange = (nextAppState: any) => {
      if (nextAppState === 'active' && isUpdateRequired) {
        showVersionAlert();
      }

      // 백그라운드 전환 시 웹소켓 연결 해제
      if (nextAppState === 'background' || nextAppState === 'inactive') {
        console.log('App going to background, disconnecting WebSocket');
        WebSocketManager.disconnect();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
      // 앱 종료 시 웹소켓 연결 해제
      WebSocketManager.disconnect();
    };
  }, [isUpdateRequired]);

  // 초기 버전 체크 및 앱 상태 모니터링
  useEffect(() => {
    const handleAppStateChange = async () => {
      if (isUpdateRequired) {
        showVersionAlert();
      }
    };

    checkVersion();
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [isUpdateRequired]);

  // 모달 제어 함수
  const showModal = (channelUrl: string) => {
    setNewChannelUrl(channelUrl);
    setIsModalVisible(true);
  };

  const hideModal = () => {
    setIsModalVisible(false);
    setNewChannelUrl(null);
  };

  return (
    <UserProvider>
      <ModalContext.Provider value={{ isModalVisible, newChannelUrl, showModal, hideModal }}>
        <InitializeApp isLoading={isLoading} setIsLoading={setIsLoading} />
      </ModalContext.Provider>
    </UserProvider>
  );
};

// 앱 초기화
const InitializeApp = ({ isLoading, setIsLoading }: { isLoading: boolean, setIsLoading: (value: boolean) => void }) => {
  const { setUserInfo } = useUserContext();
  const navigation = navigationRef.current;
  const [stripePublishableKey, setStripePublishableKey] = useState('');
  const [isAuthComplete, setIsAuthComplete] = useState(false);


  // 저장된 인증 정보 처리 및 자동 로그인
  useEffect(() => {
    const handleStoredCredentials = async () => {
      try {
        const user = auth().currentUser;

        if (user) {
          console.log('User is logged in:', user.email);
          
          // 소셜 로그인 상태 확인
          const isSocialLogin = user.providerData.some((provider) => provider.providerId !== 'password');

          const response = await axios.post(
            `http://${APP_IP}:${AUTH_PORT}/SocialLogin`,
            { email: user.email },
            { headers: { 'Content-Type': 'application/json' } }
          );

          if (response.data.success) {
            console.log('User exists on server, proceeding with auto-login.');

            setUserInfo(prev => ({
              ...prev,
              email: user.email!,
              isSocialLogin: isSocialLogin,
            }));
            
          } else {
            console.log('User does not exist on server.');
          }
        } else {
          console.log('No logged in user.');
        }

        const stripeKeyResponse = await axios.get(`http://${APP_IP}:${AUTH_PORT}/private_stripe_key`);
        console.log('Stripe key received:', stripeKeyResponse.data);
        setStripePublishableKey(stripeKeyResponse.data.stripePublishableKey);

        setIsAuthComplete(true);
      } catch (error) {
        console.error('Auto-login error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    handleStoredCredentials();
  }, [setUserInfo, navigation]);

  if (isLoading || !isAuthComplete) {
    return <SplashScreen />;
  }
  

  return (
    <StripeProvider
      publishableKey={stripePublishableKey}
      urlScheme="your-url-scheme"
      merchantIdentifier="merchant.com.{{com.mediknocksapp.login}}"
    >
      <LanguageProvider>
        <RootContextProvider appId={APP_ID}>
          <SafeAreaProvider>
            <UIKitThemeProvider theme={LightUIKitTheme}>
              <DialogProvider>
                <ToastProvider>
                  <Navigations />
                </ToastProvider>
              </DialogProvider>
            </UIKitThemeProvider>
          </SafeAreaProvider>
        </RootContextProvider>
      </LanguageProvider>
    </StripeProvider>
  );
};

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  splashImage: {
    width: '90%',
    resizeMode: 'contain',
  },
  tabIconContainer: {
    alignItems: 'center',
    flexDirection: 'column',
    justifyContent: 'center',
    flex: 1,
    ...Platform.select({
      ios: {
        paddingTop: 8,
        paddingBottom: 8,
      },
      android: {
        paddingBottom: 0,
      },
    }),
  },
  icon: {
    width: 22,
    height: 22,
    marginBottom: Platform.OS === 'ios' ? 3 : 4,
  },
  iconText: {
    fontSize: 12,
    fontFamily: 'Figtree-SemiBold',
    lineHeight: Platform.OS === 'ios' ? 14 : 15,
    marginBottom: 0,
  },
  redDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF0000',
  },
});

export default App;
