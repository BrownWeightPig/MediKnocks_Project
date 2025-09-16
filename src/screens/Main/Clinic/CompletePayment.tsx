// Payment completion confirmation screen with sound and vibration feedback
import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Dimensions, PixelRatio, Platform, Vibration, NativeModules } from 'react-native';
import { useAppNavigation, Routes } from '../../../libs/navigation';
import { useLanguage } from '../../../contexts/LanguageContext';
import Sound from 'react-native-sound';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = (size: number) => Math.round(PixelRatio.roundToNearestPixel(size * (SCREEN_WIDTH / 390)));

const CompletePayment: React.FC = () => {
  const { navigation } = useAppNavigation();
  const { language } = useLanguage();

  const texts = {
    en: {
      payComplete: 'Payment complete!',
      wait: `If you wait a moment, you'll match the doctor\nPlease wait a moment`,
      ok: 'OK',
    },
    es: {
      payComplete: 'Pago completado',
      wait: 'Espere hasta que llegue la llamada del Dr.',
      ok: 'OK',
    },
    ko: {
      payComplete: '결제가 완료되었습니다',
      wait: '의사 전화가 올 때까지 기다려 주세요',
      ok: '확인',
    },
    jp: {
      payComplete: '決済完了しました',
      wait: '医師とマッチングするまで\nしばらくお待ちください',
      ok: 'OK',
    },
  };

  const currentTexts = texts[language];

  // Play completion sound
  const playSound = () => {
    Sound.setCategory('Playback');
    const soundName = Platform.OS === 'android' ? 'complete_payment.mp3' : 'complete_payment.mp3';
    const sound = new Sound(soundName, Sound.MAIN_BUNDLE, (error) => {
      if (error) {
        console.log('Failed to load sound', error);
        return;
      }
      
      sound.play((success) => {
        if (success) {
          console.log('Sound played successfully');
        } else {
          console.log('Sound did not play successfully');
        }
        sound.release();
      });
    });
    return sound;
  };

  // Handle notification based on platform and ringer mode
  useEffect(() => {
    let sound: Sound | undefined;

    const notifyUser = async () => {
      if (Platform.OS === 'ios') {
        sound = playSound();
        Vibration.vibrate(500);
      } else {
        try {
          const { AudioManager } = NativeModules;
          const ringerMode = await AudioManager.getRingerMode();
          
          switch (ringerMode) {
            case 'normal':
              sound = playSound();
              break;
            case 'vibrate':
              Vibration.vibrate(500);
              break;
            case 'silent':
              break;
          }
        } catch (error) {
          console.error('Error getting ringer mode:', error);
          Vibration.vibrate(500);
        }
      }
    };

    notifyUser();

    return () => {
      if (sound) {
        sound.release();
      }
    };
  }, []);

  // Navigate to channel list on OK button press
  const handleOkPress = () => {
    navigation.navigate(Routes.GroupChannelList);
  };

  return (
    <View style={styles.container}>
      <Image source={require('../../../assets/complete_payment.png')} style={styles.checkImage} />
      <Text style={styles.title}>{currentTexts.payComplete}</Text>
      <Text style={styles.waitText}>{currentTexts.wait}</Text>

      <TouchableOpacity style={styles.okButton} onPress={handleOkPress}>
        <Text style={styles.okButtonText}>{currentTexts.ok}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: scale(20),
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 40,
    lineHeight: 44,
    color: '#01B6CD',
    fontFamily: 'Figtree-ExtraBold',
    marginTop: 30,
    marginBottom: scale(30),
  },
  waitText: {
    fontSize: 16,
    lineHeight: 20,
    color: '#839699',
    marginBottom: scale(100),
    fontFamily: 'Figtree-Regular',
    textAlign: 'center'
  },
  additionalInfoText: {
    fontSize: scale(20),
    color: '#6B7677',
    textAlign: 'center',
    paddingVertical: scale(30),
    fontFamily: 'Figtree-Regular',
  },
  checkImage: {
    width: scale(268),
    height: scale(268),
    marginHorizontal: scale(20),
  },
  okButton: {
    width: '100%',
    height: scale(60),
    backgroundColor: '#01B6CD',
    borderRadius: scale(50),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: scale(80),
  },
  okButtonText: {
    color: 'white',
    fontSize: scale(24),
    lineHeight: scale(29),
    fontFamily: 'Figtree-SemiBold',
  },
});

export default CompletePayment;