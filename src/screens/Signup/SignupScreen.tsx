// 회원가입 초기 화면 - 언어 선택 화면 (현재 사용되지 않는 것으로 보임, LoginDetailScreen과 중복)
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAppNavigation, Routes } from '../../libs/navigation';

// 언어 선택 화면 컴포넌트 (미사용 상태로 보임)
const LoginDetailScreen: React.FC = () => {
  const [selectedLanguage, setSelectedLanguage] = useState<string>('');
  const { navigation } = useAppNavigation();

  const handleLanguageSelect = (language: string) => {
    setSelectedLanguage(language);
  };

  const handleContinue = () => {
    // Continue with selected language logic
    console.log(selectedLanguage);
    navigation.navigate(Routes.CreateAccount);
  };

  return (
    <View style={styles.container}>
      
      <Text style={styles.title}>Choose your language</Text>
      <Text style={styles.subtitle}>Be guided in a language that you are familiar with.</Text>

      <TouchableOpacity
        style={[styles.languageButton, selectedLanguage === 'Lingua Latina' && styles.selectedLanguage]}
        onPress={() => handleLanguageSelect('Lingua Latina')}
      >
        <Text style={styles.languageText}>Lingua Latina</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.languageButton, selectedLanguage === 'English' && styles.selectedLanguage]}
        onPress={() => handleLanguageSelect('English')}
      >
        <Text style={styles.languageText}>English</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.continueButton, selectedLanguage === '' && styles.disabledButton]}
        onPress={handleContinue}
        disabled={selectedLanguage === ''}
      >
        <Text style={styles.continueButtonText}>Continue</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 10,
    marginTop: 90,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 90,
  },
  languageButton: {
    height: 40,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'grey',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedLanguage: {
    borderColor: '#5C7CFA',
  },
  languageText: {
    fontSize: 14,
  },
  continueButton: {
    marginTop: 110,
    height: 40,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  continueButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  disabledButton: {
    backgroundColor: '#007AFF55',
  },
});

export default LoginDetailScreen;
