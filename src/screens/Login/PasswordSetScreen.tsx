import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { useAppNavigation, Routes } from '../../libs/navigation';

interface PasswordSetScreenProps {
  navigation: ReturnType<typeof useAppNavigation>;
}

// Screen for setting new password with validation
const PasswordSetScreen: React.FC<PasswordSetScreenProps> = () => {
  const { navigation } = useAppNavigation();

  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');
  

  // Check password meets length, uppercase, and special character requirements
  const validatePasswordConditions = (password: string): string => {
    if (password.length < 8 || password.length > 15) {
      return "Password must be between 8 and 15 characters.";
    }
    if (!/[A-Z]/.test(password)) {
      return "Password must contain at least one uppercase letter.";
    }
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      return "Password must contain at least one special character.";
    }
    return "";
  };

  // Validate password conditions and confirm passwords match
  const validatePasswords = (): boolean => {
    const conditionError = validatePasswordConditions(password);
    if (conditionError) {
      setPasswordError(conditionError);
      return false;
    }

    if (password !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return false;
    }

    setPasswordError("");
    return true;
  };

  // Validate passwords and navigate to profile setup
  const handleContinue = () => {
    if (validatePasswords()) {
      console.log(password);
      navigation.navigate(Routes.SetProfile);
    }
  };
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Set Password</Text>
      <Text style={styles.subtitle}>Please set your password.</Text>
      <TextInput
        style={styles.input}
        onChangeText={(text) => {
          setPassword(text);
          setPasswordError('');
        }}
        value={password}
        placeholder="Password"
        secureTextEntry
      />
      <TextInput
        style={styles.input}
        onChangeText={(text) => {
          setConfirmPassword(text);
          setPasswordError('');
        }}
        value={confirmPassword}
        placeholder="Confirm Password"
        secureTextEntry
      />
      {passwordError !== '' && <Text style={styles.errorText}>{passwordError}</Text>}
      <TouchableOpacity
        style={[styles.continueButton, passwordError ? styles.disabledButton : null]}
         onPress={handleContinue}
         disabled={!!passwordError}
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
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    marginTop: 90,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 20,
  },
  input: {
    height: 40,
    marginBottom: 10,
    borderWidth: 1,
    padding: 10,
  },
  continueButton: {
    height: 40,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    marginTop: 90,
    marginBottom: 30,
  },
continueButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  disabledButton: {
    backgroundColor: '#007AFF55',
  },
  errorText: {
    color: 'red',
    fontSize: 14,
    marginBottom: 10,
  },
});

export default PasswordSetScreen;