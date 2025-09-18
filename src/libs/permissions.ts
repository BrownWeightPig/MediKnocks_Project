import { Permission, PERMISSIONS, requestMultiple, requestNotifications } from 'react-native-permissions';
import { Platform } from 'react-native';
import { logger } from './logger';

class PermissionHandler {
  // 기본 권한 목록 가져오기
  get basicPermissions() {
    const permissions: Permission[] = [];

    if (Platform.OS === 'android') {
      // Android 기본 권한 설정
      permissions.push(PERMISSIONS.ANDROID.CAMERA, PERMISSIONS.ANDROID.RECORD_AUDIO, PERMISSIONS.ANDROID.BLUETOOTH_CONNECT);

      // Android 버전별 미디어 권한 설정
      if (Platform.Version > 32) {
        permissions.push(
          PERMISSIONS.ANDROID.READ_MEDIA_AUDIO
        );
      } else if (Platform.Version > 28) {
        permissions.push(PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE);
      } else {
        permissions.push(PERMISSIONS.ANDROID.WRITE_EXTERNAL_STORAGE, PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE);
      }
    }

    if (Platform.OS === 'ios') {
      // iOS 기본 권한 설정
      permissions.push(PERMISSIONS.IOS.CAMERA, PERMISSIONS.IOS.PHOTO_LIBRARY, PERMISSIONS.IOS.MICROPHONE);
    }

    return permissions;
  }

  // 모든 권한 요청
  async requestPermissions() {
    const results = await requestMultiple(this.basicPermissions);
    logger.log(`basic permission results:\n${JSON.stringify(results, null, 2)}`);

    const result = await requestNotifications([]);
    logger.log(`notification permission result:\n${JSON.stringify(result, null, 2)}`);

    return {
      notification: result.status === 'granted' || result.status === 'limited',
      others: Object.values(results).every(it => it === 'granted' || it === 'limited'),
    };
  }
}

export const permissionHandler = new PermissionHandler();
