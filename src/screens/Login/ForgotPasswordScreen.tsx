import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useAppNavigation } from '../../libs/navigation';
import { Routes } from '../../libs/navigation';
import { sendResetPasswordEmail } from '../../../Firebase';
import { useLanguage } from '../../contexts/LanguageContext';
import axios from 'axios';
import { APP_IP, APP_PORT } from '../../../App';

type ForgotPasswordScreenProps = {
  navigation: ReturnType<typeof useAppNavigation>;
};

// Screen for password reset via email
const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = () => {
  const { navigation } = useAppNavigation();
  const { language } = useLanguage();

  const [email, setEmail] = useState<string>('');
  const [emailError, setEmailError] = useState<string>('');
  const [emailFocused, setEmailFocused] = useState<boolean>(false);

  // Basic email format validation
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    return emailRegex.test(email);
  };

  // Send password reset email if user exists in database
  const handleContinue = async () => {
    if (!validateEmail(email)) {
      setEmailError(
        language === 'en' ? 'Please check your email.' : 
        language === 'es' ? 'Por favor verifique su correo electrónico.' :
        language === 'ko' ? '이메일을 확인해 주세요.' :
        'メールアドレスを確認してください。'
      );
      return;
    }
    setEmailError('');
  
    try {
      // Check if email is registered in database
      const response = await axios.post(
        `http://${APP_IP}:${APP_PORT}/SocialLogin`,
        { email: email.trim() },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );
  
      if (!response.data.success) {
        setEmailError(
          language === 'en' ? 'Email address is not registered' :
          language === 'es' ? 'La dirección de correo electrónico no está registrada' :
          language === 'ko' ? '등록되지 않은 이메일 주소입니다' :
          '登録されていないメールアドレスです'
        );
        return;
      }
  
      // Send Firebase password reset email
      await sendResetPasswordEmail(email.trim());
      Alert.alert(
        language === 'en' ? 'Email Sent' : 
        language === 'es' ? 'Correo enviado' :
        language === 'ko' ? '이메일 발송 완료' :
        'メール送信完了',
        language === 'en' ? `The reset email has been sent to ${email.trim()}` :
        language === 'es' ? `El correo de restablecimiento se ha enviado a ${email.trim()}` :
        language === 'ko' ? `비밀번호 재설정 이메일이 ${email.trim()}(으)로 발송되었습니다` :
        `パスワードリセットメールを${email.trim()}に送信しました`,
        [{ text: 'OK', onPress: () => navigation.navigate(Routes.LoginDetail) }]
      );
    } catch (error) {
      setEmailError(
        language === 'en' ? 'Failed to send reset email. Please try again.' :
        language === 'es' ? 'No se pudo enviar el correo de restablecimiento. Por favor, inténtelo de nuevo.' :
        language === 'ko' ? '이메일 발송에 실패했습니다. 다시 시도해 주세요.' :
        'メールの送信に失敗しました。もう一度お試しください。'
      );
      console.error(error);
    }
  };
  

  const texts = {
    en: {
      title: 'Forgot your password?',
      subtitle: 'Please enter your email address that you entered when you signed up.',
      emailPlaceholder: 'Email Address',
      continueButton: 'Next',
      emailError: 'Please check your email.',
      emailSent: 'Email Sent',
      emailSentMessage: (email: string) => `The reset email has been sent to ${email}`,
      emailSendError: 'Failed to send reset email. Please try again.',
    },
    es: {
      title: '¿Olvidaste tu contraseña?',
      subtitle: 'Por favor, ingresa tu dirección de correo electrónico y número de teléfono que usaste al registrarte.',
      emailPlaceholder: 'Dirección de correo electrónico',
      continueButton: 'Continuar',
      emailError: 'Por favor verifique su correo electrónico.',
      emailSent: 'Correo enviado',
      emailSentMessage: (email: string) => `El correo de restablecimiento se ha enviado a ${email}`,
      emailSendError: 'No se pudo enviar el correo de restablecimiento. Por favor, inténtelo de nuevo.',
    },
    ko: {
      title: '비밀번호를 잊으셨나요?',
      subtitle: '가입 시 입력하신 이메일 주소를 입력해 주세요.',
      emailPlaceholder: '이메일 주소',
      continueButton: '다음',
      emailError: '이메일을 확인해 주세요.',
      emailSent: '이메일 발송 완료',
      emailSentMessage: (email: string) => `비밀번호 재설정 이메일이 ${email}(으)로 발송되었습니다`,
      emailSendError: '이메일 발송에 실패했습니다. 다시 시도해 주세요.',
    },
    jp: {
      title: 'パスワードをお忘れですか？',
      subtitle: '登録時に入力したメールアドレスを入力してください。',
      emailPlaceholder: 'メールアドレス',
      continueButton: '次へ',
      emailError: 'メールアドレスを確認してください。',
      emailSent: 'メール送信完了',
      emailSentMessage: (email: string) => `パスワードリセットメールを${email}に送信しました`,
      emailSendError: 'メールの送信に失敗しました。もう一度お試しください。',
    },
  };

  const currentTexts = texts[language];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.innerContainer}>
          <Text style={styles.title}>{currentTexts.title}</Text>
          <Text style={styles.subtitle}>{currentTexts.subtitle}</Text>
          <View
            style={[
              styles.inputContainer,
              emailFocused ? styles.focusedInputContainer : null,
              !emailFocused && email.length > 0 ? styles.blackBorderInputContainer : null,
              emailError ? styles.invalidInputContainer : null
            ]}
          >
            <Image
              source={email.length > 0 ? require('../../assets/email_icon_active.png') : require('../../assets/email_icon.png')}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, emailError ? styles.invalidInput : null]}
              onChangeText={setEmail}
              value={email}
              placeholder={currentTexts.emailPlaceholder}
              keyboardType="email-address"
              placeholderTextColor="#aaaaaa"
              onFocus={() => setEmailFocused(true)}
              onBlur={() => setEmailFocused(false)}
            />
            {email.length > 0 && (
              <TouchableOpacity onPress={() => setEmail('')}>
                <Image source={require('../../assets/clear_icon.png')} style={styles.clearIcon} />
              </TouchableOpacity>
            )}
          </View>
          {emailError !== '' && <Text style={styles.errorText}>{emailError}</Text>}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.ContinueButton, !validateEmail(email) && styles.disabledButton]}
              onPress={handleContinue}
              disabled={!validateEmail(email)}
            >
              <Text style={styles.ContinueButtonText}>{currentTexts.continueButton}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 32,
  },
  innerContainer: {
    flex: 1,
  },
  title: {
    fontSize: 40,
    lineHeight: 45,
    marginBottom: 20,
    marginTop: 28,
    fontFamily: 'Figtree-Regular',
    color: '#2F3637',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 19,
    marginBottom: 76,
    fontFamily: 'Corbel Regular',
    color: '#2F3637',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    borderBottomWidth: 5/3,
    borderBottomColor: '#d3d3d3',
    backgroundColor: 'white',
  },
  focusedInputContainer: {
    borderBottomColor: '#01B6CD',
  },
  blackBorderInputContainer: {
    borderBottomColor: 'black',
  },
  invalidInputContainer: {
    borderBottomColor: 'red',
  },
  inputIcon: {
    width: 45,
    height: 45,
  },
  input: {
    flex: 1,
    borderBottomWidth: 0,
    backgroundColor: 'white',
    fontSize: 18,
    lineHeight: 20,
    fontFamily: 'Figtree-Regular',
  },
  clearIcon: {
    width: 45,
    height: 45,
  },
  invalidInput: {
    borderColor: 'red',
  },
  ContinueButton: {
    width: '100%',
    height: 60,
    backgroundColor: '#01B6CD',
    alignItems: 'center',
    borderRadius: 50,
    marginTop: 272,
    justifyContent: 'center',
  },
  ContinueButtonText: {
    color: 'white',
    fontSize: 24,
    fontFamily: 'Figtree-Bold',
    justifyContent: 'center',
  },
  errorText: {
    color: 'red',
    marginBottom: 10,
  },
  disabledButton: {
    backgroundColor: '#9CABAD',
  },
  buttonContainer: {
    marginBottom: 100,
  },

});

export default ForgotPasswordScreen;
