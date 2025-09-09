// Account settings screen for password change and account deletion
import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  BackHandler
} from 'react-native';
import axios from 'axios';
import { useAppNavigation, Routes } from '../../../libs/navigation';
import { useUserContext } from '../../../contexts/UserContext';
import { authInstance, updateUserPassword, reauthenticateUser } from '../../../../Firebase';
import { useLanguage } from '../../../contexts/LanguageContext';
import { APP_IP, APP_PORT } from '../../../../App';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 390;

const AccountScreen: React.FC = () => {
  const { navigation } = useAppNavigation();
  const { userInfo, setUserInfo } = useUserContext();
  const { language } = useLanguage();
  const [email, setEmail] = useState(userInfo.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [currentPasswordVisible, setCurrentPasswordVisible] = useState(false);
  const [newPasswordVisible, setNewPasswordVisible] = useState(false);
  const [confirmNewPasswordVisible, setConfirmNewPasswordVisible] = useState(false);
  const [isCurrentPasswordFocused, setIsCurrentPasswordFocused] = useState(false);
  const [isNewPasswordFocused, setIsNewPasswordFocused] = useState(false);
  const [isConfirmNewPasswordFocused, setIsConfirmNewPasswordFocused] = useState(false);

  // Multilingual text translations
  const texts = {
    en: {
      accountSetting: 'Account Setting',
      emailPlaceholder: 'Email',
      currentPasswordPlaceholder: 'Current Password',
      newPasswordPlaceholder: 'New Password',
      confirmNewPasswordPlaceholder: 'Confirm New Password',
      deleteAccount: 'Delete MediKnocks Account',
      ok: 'OK',
      deleteAccountTitle: 'Delete Account',
      deleteAccountMessage: 'Are you sure you want to delete your account?',
      deleteAccountSuccess: 'Your account has been deleted.',
      deleteAccountError: 'Failed to delete account. Please try again.',
      passwordUpdateError: 'Failed to update password. Please try again.',
      formValidationError: 'Please ensure all fields are filled and passwords match.',
    },
    es: {
      accountSetting: 'Configuración de la cuenta',
      emailPlaceholder: 'Correo Electrónico',
      currentPasswordPlaceholder: 'Contraseña Actual',
      newPasswordPlaceholder: 'Nueva Contraseña',
      confirmNewPasswordPlaceholder: 'Confirmar Nueva Contraseña',
      deleteAccount: 'Eliminar Cuenta MediKnocks',
      ok: 'Aceptar',
      deleteAccountTitle: 'Eliminar cuenta',
      deleteAccountMessage: '¿Estás seguro de que deseas eliminar tu cuenta?',
      deleteAccountSuccess: 'Tu cuenta ha sido eliminada.',
      deleteAccountError: 'No se pudo eliminar la cuenta. Inténtalo de nuevo.',
      passwordUpdateError: 'No se pudo actualizar la contraseña. Inténtalo de nuevo.',
      formValidationError: 'Asegúrate de que todos los campos estén completos y las contraseñas coincidan.',
    },
    ko: {
      accountSetting: '계정 설정',
      emailPlaceholder: '이메일',
      currentPasswordPlaceholder: '현재 비밀번호',
      newPasswordPlaceholder: '새 비밀번호',
      confirmNewPasswordPlaceholder: '새 비밀번호 확인',
      deleteAccount: 'MediKnocks 계정 삭제',
      ok: '확인',
      deleteAccountTitle: '계정 삭제',
      deleteAccountMessage: '정말 계정을 삭제하시겠습니까?',
      deleteAccountSuccess: '계정이 삭제되었습니다.',
      deleteAccountError: '계정을 삭제하지 못했습니다. 다시 시도해주세요.',
      passwordUpdateError: '비밀번호를 업데이트하지 못했습니다. 다시 시도해주세요.',
      formValidationError: '모든 필드를 작성하고 비밀번호가 일치하는지 확인하세요.',
    },
    jp: {
      accountSetting: 'アカウント設定',
      emailPlaceholder: 'メールアドレス',
      currentPasswordPlaceholder: '現在のパスワード',
      newPasswordPlaceholder: '新しいパスワード',
      confirmNewPasswordPlaceholder: '新しいパスワードの確認',
      deleteAccount: 'MediKnocksアカウントを削除',
      ok: 'OK',
      deleteAccountTitle: 'アカウント削除',
      deleteAccountMessage: '本当にアカウントを削除しますか？',
      deleteAccountSuccess: 'アカウントが削除されました。',
      deleteAccountError: 'アカウントの削除に失敗しました。もう一度お試しください。',
      passwordUpdateError: 'パスワードの更新に失敗しました。もう一度お試しください。',
      formValidationError: 'すべてのフィールドが入力され、パスワードが一致していることを確認してください。',
    },
  };

  const toggleCurrentPasswordVisibility = () => setCurrentPasswordVisible(!currentPasswordVisible);
  const toggleNewPasswordVisibility = () => setNewPasswordVisible(!newPasswordVisible);
  const toggleConfirmNewPasswordVisibility = () => setConfirmNewPasswordVisible(!confirmNewPasswordVisible);

  // Validate form fields for password change
  const isFormValid = () => {
    return currentPassword.length > 0 && newPassword.length > 0 && confirmNewPassword.length > 0 && newPassword === confirmNewPassword;
  };

  // Handle Android back button navigation
  useEffect(() => {
    const backAction = () => {
      navigation.goBack();
      return true;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);

    return () => backHandler.remove();
  }, [navigation]);
  
  // Update user password with validation
  const handlePasswordUpdate = async () => {
    if (!isFormValid()) {
      Alert.alert(
        language === 'en' ? 'Error' : 'Error',
        language === 'en' ? texts.en.formValidationError : texts.es.formValidationError
      );
      return;
    }
  
    try {
      await updateUserPassword(newPassword);
  
      setUserInfo((prevInfo) => ({
        ...prevInfo,
        password: newPassword,
      }));
      Alert.alert('Success', 'Password updated successfully');
    } catch (error) {
      Alert.alert(
        language === 'en' ? 'Error' : 'Error',
        language === 'en' ? texts.en.passwordUpdateError : texts.es.passwordUpdateError
      );
      console.error('Failed to update password:', error);
    }
  };  
  
  // Handle account deletion with confirmation
  const handleDeleteAccount = () => {
    Alert.alert(
      language === 'en'
        ? 'Delete Account'
        : language === 'es'
        ? 'Eliminar cuenta'
        : language === 'ko'
        ? '계정 삭제'
        : 'アカウント削除',
      language === 'en'
        ? 'Are you sure you want to delete your account?'
        : language === 'es'
        ? '¿Estás seguro de que deseas eliminar tu cuenta?'
        : language === 'ko'
        ? '계정을 삭제하시겠습니까?'
        : '本当にアカウントを削除しますか？',
      [
        {
          text: language === 'en' 
            ? 'Cancel' 
            : language === 'es' 
            ? 'Cancelar' 
            : language === 'ko'
            ? '취소'
            : 'キャンセル',
          style: 'cancel',
        },
        {
          text: language === 'en' 
            ? 'OK' 
            : language === 'es' 
            ? 'Aceptar' 
            : language === 'ko'
            ? '확인'
            : 'OK',
          onPress: async () => {
            try {
              const response = await axios.post(`http://${APP_IP}:${APP_PORT}/UserDeleted`, { email });
              if (response.status === 200) {
                Alert.alert(
                  language === 'en'
                    ? 'Deleted'
                    : language === 'es'
                    ? 'Eliminado'
                    : language === 'ko'
                    ? '삭제 완료'
                    : '削除完了',
                  language === 'en'
                    ? 'Your account has been deleted.'
                    : language === 'es'
                    ? 'Tu cuenta ha sido eliminada.'
                    : language === 'ko'
                    ? '계정이 삭제되었습니다.'
                    : 'アカウントが削除されました。'
                );
  
                navigation.reset({
                  index: 0,
                  routes: [{ name: Routes.LoginDetail }],
                });
              }
            } catch (error) {
              console.error('Failed to delete account:', error);
              Alert.alert(
                language === 'en' 
                  ? 'Error' 
                  : language === 'es' 
                  ? 'Error' 
                  : language === 'ko'
                  ? '오류'
                  : 'エラー',
                language === 'en'
                  ? 'Failed to delete account. Please try again.'
                  : language === 'es'
                  ? 'No se pudo eliminar la cuenta. Inténtalo de nuevo.'
                  : language === 'ko'
                  ? '계정을 삭제하지 못했습니다. 다시 시도해 주세요.'
                  : 'アカウントの削除に失敗しました。もう一度お試しください。'
              );
            }
          },
        },
      ]
    );
  };
  
  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0} 
      >
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          <View style={styles.container}>
            <Text style={[styles.sectionTitle, { fontSize: 40 * scale }]}>
              {texts[language].accountSetting}
            </Text>
            <Text style={[styles.subtitle, { fontSize: 16 * scale }]} />
  
            <View style={[styles.inputContainer, { borderBottomColor: 'black' }]}>
              <Image
                source={email.length > 0 ? require('../../../assets/email_icon_active.png') : require('../../../assets/email_icon.png')}
                style={[styles.inputIcon, { width: 45 * scale, height: 45 * scale }]}
              />
              <TextInput
                style={[styles.input, { fontSize: 18 * scale }]}
                value={email}
                placeholder={texts[language].emailPlaceholder}
                editable={false}
                placeholderTextColor="#9CABAD"
              />
            </View>
  
            {!userInfo.isSocialLogin && (
              <>
                <View
                  style={[
                    styles.inputContainer,
                    (isCurrentPasswordFocused || currentPassword.length > 0) ? styles.completedInputContainer : null,
                  ]}
                >
                  <Image
                    source={currentPassword.length > 0 ? require('../../../assets/password_icon_active.png') : require('../../../assets/password_icon.png')}
                    style={[styles.inputIcon, { width: 45 * scale, height: 45 * scale }]}
                  />
                  <TextInput
                    style={[styles.input, { fontSize: 18 * scale }]}
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    placeholder={texts[language].currentPasswordPlaceholder}
                    secureTextEntry={!currentPasswordVisible}
                    onFocus={() => setIsCurrentPasswordFocused(true)}
                    onBlur={() => setIsCurrentPasswordFocused(false)}
                    placeholderTextColor="#9CABAD"
                  />
                  <TouchableOpacity onPress={toggleCurrentPasswordVisibility}>
                    <Image
                      source={currentPasswordVisible ? require('../../../assets/show_password_icon.png') : require('../../../assets/hide_password_icon.png')}
                      style={[styles.visibilityIcon, { width: 45 * scale, height: 45 * scale }]}
                    />
                  </TouchableOpacity>
                </View>
  
                <View
                  style={[
                    styles.inputContainer,
                    (isNewPasswordFocused || newPassword.length > 0) ? styles.completedInputContainer : null,
                    (newPassword.length > 0 && newPassword === confirmNewPassword) ? styles.matchingInputContainer : null,
                  ]}
                >
                  <Image
                    source={newPassword.length > 0 ? require('../../../assets/password_icon_active.png') : require('../../../assets/password_icon.png')}
                    style={[styles.inputIcon, { width: 45 * scale, height: 45 * scale }]}
                  />
                  <TextInput
                    style={[styles.input, { fontSize: 18 * scale }]}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder={texts[language].newPasswordPlaceholder}
                    secureTextEntry={!newPasswordVisible}
                    onFocus={() => setIsNewPasswordFocused(true)}
                    onBlur={() => setIsNewPasswordFocused(false)}
                    placeholderTextColor="#9CABAD"
                  />
                  <TouchableOpacity onPress={toggleNewPasswordVisibility}>
                    <Image
                      source={newPasswordVisible ? require('../../../assets/show_password_icon.png') : require('../../../assets/hide_password_icon.png')}
                      style={[styles.visibilityIcon, { width: 45 * scale, height: 45 * scale }]}
                    />
                  </TouchableOpacity>
                </View>
  
                <View
                  style={[
                    styles.inputContainer,
                    (isConfirmNewPasswordFocused || confirmNewPassword.length > 0) ? styles.completedInputContainer : null,
                    (newPassword.length > 0 && newPassword === confirmNewPassword) ? styles.matchingInputContainer : null,
                  ]}
                >
                  <Image
                    source={confirmNewPassword.length > 0 ? require('../../../assets/password_icon_active.png') : require('../../../assets/password_icon.png')}
                    style={[styles.inputIcon, { width: 45 * scale, height: 45 * scale }]}
                  />
                  <TextInput
                    style={[styles.input, { fontSize: 18 * scale }]}
                    value={confirmNewPassword}
                    onChangeText={setConfirmNewPassword}
                    placeholder={texts[language].confirmNewPasswordPlaceholder}
                    secureTextEntry={!confirmNewPasswordVisible}
                    onFocus={() => setIsConfirmNewPasswordFocused(true)}
                    onBlur={() => setIsConfirmNewPasswordFocused(false)}
                    placeholderTextColor="#9CABAD"
                  />
                  <TouchableOpacity onPress={toggleConfirmNewPasswordVisibility}>
                    <Image
                      source={confirmNewPasswordVisible ? require('../../../assets/show_password_icon.png') : require('../../../assets/hide_password_icon.png')}
                      style={[styles.visibilityIcon, { width: 45 * scale, height: 45 * scale }]}
                    />
                  </TouchableOpacity>
                </View>
              </>
            )}
  
            <TouchableOpacity onPress={handleDeleteAccount}>
              <Text style={styles.underlineText}>
                {texts[language].deleteAccount}
              </Text>
            </TouchableOpacity>
  
            {!userInfo.isSocialLogin && (
              <TouchableOpacity
                style={[styles.okButton, isFormValid() ? styles.activeButton : styles.inactiveButton, { paddingVertical: 15 * scale }]}
                onPress={handlePasswordUpdate}
              >
                <Text style={[styles.okButtonText, { fontSize: 24 * scale }]}>
                  {texts[language].ok}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  container: {
    flex: 1,
    paddingHorizontal: 20 * scale,
    paddingTop: 10 * scale,
  },
  sectionTitle: {
    fontSize: 40 * scale,
    fontFamily: 'Figtree-Regular',
    marginTop: 30 * scale,
    marginBottom: 10 * scale,
    textAlign: 'left',
    color: 'black',
    lineHeight: 43 * scale,
  },
  subtitle: {
    fontSize: 16 * scale,
    textAlign: 'left',
    marginBottom: 40 * scale,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20 * scale,
    borderBottomWidth: 5 / 3,
    borderBottomColor: '#d3d3d3',
  },
  completedInputContainer: {
    borderBottomColor: 'black',
  },
  matchingInputContainer: {
    borderBottomColor: '#01B6CD',
  },
  inputIcon: {
    width: 45 * scale,
    height: 45 * scale,
  },
  input: {
    flex: 1,
    fontSize: 18 * scale,
    marginBottom: -5 * scale,
    fontFamily: 'Figtree-Regular',
    color:'black'
  },
  visibilityIcon: {
    width: 45 * scale,
    height: 45 * scale,
  },
  deleteButton: {
    borderRadius: 10 * scale,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'red',
    marginVertical: 20 * scale,
  },
  deleteButtonText: {
    color: 'white',
    fontSize: 20 * scale,
    fontFamily: 'Figtree-Bold',
  },
  okButton: {
    borderRadius: 10 * scale,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15 * scale,
    marginVertical: 20 * scale,
  },
  activeButton: {
    backgroundColor: '#01B6CD',
  },
  inactiveButton: {
    backgroundColor: '#9CABAD',
  },
  okButtonText: {
    color: 'white',
    fontSize: 24 * scale,
    fontFamily: 'Figtree-Bold',
  },
  underlineText: {
    textDecorationLine: 'underline',
    fontSize: 16 * scale,
    lineHeight: 18 * scale,
    color: '#6B7677',
    textAlign: 'center',
    marginTop: 60 * scale,
    fontFamily: 'Figtree-Regular'
  },
});

export default AccountScreen;
