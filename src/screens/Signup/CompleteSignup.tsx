// 회원가입 완료 화면
import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Image, Dimensions,
  Animated, Vibration, Platform
} from 'react-native';
import Sound from 'react-native-sound';
import { useAppNavigation, Routes } from '../../libs/navigation';
import { useLanguage } from '../../contexts/LanguageContext';
import { normalize, normalizeFont, normalizeHeight } from '../Main/Clinic/ChooseClinicScreen';
import { CommonActions } from '@react-navigation/native';

const CompleteSignup: React.FC = () => {
  const { navigation } = useAppNavigation();
  const { language } = useLanguage();

  const texts = {
    en: {
      welcome1: 'Welcome to',
      welcome2: 'MediKnocks!',
      tagline: 'Your first step toward better health',
      login: 'Start MediKnocks!',
    },
    ko: {
      welcome1: 'MediKnocks에 오신 것을',
      welcome2: '환영합니다!',
      tagline: '건강을 향한 첫걸음',
      login: 'MediKnocks 시작하기',
    },
    es: {
      welcome1: 'Bienvenido a',
      welcome2: 'MediKnocks!',
      tagline: 'Tu primer paso hacia una mejor salud',
      login: 'Iniciar sesión',
    },
    jp: {
      welcome1: 'MediKnocksへ',
      welcome2: 'ようこそ！',
      tagline: '健康への第一歩',
      login: 'MediKnocksを始める',
    },
  };
  


  const currentTexts = texts[language];

  // 애니메이션 값
  const groupTranslateY = useRef(new Animated.Value(50)).current;
  const groupOpacity = useRef(new Animated.Value(0)).current;
  const buttonTranslateY = useRef(new Animated.Value(50)).current;
  const buttonOpacity = useRef(new Animated.Value(0)).current;

  // 애니메이션 실행
  const animate = () => {
    const duration = 1000;
    const delay = 100;
  
    Animated.sequence([
      Animated.parallel([
        Animated.timing(groupTranslateY, {
          toValue: 0,
          duration: duration,
          useNativeDriver: true,
        }),
        Animated.timing(groupOpacity, {
          toValue: 1,
          duration: duration,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(buttonTranslateY, {
          toValue: 0,
          duration: duration,
          delay: delay,
          useNativeDriver: true,
        }),
        Animated.timing(buttonOpacity, {
          toValue: 1,
          duration: duration,
          delay: delay,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  };
  
  useEffect(() => {
    animate();
    playSound();
    return () => {
      soundRef.current?.stop();
      soundRef.current?.release();
      soundRef.current = null;
      Vibration.cancel();
    };
  }, []);

  // 효과음 재생
  const soundRef = useRef<Sound | null>(null);
  const playSound = () => {
    Sound.setCategory('Playback');
    const soundName = Platform.OS === 'android' ? 'clab_cut.mp3' : 'clab_cut.mp3';
    soundRef.current = new Sound(soundName, Sound.MAIN_BUNDLE, (error) => {
      if (error) {
        console.log('사운드 로드 실패', error);
        return;
      }
      soundRef.current?.play((success) => {
        if (!success) console.log('사운드 재생 실패');
      });
    });
  };

  // 로그인 화면으로 이동
  const handleLoginPress = () => {
    soundRef.current?.stop(() => {
      soundRef.current?.release();
      soundRef.current = null;
    });
    Vibration.cancel();
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          { name: Routes.LoginDetail, params: { from: 'CompleteSignup' } },
        ],
      })
    );
  };

  return (
    <View style={styles.container}>
      <Animated.View style={{
        transform: [{ translateY: groupTranslateY }],
        opacity: groupOpacity,
        alignItems: 'center'
      }}>
        <Image
          source={require('../../assets/complete_signup.png')}
          style={styles.checkImage}
          resizeMode="contain"
        />
        <Text style={styles.welcome1}>{currentTexts.welcome1}</Text>
        <Text style={styles.welcome2}>{currentTexts.welcome2}</Text>
        <Text style={styles.tagline}>{currentTexts.tagline}</Text>
      </Animated.View>

      <Animated.View style={{
        transform: [{ translateY: buttonTranslateY }],
        opacity: buttonOpacity,
      }}>
        <TouchableOpacity style={styles.loginButton} onPress={handleLoginPress}>
          <Text style={styles.loginButtonText}>{currentTexts.login}</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: normalize(20),
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentContainer: {
    alignItems: 'center',
  },
  checkImage: {
    width: SCREEN_WIDTH * 0.6,
    height: SCREEN_WIDTH * 0.6,
  },
  welcome1: {
    fontSize: 34,
    fontFamily: 'Figtree-SemiBold',
    color: '#01B6CD',
    textAlign: 'center',
    lineHeight: 42,
  },
  welcome2: {
    fontSize: 46,
    fontFamily: 'Figtree-ExtraBold',
    color: '#01B6CD',
    textAlign: 'center',
    marginTop: normalizeHeight(5),
    marginBottom: normalizeHeight(20),
    lineHeight: 54,
  },
  tagline: {
    fontSize: 14,
    fontFamily: 'Figtree-Regular',
    color: '#5E5E5E',
    textAlign: 'center',
    marginBottom: normalizeHeight(50),
    lineHeight: 20,
  },
  loginButton: {
    backgroundColor: '#01B6CD',
    width: normalize(342),
    paddingVertical: 15,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 100,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: normalizeFont(24),
    fontFamily: 'Figtree-Bold',
    lineHeight: normalizeFont(30),
  },
});

export default CompleteSignup;