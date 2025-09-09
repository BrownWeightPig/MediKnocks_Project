import Notifee, {AndroidImportance, EventType} from '@notifee/react-native';
import PushNotificationIOS from '@react-native-community/push-notification-ios';
import messaging, {FirebaseMessagingTypes} from '@react-native-firebase/messaging';
import {Platform} from 'react-native';

import {isSendbirdNotification, parseSendbirdNotification, SendbirdDataPayload} from '@sendbird/uikit-utils';

import {navigationRef, Routes} from './navigation';
import {rootContextRef} from '../contexts/RootContext';
import {runWithRetry} from './utils';
import {ConnectionState} from '@sendbird/chat';

type Unsubscribe = () => void;
type NotificationHandler = (payload: SendbirdDataPayload) => void;
type NotificationHandlers = {
  onAppOpened: NotificationHandler;
  onForeground: NotificationHandler;
  onBackground: NotificationHandler;
};

const ANDROID_NOTIFICATION_CHANNEL_ID = 'default';

class NotificationOpenHandler {
  constructor(public handlers: NotificationHandlers) {
    Notifee.createChannel({
      id: ANDROID_NOTIFICATION_CHANNEL_ID,
      name: 'Default Channel',
      importance: AndroidImportance.HIGH,
      sound: undefined,
      vibration: false,
    });
  }

  /**
   * It handles the initial notifications. (When the app is launched by tapping the notification)
   * */
  public startOnAppOpened() {
    if (Platform.OS === 'ios') {
      PushNotificationIOS.getInitialNotification().then(async notification => {
        const data = notification?.getData();
        if (data?.userInteraction === 1 && isSendbirdNotification(data)) {
          const payload = parseSendbirdNotification(data);
          this.handlers.onAppOpened(payload);
        }
      });
    }

    if (Platform.OS === 'android') {
      // NOOP
    }
  }

  /**
   * It handles the pressed notifications while in foreground.
   * */
  public startOnForeground(): Unsubscribe {
    const unsubscribes: Unsubscribe[] = [];
    
    if (Platform.OS === 'ios') {
      // FCM 메시지 핸들러
      const messageUnsubscribe = messaging().onMessage(async (message: FirebaseMessagingTypes.RemoteMessage) => {
        console.log('Foreground FCM message received:', message);
      
        if (isSendbirdNotification(message.data)) {
          const sendbird = parseSendbirdNotification(message.data);
          const currentRoute = navigationRef.getCurrentRoute();
          
          // 현재 화면이 GroupChannel이고 같은 채널을 보고 있는 경우 알림 표시하지 않음
          if (currentRoute?.name === Routes.GroupChannel) {
            const params = currentRoute.params as { channelUrl: string };
            if (params.channelUrl === sendbird.channel.channel_url) {
              return;
            }
          }
          
          // 다른 화면이거나 다른 채널을 보고 있을 때는 알림 표시
          await PushNotificationIOS.addNotificationRequest({
            id: String(sendbird.message_id),
            title: sendbird.sender?.name || 'New Message',
            body: sendbird.message,
            sound: '', // 소리 제거 (빈 문자열)
            userInfo: message.data,
          });
        }
      });
  
      // 로컬 알림 클릭 이벤트 핸들러
      const notificationUnsubscribe = () => {
        PushNotificationIOS.addEventListener('localNotification', async notification => {
          const data = notification.getData();
          if (data.userInteraction === 1 && isSendbirdNotification(data)) {
            const payload = parseSendbirdNotification(data);
            this.handlers.onForeground(payload);
          }
        });
      };
  
      unsubscribes.push(
        messageUnsubscribe,
        notificationUnsubscribe
      );
    }
    
    if (Platform.OS === 'android') {
      unsubscribes.push(
        Notifee.onForegroundEvent(async ({type, detail}) => {
          // @ts-ignore
          if (type === EventType.PRESS && detail.notification && isSendbirdNotification(detail.notification.data)) {
            const payload = parseSendbirdNotification(detail.notification.data);
            this.handlers.onForeground(payload);
          }
        }),
      );
    }
    
    return () => {
      unsubscribes.forEach(unsubscribe => unsubscribe());
    };
  }
  

  /**
   * It handles the received, pressed notifications while in background.
   * */
  public startOnBackground() {
    if (Platform.OS === 'ios') {
      // NOOP
    }

    if (Platform.OS === 'android') {
      Notifee.onBackgroundEvent(async ({type, detail}) => {
        // @ts-ignore
        if (type === EventType.PRESS && detail.notification && isSendbirdNotification(detail.notification.data)) {
          const payload = parseSendbirdNotification(detail.notification.data);
          this.handlers.onBackground(payload);
        }
      });

      messaging().setBackgroundMessageHandler(async (message: FirebaseMessagingTypes.RemoteMessage) => {
        if (isSendbirdNotification(message.data)) {
          const sendbird = parseSendbirdNotification(message.data);
          await this.displayNotification(sendbird, message.data);
        }
      });

      // Add foreground message handler
      messaging().onMessage(async (message: FirebaseMessagingTypes.RemoteMessage) => {
        console.log('Message handled in the background/quit state!', message);
        if (isSendbirdNotification(message.data)) {
          const sendbird = parseSendbirdNotification(message.data);
          await this.displayNotification(sendbird, message.data);
        }
      });
    }
  }

  private async displayNotification(sendbird: SendbirdDataPayload, data: any) {
    const currentRoute = navigationRef.getCurrentRoute()?.name;
    const isGroupChannelScreen = currentRoute === Routes.GroupChannel;
  
    // GroupChannelScreen에서 알림 표시 생략
    if (isGroupChannelScreen) return;
  
    await Notifee.displayNotification({
      id: String(sendbird.message_id),
      title: `${sendbird.sender?.name}`,
      body: sendbird.message,
      data: data,
      android: {
        channelId: ANDROID_NOTIFICATION_CHANNEL_ID,
        importance: AndroidImportance.HIGH,
        largeIcon: sendbird.sender?.profile_url || sendbird.channel.channel_url,
        circularLargeIcon: true,
        pressAction: { id: 'default' },
        showTimestamp: true,
        timestamp: sendbird.created_at,
        sound: undefined,
      },
    });
  
    if (Platform.OS === 'ios') {
      PushNotificationIOS.addNotificationRequest({
        id: String(sendbird.message_id),
        title: `${sendbird.sender?.name}`,
        body: sendbird.message,
        sound: '', // iOS 소리 제거 (빈 문자열)
        userInfo: data,
      });
    }
  }
}  
export const notificationHandler = new NotificationOpenHandler({
  /**
   * Handle the case where the notification popup is tapped while in the "quit state"
   * */
  onAppOpened: async payload => {
    navigateToChannel(payload);
  },
  /**
   * Handle the case where the notification popup is tapped while in the "foreground"
   * */
  onForeground: async payload => {
    navigateToChannel(payload);
  },
  /**
   * Handle the case where the notification popup is tapped while in the "background"
   * */
  onBackground: async payload => {
    navigateToChannel(payload);
  },
});

const navigateToChannel = (payload: SendbirdDataPayload) => {
  runWithRetry(() => {
    if (navigationRef.isReady() && rootContextRef.isReady() && rootContextRef.current?.sdk.connectionState === ConnectionState.OPEN) {
      navigationRef.navigate(Routes.GroupChannel, {channelUrl: payload.channel.channel_url});
      return true;
    }

    return false;
  });
};