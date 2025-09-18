import React, { useEffect, useState, useContext } from 'react';
import { ActivityIndicator, StyleSheet, Platform, BackHandler } from 'react-native';
import { useRootContext } from '../../contexts/RootContext';
import { useAppNavigation, Routes } from '../../libs/navigation';
import { UserContext, UserContextType } from '../../contexts/UserContext';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../../libs/logger';
import { authHandler } from '../../libs/auth';
import { isCacheRestrictedError } from '../../libs/utils';
import { useFocusEffect } from '@react-navigation/native';
import DeviceInfo from 'react-native-device-info';
import { APP_IP, APP_PORT } from '../../../App';

// 로그인 후 Sendbird에 연결하는 로딩 화면
const ConnectScreen = () => {
  const { navigation } = useAppNavigation();
  const { sdk, setUser } = useRootContext();
  const { userInfo, setUserInfo } = useContext(UserContext) as UserContextType;

  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [state, setState] = useState({
    id: '',
    nickname: '',
    accessToken: '',
  });

  const [retryCount, setRetryCount] = useState(0);
  const MAX_RETRY = 3;


  // 특정 경로만 허용하는 네비게이션 헬퍼
  const restrictedNavigate = (route: any) => {
    if (route === Routes.ChooseClinic) {
      navigation.navigate(route);
    } else {
      console.warn('Navigation blocked to:', route);
    }
  };


  // 이 화면에서 하드웨어 뒤로가기 버튼 차단
  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        return true;
      };

      BackHandler.addEventListener('hardwareBackPress', onBackPress);

      return () => {
        BackHandler.removeEventListener('hardwareBackPress', onBackPress);
      };
    }, [])
  );

  // 서버에서 사용자 프로필 가져와서 Sendbird 연결 준비
  useEffect(() => {
    const fetchUserInfo = async () => {
      try {
        const response = await axios.post(`http://${APP_IP}:${APP_PORT}/UserProfile`, { email: userInfo.email });
        const user = response.data.user;
        const AxiosuserInfo = response.data.userInfo;

        setUserInfo({
          email: user.user_email,
          password: user.user_password,
          firstName: AxiosuserInfo.user_firstname,
          lastName: AxiosuserInfo.user_lastname,
          birth: `${AxiosuserInfo.user_birth[0]?.user_day}/${AxiosuserInfo.user_birth[0]?.user_month}/${AxiosuserInfo.user_birth[0]?.user_year}`,
          gender: AxiosuserInfo.user_gender,
          address: AxiosuserInfo.user_live[0]?.user_address,
          address2: AxiosuserInfo.user_live[0]?.user_address2,
          city: AxiosuserInfo.user_live[0]?.user_city,
          state: AxiosuserInfo.user_live[0]?.user_state,
          zipCode: AxiosuserInfo.user_live[0]?.user_zipcode,
          medication: '',
          adverseDrugEffect: '',
          etc: '',
          isSocialLogin: userInfo.isSocialLogin,
          SelectMedicalDepName: '',
          writeSymptom: '',
          medicalHistory: [],
          phoneNumber: user.user_phonenumber,
        });


        // Sendbird 사용자 ID용 이메일 형식 변환 및 표시 이름 생성
        const emailForId = user.user_email.trim().replace(/@/g, '^');
        const nickname = `${AxiosuserInfo.user_firstname} ${AxiosuserInfo.user_lastname}`.trim();

        setState({
          id: emailForId,
          nickname: nickname,
          accessToken: '',
        });
      } catch (error) {
        console.error('Error fetching user profile:', error);
        setRetryCount(retryCount + 1);
      } finally {
        setLoading(false);
      }
    };

    fetchUserInfo();
  }, [retryCount]);

  useEffect(() => {
    if (!loading && state.id && state.nickname) {
      onPressConnect();
    }
  }, [loading, state.id, state.nickname]);

  // 재시도 로직이 포함된 Sendbird 연결 시작
  const onPressConnect = async () => {
    if (retryCount >= MAX_RETRY) {
      console.error('Max retries reached');
      return;
    }

    if (!state.id || !state.nickname) {
        console.warn('User ID or Nickname is not ready for connection.');
        return;
    }

    try {
      await connect(state.id.trim(), state.nickname.trim(), state.accessToken);
    } catch (error) {
      console.error('Connection error:', error);
    }
  };

  // 사용자 자격 증명으로 Sendbird SDK 연결
  const connect = async (userId: string, nickname: string, token?: string) => {
    logger.log('Try connecting...');
    try {
      setConnecting(true);

      const user = await sdk.connect(userId, token);
      setUser(user);
      logger.log('Connected successfully:', user);

      // 사용자를 로컬에 저장하고 프로필 정보 업데이트
      const postConnect: Array<PromiseLike<void>> = [];
      postConnect.push(authHandler.storeUser(user));
      postConnect.push(sdk.updateCurrentUserInfo({ nickname }).then(setUser));
      Promise.allSettled(postConnect).then(() => {
        setTimeout(() => {
          restrictedNavigate(Routes.ChooseClinic);
        }, 100);
      });
    } catch (e: any) {
      logger.error('Connect failed:', e.name, e.code, e.message);

      if (retryCount < MAX_RETRY) {
        logger.warn(`Retrying connection... (${retryCount + 1}/${MAX_RETRY})`);
        setRetryCount((prev) => prev + 1);
      } else {
        logger.error('Max retries reached. Stopping connection attempts.');
      }

      // 오프라인 모드 및 캐시 오류 처리
      if (sdk.isCacheEnabled && sdk.currentUser) {
        if (isCacheRestrictedError(e)) {
          logger.log('Connect failure and getting cache restricted error, clearing cache');
          sdk.clearCachedData();
        } else {
          setUser(sdk.currentUser);
          logger.log('Connected in offline mode');
        }
      }
    } finally {
      setConnecting(false);
    }
  };


  if (loading || connecting) return <ActivityIndicator style={StyleSheet.absoluteFill} />;

  return null;
};

const styles = StyleSheet.create({});

export default ConnectScreen;