// User profile screen with menu options for account management
import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, SafeAreaView, ToastAndroid, 
  Image, Platform, Modal, Dimensions, PixelRatio, Vibration, BackHandler, 
  ActivityIndicator, NativeModules, StatusBar
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAppNavigation, Routes } from '../../../libs/navigation';
import { useRootContext } from '../../../contexts/RootContext';
import { logger } from '../../../libs/logger';
import { authHandler } from '../../../libs/auth';
import auth from '@react-native-firebase/auth';
import { useUserContext } from '../../../contexts/UserContext';
import { useLanguage } from '../../../contexts/LanguageContext';
import StripePaymentScreen from './StripePaymentScreen';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 390;
const scaleHeight = SCREEN_HEIGHT / 844;

function normalize(size: number) {
  return Math.round(PixelRatio.roundToNearestPixel(size * scale));
}

function normalizeHeight(size: number) {
  return Math.round(PixelRatio.roundToNearestPixel(size * scaleHeight));
}

const ProfileScreen: React.FC = () => {
  const { navigation } = useAppNavigation();
  const { sdk, setUser } = useRootContext();
  const { userInfo, setUserInfo } = useUserContext();
  const { language } = useLanguage();
  const [isModalVisible, setModalVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const backPressCount = useRef(0);
  const backPressTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [name, setName] = useState(`${userInfo.firstName} ${userInfo.lastName}`);
  const [email, setEmail] = useState(userInfo.email);

  // Handle double back press to exit app
  useEffect(() => {
    const backAction = () => {
      if (backPressCount.current === 1) {
        BackHandler.exitApp();
        return true;
      } else {
        backPressCount.current = 1;
        ToastAndroid.show(
          language === 'en' ? 'Press back again to exit' : 
          language === 'es' ? 'Presiona atrás nuevamente para salir' :
          language === 'ko' ? '한 번 더 누르면 종료됩니다' :
          'もう一度押すと終了します',
          ToastAndroid.SHORT
        );
        if (backPressTimeoutRef.current) {
          clearTimeout(backPressTimeoutRef.current);
        }
        backPressTimeoutRef.current = setTimeout(() => {
          backPressCount.current = 0;
        }, 1000);
        return true;
      }
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => {
      if (backPressTimeoutRef.current) {
        clearTimeout(backPressTimeoutRef.current);
      }
      backHandler.remove();
    };
  }, [language]);

  useFocusEffect(
    useCallback(() => {
      setName(`${userInfo.firstName} ${userInfo.lastName}`);
      setEmail(userInfo.email);
    }, [userInfo])
  );  

  const handleEditProfile = () => {
    navigation.navigate(Routes.EditProfile);
  };

  // Handle user logout with push token cleanup
  const handleLogout = async () => {
    await checkRingerModeAndVibrate();
    logger.log('try disconnect');
    setIsLoading(true);
    setModalVisible(false);

    try {
      if (Platform.OS === 'android') {
        await sdk.unregisterFCMPushTokenAllForCurrentUser();
        logger.log('fcm token unregistered');
      }
      if (Platform.OS === 'ios') {
        await sdk.unregisterAPNSPushTokenAllForCurrentUser();
        logger.log('apns token unregistered');
      }
    } catch {}

    try {
      await sdk.disconnect();
      await auth().signOut();
      setUserInfo({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        birth: '',
        gender: '',
        address: '',
        city: '',
        state: '',
        zipCode: '',
        medication: '',
        adverseDrugEffect: '',
        etc: '',
        isSocialLogin: false,
        SelectMedicalDepName: '',
        writeSymptom: '',
        medicalHistory: [],
        address2: '',
        phoneNumber: '',
      });
    } finally {
      logger.log('disconnected');
      authHandler.clearUser();
      setUser(null);
      navigation.reset({
        index: 0,
        routes: [{ name: Routes.LoginDetail }],
      });
    }

    setIsLoading(false);
  };

  const openModal = () => setModalVisible(true);
  const closeModal = () => setModalVisible(false);

  // Check device ringer mode and trigger vibration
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

  const texts = {
    en: {
      editProfile: 'Edit Profile',
      account: 'Account',
      help: 'Help',
      permissions: 'Device Permissions',
      payment: 'Payment Methods',
      logout: 'Logout',
      confirmLogout: 'Are you sure you want to logout?',
      cancel: 'Cancel',
      yes: 'Yes',
    },
    es: {
      editProfile: 'Editar Perfil',
      account: 'Cuenta',
      help: 'Ayuda',
      permissions: 'Permisos del dispositivo',
      payment: 'Métodos de pago',
      logout: 'Cerrar sesión',
      confirmLogout: '¿Estás seguro de que quieres cerrar sesión?',
      cancel: 'Cancelar',
      yes: 'Sí',
    },
    ko: {
      editProfile: '프로필 수정',
      account: '계정',
      help: '도움말',
      permissions: '기기 권한',
      payment: '결제 수단',
      logout: '로그아웃',
      confirmLogout: '정말 로그아웃 하시겠습니까?',
      cancel: '취소',
      yes: '예',
    },
    jp: {
      editProfile: 'プロフィール編集',
      account: 'アカウント',
      help: 'ヘルプ',
      permissions: 'デバイス権限',
      payment: '支払い方法',
      logout: 'ログアウト',
      confirmLogout: '本当にログアウトしますか？',
      cancel: 'キャンセル',
      yes: 'はい',
    },
  };

  const currentTexts = texts[language];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar 
        barStyle="dark-content" 
        backgroundColor="#F1F9FC"
        translucent={false}
      />
      <View style={styles.container}>
        <View style={styles.profileContainer}>
          <View style={styles.profileInfo}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.email}>{email}</Text>
          </View>
        </View>

        <View style={styles.menuContainer}>
          <TouchableOpacity style={styles.menuItem} onPress={handleEditProfile}>
            <Image source={require('../../../assets/EditProfile_icon.png')} style={styles.icon} />
            <Text style={styles.menuText}>{currentTexts.editProfile}</Text>
            <Image source={require('../../../assets/Right_arrow.png')} style={styles.arrowIcon} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate(Routes.AccountScreen)}>
            <Image source={require('../../../assets/Active_login_name.png')} style={styles.icon} />
            <Text style={styles.menuText}>{currentTexts.account}</Text>
            <Image source={require('../../../assets/Right_arrow.png')} style={styles.arrowIcon} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate(Routes.Help)}>
            <Image source={require('../../../assets/Help.png')} style={styles.icon} />
            <Text style={styles.menuText}>{currentTexts.help}</Text>
            <Image source={require('../../../assets/Right_arrow.png')} style={styles.arrowIcon} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate(Routes.DevicePermissions)}>
            <Image source={require('../../../assets/permission_icon.png')} style={styles.icon} />
            <Text style={styles.menuText}>{currentTexts.permissions}</Text>
            <Image source={require('../../../assets/Right_arrow.png')} style={styles.arrowIcon} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate(Routes.StripePayment)}>
            <Image source={require('../../../assets/PaymentMethodIcon.png')} style={styles.icon} />
            <Text style={styles.menuText}>{currentTexts.payment}</Text>
            <Image source={require('../../../assets/Right_arrow.png')} style={styles.arrowIcon} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={openModal}>
            <Image source={require('../../../assets/Logout.png')} style={styles.icon} />
            <Text style={[styles.menuText, styles.logoutText]}>{currentTexts.logout}</Text>
          </TouchableOpacity>
        </View>

        <Modal animationType="slide" transparent={true} visible={isModalVisible} onRequestClose={closeModal}>
          <View style={styles.modalBackground}>
            <View style={styles.modalContainer}>
              <Text style={styles.modalTitle}>{currentTexts.logout}</Text>
                <Text style={styles.modalMessage}>{currentTexts.confirmLogout}</Text>
              <View style={styles.modalButtonContainer}>
                <TouchableOpacity style={styles.modalCancelButton} onPress={closeModal}>
                  <Text style={styles.modalCancelText}>{currentTexts.cancel}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalYesButton} onPress={handleLogout}>
                  <Text style={styles.modalYesText}>{currentTexts.yes}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {isLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#01B6CD" />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F1F9FC',
  },
  container: {
    flex: 1,
    padding: normalize(20),
    backgroundColor: '#F1F9FC',
  },
  profileContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F1F9FC',
    padding: normalize(5),
    borderRadius: normalize(10),
    marginBottom: normalizeHeight(40),
    marginTop: normalizeHeight(30),
  },
  profileInfo: {
    flex: 1,
  },
  name: {
    fontSize: normalize(30),
    lineHeight: normalize(40),
    fontFamily: 'Figtree-Bold',
    marginBottom: normalize(5),
    color: '#000000',
  },
  email: {
    fontSize: normalize(16),
    lineHeight: normalize(20),
    color: '#5E5E5E',
    fontFamily: 'Figtree-Regular',
  },
  editProfileButton: {
    backgroundColor: '#01B6CD',
    paddingVertical: normalizeHeight(10),
    paddingHorizontal: normalize(20),
    borderRadius: normalize(10),
  },
  editProfileButtonText: {
    color: 'white',
    fontSize: normalize(20),
    lineHeight: normalize(24),
    fontFamily: 'Figtree-Bold',
  },
  menuContainer: {
    backgroundColor: '#fff',
    padding: normalize(20),
    borderRadius: normalize(10),
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(5),
    borderBottomWidth: 1,
    borderBottomColor: '#d3d3d3',
    marginBottom: normalizeHeight(25),
  },
  icon: {
    width: normalize(45),
    height: normalize(45),
  },
  menuText: {
    flex: 1,
    fontSize: normalize(20),
    lineHeight: normalize(24),
    color: '#2F3637',
    fontFamily: 'Figtree-Regular',
  },
  arrowIcon: {
    width: normalize(45),
    height: normalize(45),
  },
  logoutText: {
    color: 'red',
  },
  modalBackground: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContainer: {
    width: normalize(300),
    padding: normalize(20),
    backgroundColor: 'white',
    borderRadius: normalize(20),
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: normalize(24),
    lineHeight: 28,
    color: 'red',
    marginBottom: normalizeHeight(30),
  },
  modalMessage: {
    fontSize: normalize(20),
    lineHeight: normalize(24),
    color: '#2F3637',
    textAlign: 'center',
    marginBottom: normalizeHeight(40),
    fontFamily: 'Figtree-Regular',
  },
  modalButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  modalCancelButton: {
    flex: 1,
    backgroundColor: '#D3D8D9',
    padding: normalizeHeight(10),
    marginRight: normalize(10),
    borderRadius: normalize(15),
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalYesButton: {
    flex: 1,
    backgroundColor: '#01B6CD',
    padding: normalizeHeight(10),
    marginLeft: normalize(10),
    borderRadius: normalize(15),
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: normalize(24),
    lineHeight: normalize(30),
    color: '#6B7677',
    fontFamily: 'Figtree-Regular',
  },
  modalYesText: {
    fontSize: normalize(24),
    lineHeight: normalize(30),
    color: '#fff',
    fontFamily: 'Figtree-Regular',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 5000,
    elevation: 10,
  },
});

export default ProfileScreen;
