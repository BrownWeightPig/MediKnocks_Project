import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useLanguage, Language } from '../../contexts/LanguageContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const languageOptions: { code: Language; label: string; abbr: string }[] = [
  { code: 'en', label: 'English', abbr: 'EN' },
  { code: 'es', label: 'Español', abbr: 'ES' },
  { code: 'ko', label: '한국어', abbr: 'KR' },
  { code: 'jp', label: '日本語', abbr: 'JP' },
];

const localizedTitle: Record<Language, string> = {
  en: 'Select language',
  es: 'Seleccionar idioma',
  ko: '언어를 선택하세요',
  jp: '言語を選択してください',
};

const LanguageSelectorOverlay = ({
  onFinish,
  selectedLanguage,
  onSelectLanguage
}: {
  onFinish: () => void;
  selectedLanguage: Language;
  onSelectLanguage: (code: Language) => void;
}) => {
  const { setLanguage } = useLanguage();

  const handleSelect = (code: Language) => {
    setLanguage(code);
    onSelectLanguage(code); // 부모에서 언어 상태도 바꾸기
  };

  const handleNext = async () => {
    try {
      await AsyncStorage.setItem('languageSelected', 'true');
      onFinish(); // 선택 완료
    } catch (error) {
      console.error('Error saving language selection:', error);
      // AsyncStorage 오류가 발생해도 계속 진행
      onFinish();
    }
  };

  return (
    <View style={styles.overlay}>
      <View style={styles.contentContainer}>
        <Text style={styles.title}>{localizedTitle[selectedLanguage]}</Text>
        {languageOptions.map(option => {
          const isSelected = option.code === selectedLanguage;
          return (
            <TouchableOpacity
              key={option.code}
              style={[
                styles.button,
                // 선택된 버튼에만 테두리 색상 변경
                isSelected && { borderColor: '#01B6CD' }
              ]}
              onPress={() => handleSelect(option.code)}
            >
              <View style={styles.abbrContainer}>
                <Text style={styles.abbrText}>{option.abbr}</Text>
              </View>
              <Text style={[
                styles.label,
                // 선택된 라벨에만 텍스트 색상 및 굵기 변경
                isSelected && { color: '#01B6CD' }
              ]}>
                {option.label}
              </Text>
              {/* 선택된 경우에만 체크마크 아이콘 표시 */}
              {isSelected && (
                <Image
                  source={require('../../assets/DropDownCheck2.png')} // 여기에 DropDownCheck2.png 경로를 정확히 입력하세요.
                  style={styles.checkmark}
                />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.continueButton} onPress={handleNext}>
          <Text style={styles.continueButtonText}>Next</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'white',
  },
  contentContainer: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 20,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  title: {
    color: '#818C8E',
    fontFamily: 'Figtree-SemiBold',
    fontSize: 19,
    lineHeight: 23,
    marginBottom: 30,
  },
  button: {
    width: 360,  // 가로 길이 증가 (338 -> 360)
    height: 74,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#818C8E',
    flexDirection: 'row', // 아이템들을 가로로 배열
    alignItems: 'center', // 아이템들을 세로 중앙 정렬
    padding: 5,           // 버튼 내부 전체 여백 (상하좌우 5)
    marginBottom: 15,
    backgroundColor: 'white',
    paddingHorizontal: 20,  // 좌우 패딩 감소 (30 -> 20)
  },
  abbrContainer: {
    width: 43,
    height: 43,
    justifyContent: 'center',
    alignItems: 'center',
  },
  abbrText: {
    fontSize: 18,
    fontFamily: 'Figtree-Regular',
    color: '#9CABAD',
  },
  label: {
    flex: 1,              // 남은 공간을 모두 차지하도록 설정 (체크마크를 오른쪽으로 밀어냄)
    fontSize: 18,
    textAlign: 'center',  // 텍스트를 할당된 공간 내에서 중앙 정렬
    color: '#818C8E',
    fontFamily: 'Figtree-Regular',
    lineHeight: 22,
  },
  checkmark: {
    width: 20,            // 체크마크 아이콘 너비 (이미지에 맞게 조절)
    height: 20,           // 체크마크 아이콘 높이 (이미지에 맞게 조절)
    resizeMode: 'contain', // 이미지가 비율을 유지하며 컨테이너에 맞게 조절됨
  },
  continueButton: {
    width: 342,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 50,
    backgroundColor: '#01B6CD',
  },
  continueButtonText: {
    color: 'white',
    fontSize: 24,
    lineHeight: 28,
    fontFamily: 'Figtree-Bold',
  },
});

export default LanguageSelectorOverlay;