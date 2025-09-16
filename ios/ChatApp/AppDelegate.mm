#import "AppDelegate.h"
#import <Firebase.h>
#import <RNCPushNotificationIOS.h>
#import <React/RCTBundleURLProvider.h>
#import <UserNotifications/UserNotifications.h>
#import <React/RCTBridge.h>
#import <React/RCTBundleURLProvider.h>
#import <React/RCTRootView.h>
#import <React/RCTLinkingManager.h> // Deep linking을 사용하는 경우 필요
#import <UIKit/UIKit.h> // 필수: UIApplication 선언
#import <React/RCTUtils.h> // 필요 시 추가: RCTSharedApplication 선언
#import "RNGoogleSignin.h"

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions {
  [FIRApp configure];
  self.moduleName = @"ChatApp";
  self.initialProps = @{};
  
  // 알림 delegate 설정
  [UNUserNotificationCenter currentNotificationCenter].delegate = self;
  
  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

- (NSURL *)sourceURLForBridge:(RCTBridge *)bridge {
#if DEBUG
  return [[RCTBundleURLProvider sharedSettings] jsBundleURLForBundleRoot:@"index"];
#else
  return [[NSBundle mainBundle] URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

// 포그라운드 알림 처리를 위한 delegate 메서드 수정
- (void)userNotificationCenter:(UNUserNotificationCenter *)center 
       willPresentNotification:(UNNotification *)notification 
         withCompletionHandler:(void (^)(UNNotificationPresentationOptions options))completionHandler {
           
  // 알림 수신 로그
  NSLog(@"========================================");
  NSLog(@"🔔🔔🔔 iOS 알림 수신됨 (Native) 🔔🔔🔔");
  NSLog(@"Title: %@", notification.request.content.title);
  NSLog(@"Body: %@", notification.request.content.body);
  NSLog(@"UserInfo: %@", notification.request.content.userInfo);
  NSLog(@"========================================");
  
  // 알림 데이터 가져오기
  NSDictionary *userInfo = notification.request.content.userInfo;
  
  // 현재 라우트 정보 가져오기 - RN 브릿지를 통해
  NSString *currentRoute = [self getCurrentRouteName];
  NSString *currentChannelUrl = [self getCurrentChannelUrl];
  
  // sendbird 알림인지 확인하고 channel_url 비교
  if (userInfo[@"channel_url"]) {
    NSString *notificationChannelUrl = userInfo[@"channel_url"];
    
    // GroupChannel 화면이고 같은 채널을 보고 있다면 알림 표시하지 않음
    if ([currentRoute isEqualToString:@"GroupChannel"] && 
        [currentChannelUrl isEqualToString:notificationChannelUrl]) {
      completionHandler(UNNotificationPresentationOptionNone);
      return;
    }
  }
  
  // 다른 경우에는 알림 표시
  completionHandler(UNNotificationPresentationOptionBanner | 
                   UNNotificationPresentationOptionList | 
                   UNNotificationPresentationOptionSound);
}

// 현재 라우트 이름을 가져오는 메서드
- (NSString *)getCurrentRouteName {
  return [NSString stringWithFormat:@"%@", 
    [[[UIApplication sharedApplication] delegate].window.rootViewController.presentedViewController description]];
}

// 현재 채널 URL을 가져오는 메서드
- (NSString *)getCurrentChannelUrl {
  // RN에서 현재 채널 URL을 가져오는 로직 구현 필요
  // RCTBridge를 통해 JS와 통신
  return @"";  // 실제 구현 필요
}

// 알림 응답 처리
- (void)userNotificationCenter:(UNUserNotificationCenter *)center 
didReceiveNotificationResponse:(UNNotificationResponse *)response 
         withCompletionHandler:(void (^)(void))completionHandler {
  [RNCPushNotificationIOS didReceiveNotificationResponse:response];
  completionHandler();
}

// 원격 알림 등록 성공 시
- (void)application:(UIApplication *)application 
didRegisterForRemoteNotificationsWithDeviceToken:(NSData *)deviceToken {
  [RNCPushNotificationIOS didRegisterForRemoteNotificationsWithDeviceToken:deviceToken];
}

// 백그라운드 알림 수신
- (void)application:(UIApplication *)application 
didReceiveRemoteNotification:(NSDictionary *)userInfo
fetchCompletionHandler:(void (^)(UIBackgroundFetchResult))completionHandler {
  NSLog(@"========================================");
  NSLog(@"🔔🔔🔔 iOS 알림 수신됨 (Background) 🔔🔔🔔");
  NSLog(@"UserInfo: %@", userInfo);
  NSLog(@"========================================");
  
  [RNCPushNotificationIOS didReceiveRemoteNotification:userInfo fetchCompletionHandler:completionHandler];
}

// 원격 알림 등록 실패 시
- (void)application:(UIApplication *)application 
didFailToRegisterForRemoteNotificationsWithError:(NSError *)error {
  [RNCPushNotificationIOS didFailToRegisterForRemoteNotificationsWithError:error];
}

// Google Sign-In URL 핸들링
- (BOOL)application:(UIApplication *)application
            openURL:(NSURL *)url
            options:(NSDictionary<UIApplicationOpenURLOptionsKey,id> *)options {
  // 딥링킹만 처리 (Google Sign-In은 자동으로 처리됨)
  return [RCTLinkingManager application:application openURL:url options:options];
}

@end
