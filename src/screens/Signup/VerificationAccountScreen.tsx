// 이메일 인증 화면 - 이메일로 전송된 인증 코드를 입력받아 계정을 확인하는 컴포넌트
import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { useAppNavigation, Routes } from '../../libs/navigation';

interface VerificationAccountScreenProps {
  navigation: ReturnType<typeof useAppNavigation>;
}

// 4자리 인증 코드 입력 화면
const VerificationAccountScreen: React.FC<VerificationAccountScreenProps> = () => {
  const { navigation } = useAppNavigation();
  const [input1, setInput1] = useState<string>('');
  const [input2, setInput2] = useState<string>('');
  const [input3, setInput3] = useState<string>('');
  const [input4, setInput4] = useState<string>('');

  // 인증 처리 함수 - 4자리 인증 코드 확인
  const handleVerify = () => {
    // 인증 코드 확인 로직 처리
    console.log(input1, input2, input3, input4);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Verification Code</Text>
      <Text style={styles.subtitle}>Please enter verification code sent to your email address.</Text>

      <View style={styles.inputContainer}>
        <TextInput style={styles.input} maxLength={1} onChangeText={setInput1} value={input1} keyboardType="number-pad" />
        <TextInput style={styles.input} maxLength={1} onChangeText={setInput2} value={input2} keyboardType="number-pad" />
        <TextInput style={styles.input} maxLength={1} onChangeText={setInput3} value={input3} keyboardType="number-pad" />
        <TextInput style={styles.input} maxLength={1} onChangeText={setInput4} value={input4} keyboardType="number-pad" />
      </View>

      <TouchableOpacity style={styles.verifyButton} onPress={handleVerify}>
        <Text style={styles.verifyButtonText}>Verify</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.continueButton} onPress={() => navigation.navigate(Routes.SetProfile)}>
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
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    marginTop: 90,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 90,
  },
  inputContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  input: {
    width: 60,
    height: 60,
    borderWidth: 1,
    padding: 10,
    textAlign: 'center',
    borderRadius: 10,
  },
  verifyButton: {
    height: 40,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    marginTop: 70,
    marginBottom: 10,
  },
  verifyButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  continueButton: {
    height: 40,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  continueButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
    
export default VerificationAccountScreen;
