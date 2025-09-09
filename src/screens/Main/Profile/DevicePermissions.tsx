// Device permissions management screen with real-time status updates
import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Platform,
  BackHandler,
  AppState,
  AppStateStatus,
} from 'react-native';
import { check, PERMISSIONS, RESULTS, PermissionStatus } from 'react-native-permissions';
import { useLanguage } from '../../../contexts/LanguageContext';
import Notifee, { AuthorizationStatus } from '@notifee/react-native';
import { useAppNavigation } from '../../../libs/navigation';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';

interface PermissionItem {
  key: string;
  name: string;
  status: string;
  description: string;
}

const DevicePermissions = () => {
  const { language } = useLanguage();
  const { navigation } = useAppNavigation();
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const appState = useRef(AppState.currentState);
  const isScreenFocused = useIsFocused();

  useEffect(() => {
    const backAction = () => {
      navigation.goBack();
      return true;
    };
    const backHandler = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => backHandler.remove();
  }, [navigation]);

  // Convert permission status to localized text
  const getPermissionStatusText = useCallback((status: PermissionStatus | boolean, isNotification: boolean = false): string => {
    if (isNotification) {
        return status
            ? language === 'en' ? 'Enabled' : language === 'es' ? 'Activado' : language === 'ko' ? '활성화됨' : '有効'
            : language === 'en' ? 'Disabled' : language === 'es' ? 'Desactivado' : language === 'ko' ? '비활성화됨' : '無効';
    }
    switch (status as PermissionStatus) {
      case RESULTS.GRANTED: return language === 'en' ? 'Allowed' : language === 'es' ? 'Permitido' : language === 'ko' ? '허용됨' : '許可';
      case RESULTS.DENIED:
      case RESULTS.BLOCKED: return language === 'en' ? 'Not Allowed' : language === 'es' ? 'No permitido' : language === 'ko' ? '허용되지 않음' : '許可されていません';
      case RESULTS.LIMITED: return language === 'en' ? 'Limited Access' : language === 'es' ? 'Acceso limitado' : language === 'ko' ? '제한된 접근' : '制限付きアクセス';
      case RESULTS.UNAVAILABLE: return language === 'en' ? 'Unavailable' : language === 'es' ? 'No disponible' : language === 'ko' ? '사용 불가' : '利用不可';
      default: return language === 'en' ? 'Unknown' : language === 'es' ? 'Desconocido' : language === 'ko' ? '알 수 없음' : '不明';
    }
  }, [language]);

  // Check notification permission status across platforms
  const checkNotificationPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'ios') {
      const settings = await Notifee.getNotificationSettings();
      return settings.authorizationStatus === AuthorizationStatus.AUTHORIZED || settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
    } else {
      const settings = await Notifee.getNotificationSettings();
      return settings.authorizationStatus === AuthorizationStatus.AUTHORIZED;
    }
  }, []);

  // Fetch all device permissions and update state
  const fetchPermissions = useCallback(async () => {
    console.log('Fetching permissions status...');
    const cameraStatus = await check(Platform.OS === 'ios' ? PERMISSIONS.IOS.CAMERA : PERMISSIONS.ANDROID.CAMERA);
    const microphoneStatus = await check(Platform.OS === 'ios' ? PERMISSIONS.IOS.MICROPHONE : PERMISSIONS.ANDROID.RECORD_AUDIO);
    const audioStatus = microphoneStatus;

    let nearbyDevicesStatus: PermissionStatus;
    if (Platform.OS === 'ios') {
      const permissionToCheck = PERMISSIONS.IOS.BLUETOOTH_PERIPHERAL;
      nearbyDevicesStatus = await check(permissionToCheck);
    } else {
    }

    const notificationStatusBool = await checkNotificationPermission();

    const permissionStatuses: PermissionItem[] = [
      { key: 'camera', name: language === 'en' ? 'Camera' : language === 'es' ? 'Cámara' : language === 'ko' ? '카메라' : 'カメラ', status: getPermissionStatusText(cameraStatus), description: language === 'en' ? 'Take photos and video calls' : language === 'es' ? 'Tomar fotos y videollamadas' : language === 'ko' ? '사진 및 영상 통화 용도' : '写真撮影とビデオ通話' },
      { key: 'microphone', name: language === 'en' ? 'Microphone' : language === 'es' ? 'Micrófono' : language === 'ko' ? '마이크' : 'マイク', status: getPermissionStatusText(microphoneStatus), description: language === 'en' ? 'For voice recording and calls' : language === 'es' ? 'Para grabación de voz y llamadas' : language === 'ko' ? '음성 녹음 및 통화 용도' : '音声録音と通話' },
      { key: 'audio', name: language === 'en' ? 'Audio' : language === 'es' ? 'Audio' : language === 'ko' ? '오디오' : 'オーディオ', status: getPermissionStatusText(audioStatus), description: language === 'en' ? 'Use audio features like recording and calls' : language === 'es' ? 'Usar funciones de audio como grabación y llamadas' : language === 'ko' ? '녹음 및 통화 등 오디오 기능 사용' : '録音と通話などのオーディオ機能' },
      { key: 'nearby_devices', name: language === 'en' ? 'Nearby devices' : language === 'es' ? 'Dispositivos cercanos' : language === 'ko' ? '주변 기기' : '近くのデバイス', status: getPermissionStatusText(nearbyDevicesStatus), description: language === 'en' ? 'Connect to and discover nearby devices' : language === 'es' ? 'Conectarse y descubrir dispositivos cercanos' : language === 'ko' ? '주변 장치 연결 및 검색' : '近くのデバイスの接続と検出' },
      { key: 'notifications', name: language === 'en' ? 'Notifications' : language === 'es' ? 'Notificaciones' : language === 'ko' ? '알림' : '通知', status: getPermissionStatusText(notificationStatusBool, true), description: language === 'en' ? 'Receive notifications' : language === 'es' ? 'Recibir notificaciones' : language === 'ko' ? '알림 수신' : '通知の受信' },
    ];
    setPermissions(permissionStatuses);
  }, [language, getPermissionStatusText, checkNotificationPermission]);

  // Refresh permissions when screen gains focus
  useFocusEffect(
    useCallback(() => {
      console.log('DevicePermissions screen focused (useFocusEffect), fetching permissions.');
      fetchPermissions();
      return () => { };
    }, [fetchPermissions])
  );

  // Refresh permissions when app returns from background (e.g., from device settings)
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        console.log('App has come to the foreground (AppState listener).');
        if (isScreenFocused) {
          console.log('DevicePermissions screen is focused, fetching permissions via AppState.');
          fetchPermissions();
        }
      }
      appState.current = nextAppState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    console.log('AppState listener added.');

    return () => {
      subscription.remove();
      console.log('AppState listener removed.');
    };
  }, [isScreenFocused, fetchPermissions]);

  // Open device settings for permission changes
  const handleOpenSettings = () => {
    if (Platform.OS === 'ios') {
      Linking.openURL('app-settings:');
    } else {
      Linking.openSettings();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.permissionsList}>
        {permissions.map((permission, index) => (
          <View
            key={permission.key}
            style={[
              styles.permissionItem,
              index < permissions.length - 1 && styles.borderBottom,
            ]}
          >
            <View style={styles.textContainer}>
              <Text style={styles.permissionName}>{permission.name}</Text>
              <Text style={styles.description}>{permission.description}</Text>
            </View>
            <Text style={styles.status}>{permission.status}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.button} onPress={handleOpenSettings}>
        <Text style={styles.buttonText}>
          {language === 'en'
            ? 'Update Device Settings'
            : language === 'es'
            ? 'Actualizar configuración del dispositivo'
            : language === 'ko'
            ? '디바이스 설정 업데이트'
            : 'デバイス設定を更新'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
  },
  permissionsList: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  permissionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  borderBottom: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5E5',
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  permissionName: {
    fontFamily: 'Figtree-Regular',
    fontSize: 16,
    lineHeight: 19,
    color: '#000',
    marginBottom: 4,
  },
  description: {
    fontFamily: 'Figtree-Regular',
    fontSize: 14,
    lineHeight: 17,
    color: '#666',
  },
  status: {
    fontFamily: 'Figtree-Regular',
    fontSize: 14,
    lineHeight: 17,
    color: '#01B6CD',
  },
  button: {
    backgroundColor: '#01B6CD',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: {
    fontFamily: 'Figtree-Regular',
    color: '#fff',
    fontSize: 16,
    lineHeight: 19,
  },
});

export default DevicePermissions;