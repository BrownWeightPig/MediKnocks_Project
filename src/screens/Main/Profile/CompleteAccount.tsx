// Password update success screen with animated confirmation
import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { useAppNavigation, Routes } from '../../../libs/navigation';
import { useLanguage } from '../../../contexts/LanguageContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 390;

const CompleteAccount: React.FC = () => {
  const { navigation } = useAppNavigation();
  const { language } = useLanguage();

  // Navigate back to profile screen
  const handleBackToProfile = () => {
    navigation.navigate(Routes.Profile);
  };

  return (
    <View style={styles.container}>
      <Image
        source={require('../../../assets/Complete_Account.gif')}
        style={styles.gif}
      />

      <Text style={styles.title}>
        {language === 'en' ? 'Password\nUpdated!' : '¡Contraseña\nActualizada!'}
      </Text>
      <Text style={styles.subtitle}>
        {language === 'en' ? 'Your password has been\nsuccessfully updated!' : '¡Tu contraseña ha sido\nactualizada exitosamente!'}
      </Text>

      <TouchableOpacity style={styles.button} onPress={handleBackToProfile}>
        <Text style={styles.buttonText}>
          {language === 'en' ? 'Back to Profile' : 'Volver al Perfil'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  gif: {
    width: 200 * scale,
    height: 200 * scale,
    marginBottom: 30 * scale,
  },
  title: {
    fontSize: 55 * scale,
    fontFamily: 'Figtree-ExtraBold',
    color: '#2E7C9A',
    marginBottom: 20 * scale,
    textAlign: 'center'
  },
  subtitle: {
    fontSize: 20 * scale,
    color: '#2F3637',
    textAlign: 'center',
    marginBottom: 50 * scale,
    fontFamily: 'Figtree-Regular',
  },
  button: {
    backgroundColor: '#01B6CD',
    width: '80%',
    borderRadius: 10 * scale,
    paddingVertical: 15 * scale,
    paddingHorizontal: 20 * scale,
  },
  buttonText: {
    color: '#fff',
    fontSize: 24 * scale,
    fontFamily: 'Figtree-Bold',
    textAlign: 'center',
  },
});

export default CompleteAccount;
