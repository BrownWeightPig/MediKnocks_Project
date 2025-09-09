import React, { createContext, useContext, useEffect, useState } from 'react';
import SendbirdChat, { LogLevel, User } from '@sendbird/chat';
import { GroupChannelModule } from '@sendbird/chat/groupChannel';
import { OpenChannelModule } from '@sendbird/chat/openChannel';
import { ModuleNamespaces } from '@sendbird/chat/lib/__definition';
import { logger } from '../libs/logger';
import { translateToSampleLogLevel } from '../libs/utils';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// sdk와 사용자 정보, 사용자 정보를 설정하는 함수
export interface RootContextData {
  sdk: SendbirdChat & ModuleNamespaces<[GroupChannelModule, OpenChannelModule]>;
  user: User | null;
  setUser: (user: User | null) => void;
}

// app 관련 
type Props = React.PropsWithChildren<{
  appId: string;
  logLevel?: LogLevel;
}>;

export const RootContext = createContext<RootContextData | null>(null);

// 자식 컴포넌트에 RootContext 제공
export const RootContextProvider: React.FC<Props> = ({ children, appId, logLevel }) => {
  // 사용자 상태 관리
  const [user, setUser] = useState<RootContextData['user']>(null);

  // SDK 초기화 및 상태 관리
  const [sdk] = useState(() => {
    return SendbirdChat.init({
      appId,
      logLevel,
      modules: [new GroupChannelModule(), new OpenChannelModule()],
      useAsyncStorageStore: AsyncStorage,
      localCacheEnabled: true,
    });
  });

  // SDK의 로그 레벨 변경 확인 및 업데이트 (오류 수정에 도움이 됌)
  if (sdk.logLevel !== logLevel && logLevel) {
    logger.log('RootContext:', 'log level has been changed.');
    sdk.logLevel = logLevel;
  }

  logger.setLogLevel(translateToSampleLogLevel(sdk.logLevel));

  // 앱 프론트 백그라운드 관련
  useEffect(() => {
    const subscribe = AppState.addEventListener('change', state => {
      if (sdk.currentUser) {
        if (state === 'active') sdk.setForegroundState();
        if (state === 'background') sdk.setBackgroundState();
      }
    });

    return () => subscribe.remove();
  }, [sdk]);

  rootContextRef.current = { sdk, user, setUser };
  // 자식 컴포넌트에 제공
  return <RootContext.Provider value={rootContextRef.current}>{children}</RootContext.Provider>;
};

// RootContext 참조 객체, 현재 Context를 저장하고 다른 컴포넌트에 제공
export const rootContextRef = (function () {
  let current: RootContextData | null = null;
  return {
    get current() {
      if (current === null) throw Error('Please setup RootContext');
      return current;
    },
    set current(value: RootContextData | null) {
      current = value;
    },
    isReady() {
      return current !== null;
    },
  };
})();

// RootContext를 사용하는 훅
export const useRootContext = () => {
  const context = useContext(RootContext);
  if (!context) throw new Error('Not provided RootContext');
  return context;
};
