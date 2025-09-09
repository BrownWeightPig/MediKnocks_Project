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

// Loading screen that connects user to Sendbird after login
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


  // Navigation helper that only allows specific routes
  const restrictedNavigate = (route: any) => {
    if (route === Routes.ChooseClinic) {
      navigation.navigate(route);
    } else {
      console.warn('Navigation blocked to:', route);
    }
  };


  // Block hardware back button on this screen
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

  // Fetch user profile from server and prepare for Sendbird connection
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


        // Format email for Sendbird user ID and create display name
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

  // Initiate Sendbird connection with retry logic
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

  // Connect to Sendbird SDK with user credentials
  const connect = async (userId: string, nickname: string, token?: string) => {
    logger.log('Try connecting...');
    try {
      setConnecting(true);

      const user = await sdk.connect(userId, token);
      setUser(user);
      logger.log('Connected successfully:', user);

      // Store user locally and update profile information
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

      // Handle offline mode and cache errors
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