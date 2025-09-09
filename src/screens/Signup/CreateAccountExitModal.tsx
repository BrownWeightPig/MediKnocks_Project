// 회원가입 중단 확인 모달 - 회원가입 화면에서 뒤로가기 시 나타나는 확인 모달
import React, { useEffect, useRef } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Platform, Animated } from 'react-native';
import { useLanguage } from '../../contexts/LanguageContext';

// 회원가입 중단 시 데이터 손실 경고 모달
const CreateAccountExitModal = ({ visible, onDiscard, onKeep }) => {
  const { language } = useLanguage();


  const texts = {
    en: {
      title: "Leave sign up?",
      subtitle: "Any information\nyou've entered so far will be lost",
      discard: "Discard",
      keepEditing: "Keep editing",
    },
    es: {
      title: "Salir del registro?",
      subtitle: "Cualquier información\nque haya ingresado hasta ahora se perderá",
      discard: "Descartar",
      keepEditing: "Seguir editando",
    },
    ko: {
      title: "떠나시겠어요?",
      subtitle: "지금까지 입력한\n정보가 모두 사라집니다",
      discard: "나가기",
      keepEditing: "계속 편집",
    },
    jp: {
      title: "登録を中止しますか？",
      subtitle: "これまでに入力した\n情報はすべて失われます",
      discard: "破棄",
      keepEditing: "編集を続ける",
    },
  };

  const currentTexts = texts[language] || texts.en;

  if (!visible) {
    return null;
  }

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onKeep}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <Text style={styles.title}>{currentTexts.title}</Text>
          <Text style={styles.subtitle}>{currentTexts.subtitle}</Text>
          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.discardButton} onPress={onDiscard}>
              <Text style={styles.discardText}>{currentTexts.discard}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.keepButton} onPress={onKeep}>
              <Text style={styles.keepText}>{currentTexts.keepEditing}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    width: '85%',
    maxWidth: 340,
    backgroundColor: 'white',
    borderRadius: 20,
    paddingTop: 25,
    paddingHorizontal: 24,
    paddingBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  title: {
    fontSize: 22,
    lineHeight: 25,
    fontFamily: 'Figtree-SemiBold',
    color: '#2F3637',

    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Figtree-Regular',
    color: '#839699',
    textAlign: 'center',
    marginVertical: 30,
  },
  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
  discardButton: {
    flex: 1,
    marginRight: 6,
    paddingVertical: 16,
    borderRadius: 15,
    backgroundColor: '#EAEAEA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  discardText: {
    fontSize: 16,
    lineHeight: 18,
    fontFamily: 'Figtree-Regular',
    color: '#6B7677',
  },
  keepButton: {
    flex: 1,
    marginLeft: 6,
    paddingVertical: 16,
    borderRadius: 15,
    backgroundColor: '#01B6CD',
    justifyContent: 'center',
    alignItems: 'center',
  },
  keepText: {
    fontSize: 16,
    lineHeight: 18,
    fontFamily: 'Figtree-Regular',
    color: 'white',
  },
});

export default CreateAccountExitModal;