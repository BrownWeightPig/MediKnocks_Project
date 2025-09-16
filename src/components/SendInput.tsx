import React, { useEffect, useState, useRef, useImperativeHandle, forwardRef } from 'react';
import {
  Alert, Platform, StyleSheet, TouchableOpacity, View,
  TextInput as RNTextInput, Image, Text, Linking, Modal, Keyboard,
} from 'react-native';
import * as ImagePicker from 'react-native-image-picker';
import { check, request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import { GroupChannel } from '@sendbird/chat/groupChannel';
import Voice, { SpeechResultsEvent, SpeechErrorEvent, SpeechStartEvent } from '@react-native-voice/voice';
import axios from 'axios';
import { logger } from '../libs/logger';
import { useRootContext } from '../contexts/RootContext';
import { Icon } from '@sendbird/uikit-react-native-foundation';
import { useLanguage } from '../contexts/LanguageContext';

const INPUT_MAX_HEIGHT = 120;
const LINE_HEIGHT = 16;
const MIN_HEIGHT = 30;

interface SendInputProps {
  channel: GroupChannel;
  disabled?: boolean;
  externalText?: string;
  onExternalTextChange?: (text: string) => void;
  currentStep?: number;
  onSendMessage?: () => void;
  step1Value?: string;
  step2Feet?: string;
  step2Inch?: string;
  onFocusInput?: () => void;
}

export type SendInputHandle = {
  focus: () => void;
};

const SendInput = forwardRef<SendInputHandle, SendInputProps>(({
  channel,
  disabled = false,
  externalText,
  onExternalTextChange,
  currentStep = 0,
  onSendMessage,
  step1Value = '',
  step2Feet = '',
  step2Inch = '',
  onFocusInput,
}, ref) => {
  const { sdk } = useRootContext();
  const [text, setText] = useState('');
  const [inputHeight, setInputHeight] = useState(44);
  const [showAttachmentOptions, setShowAttachmentOptions] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showSTTModal, setShowSTTModal] = useState(false);
  const inputRef = useRef<RNTextInput>(null);
  const { language } = useLanguage();
  const sttBaseText = useRef('');

  useEffect(() => {
    const onSpeechResults = (e: SpeechResultsEvent) => {
      if (e.value && e.value.length > 0) {
        const spokenText = e.value[0];
        const newText = (sttBaseText.current + ' ' + spokenText).trim();
        setText(newText);
        onExternalTextChange?.(newText);
      }
    };
    const onSpeechPartialResults = (e: SpeechResultsEvent) => {
      if (e.value && e.value.length > 0) {
        const partialText = e.value[0];
        const newText = (sttBaseText.current + ' ' + partialText).trim();
        setText(newText);
        onExternalTextChange?.(newText);
      }
    };
    const onSpeechError = (e: SpeechErrorEvent) => {
      logger.error('STT Error', e.error);
    };

    Voice.onSpeechStart = () => {};
    Voice.onSpeechEnd = () => {};
    Voice.onSpeechError = onSpeechError;
    Voice.onSpeechResults = onSpeechResults;
    Voice.onSpeechPartialResults = onSpeechPartialResults;

    return () => {
      Voice.destroy().then(Voice.removeAllListeners);
    };
  }, [onExternalTextChange]);

  useEffect(() => {
    if (externalText !== undefined) setText(externalText);
  }, [externalText]);

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', () => setIsKeyboardVisible(true));
    const keyboardDidHideListener = Keyboard.addListener('keyboardDidHide', () => setIsKeyboardVisible(false));
    return () => {
      keyboardDidShowListener?.remove();
      keyboardDidHideListener?.remove();
    };
  }, []);

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
  }));

  const onChangeText = (value: string) => {
    const lines = value.split('\n');
    if (lines.length > 4) {
      return;
    }
    if (disabled) return;
    onExternalTextChange?.(value);
    setText(value);
    if (value.trim().length > 0) channel.startTyping(); else channel.endTyping();
  };
  
  const onPressSend = () => {
    const isStep1Or2 = currentStep === 1 || currentStep === 2;
    
    // 비활성화 상태면 동작하지 않음
    if (disabled) {
      return;
    }

    // 1단계나 2단계가 아닌 경우의 기존 로직
    if (!isStep1Or2) {
      // 일반적인 텍스트 입력이 필요한 단계들
      const textInputSteps = [6, 6.5, 7.5, 8.5, 9.5, 10.5];
      if (textInputSteps.includes(currentStep) && text.trim().length === 0) {
        return;
      }
      // currentStep이 -1이거나 12보다 큰 경우 일반 채팅
      if ((currentStep === -1 || currentStep > 12) && text.trim().length === 0) {
        return;
      }
    }

    // 부모의 onSendMessage 함수를 먼저 호출
    onSendMessage?.();

    // 전송 버튼 클릭 직후, 입력창 비우기 (UX 개선)
    setText('');
    if (onExternalTextChange) {
      onExternalTextChange('');
    }
    channel.endTyping();
  };

  
  const openSettingsAlert = (msg: string) => Alert.alert('Permission Required', msg, [{ text: 'OK', onPress: () => Linking.openSettings() }, { text: 'Cancel', style: 'cancel' }]);

  const checkPermission = async (type: 'camera' | 'mic' | 'gallery') => {
    const permission = Platform.select({
        ios: { camera: PERMISSIONS.IOS.CAMERA, mic: PERMISSIONS.IOS.MICROPHONE, gallery: PERMISSIONS.IOS.PHOTO_LIBRARY },
        android: { camera: PERMISSIONS.ANDROID.CAMERA, mic: PERMISSIONS.ANDROID.RECORD_AUDIO, gallery: PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE }
    })?.[type];

    if (!permission) return true;
    let status = await check(permission);
    if (status === RESULTS.GRANTED) return true;
    status = await request(permission);
    if (status === RESULTS.GRANTED) return true;
    
    openSettingsAlert(`${type} access needed.`);
    return false;
  };

  // ⭐️ [수정] 'leave' 케이스 제거
  const startSTT = async () => {
    try {
      const hasPermission = await checkPermission('mic');
      if (!hasPermission) return;

      setIsRecording(true);
      sttBaseText.current = text; // Save current text as base

      // Set language for Voice recognition
      const sttLanguage = language === 'ko' ? 'ko-KR' :
                          language === 'es' ? 'es-ES' :
                          language === 'jp' ? 'ja-JP' : 'en-US';

      await Voice.start(sttLanguage);
    } catch (error) {
      logger.error('Failed to start STT:', error);
      setIsRecording(false);
    }
  };

  const stopSTT = async () => {
    try {
      await Voice.stop();
      setIsRecording(false);
      setShowSTTModal(false);
    } catch (error) {
      logger.error('Failed to stop STT:', error);
      setIsRecording(false);
    }
  };

  const toggleSTT = async () => {
    if (isRecording) {
      await stopSTT();
    } else {
      await startSTT();
    }
  };

  const handleMediaPick = async (mode: 'photo' | 'video' | 'gallery') => {
    setShowAttachmentOptions(false);
    if (mode === 'photo' && !(await checkPermission('camera'))) return;
    if (mode === 'video' && (!(await checkPermission('camera')) || !(await checkPermission('mic')))) return;
    if (mode === 'gallery' && !(await checkPermission('gallery'))) return;
    
    const options: ImagePicker.CameraOptions | ImagePicker.ImageLibraryOptions = { mediaType: mode === 'gallery' ? 'mixed' : mode, saveToPhotos: true, quality: 0.8, videoQuality: 'high', selectionLimit: mode === 'gallery' ? 20 : 1 };
    const picker = mode === 'gallery' ? ImagePicker.launchImageLibrary : ImagePicker.launchCamera;
    picker(options, async (response) => {
      if (response.didCancel || response.errorCode || !response.assets?.length) return;
      for (const asset of response.assets) {
        if (asset.uri && asset.type) {
          const fileObject = { uri: asset.uri, name: asset.fileName ?? `${mode}_${Date.now()}.${asset.uri.split('.').pop()}`, type: asset.type };
          channel.sendFileMessage({ file: fileObject }).onSucceeded(() => logger.info('File sent:', fileObject.name));
        }
      }
    });
  };

  const getShowSendButtonOnly = () => {
    switch (currentStep) {
      case 1: return step1Value && step1Value.length > 0;
      case 2: return (step2Feet && step2Feet.length > 0 && step2Inch && step2Inch.length > 0 && !isNaN(parseInt(step2Inch)) && parseInt(step2Inch) < 12);
      case 6: case 5.5: case 6.5: case 7.5: case 8.5: case 9.5: case 10.5: return text && text.length > 0;
      default: return false;
    }
  };

  const showSendButtonOnly = getShowSendButtonOnly();
  
  if (showSendButtonOnly) {
    return (
      <View style={[styles.step5SendContainer, isKeyboardVisible && styles.step5SendContainerKeyboard]}>
        <TouchableOpacity style={styles.step5SendButton} onPress={onPressSend} disabled={disabled}>
          <Text style={styles.step5SendButtonText}>Send</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const showFullInputBar = currentStep === -1 || currentStep > 12;

  if (showFullInputBar) {
    return (
      <>
        <View style={styles.inputContainer}>
          <TouchableOpacity onPress={() => setShowAttachmentOptions((prev) => !prev)}>
            <Image source={require('../assets/OpenSheet.png')} style={styles.attachmentIcon} />
          </TouchableOpacity>
          <RNTextInput
            ref={inputRef}
            multiline={true}
            placeholder="Enter message"
            value={text}
            onChangeText={onChangeText}
            style={[styles.input, { maxHeight: 88 }]}
            editable={!disabled}
            autoCapitalize="none"
            onFocus={onFocusInput}
          />
          {text.trim().length > 0 ? (
            <TouchableOpacity style={styles.sendButton} onPress={onPressSend} disabled={disabled}>
              <Icon icon="send" size={30} color="#01B6CD" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.sttButton}
              onPress={() => setShowSTTModal(true)}
              disabled={disabled}
            >
              <Image
                source={require('../assets/MicIcon.png')}
                style={styles.micIcon}
              />
            </TouchableOpacity>
          )}
        </View>
        {showAttachmentOptions && (
          <View style={styles.attachmentOptionsContainer}>
            <TouchableOpacity style={styles.attachmentOption} onPress={() => handleMediaPick('photo')}><Image source={require('../assets/camera.png')} style={styles.optionIcon} /><Text style={styles.optionText}>Photo</Text></TouchableOpacity>
            <TouchableOpacity style={styles.attachmentOption} onPress={() => handleMediaPick('video')}><Image source={require('../assets/video.png')} style={styles.optionIcon} /><Text style={styles.optionText}>Video</Text></TouchableOpacity>
            <TouchableOpacity style={styles.attachmentOption} onPress={() => handleMediaPick('gallery')}><Image source={require('../assets/gallery.png')} style={styles.optionIcon} /><Text style={styles.optionText}>Gallery</Text></TouchableOpacity>
            {/* ⭐️ [수정] Leave 버튼 제거 */}
          </View>
        )}
        {/* STT Modal */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={showSTTModal}
          onRequestClose={() => {
            if (isRecording) {
              stopSTT();
            }
            setShowSTTModal(false);
          }}
        >
          <TouchableOpacity
            style={styles.sttModalOverlay}
            activeOpacity={1}
            onPress={() => {
              if (isRecording) {
                stopSTT();
              }
              setShowSTTModal(false);
            }}
          >
            <TouchableOpacity
              style={styles.sttModalContainer}
              activeOpacity={1}
              onPress={() => {}}
            >
              <Text style={styles.sttModalTitle}>
                {language === 'ko' ? '현재 상태를 설명해주세요' :
                 language === 'es' ? 'Por favor describe tu condición actual' :
                 language === 'jp' ? '現在の状態を説明してください' :
                 'Please describe your current condition'}
              </Text>
              <TouchableOpacity
                style={[styles.sttRecordButton, isRecording && styles.sttRecordButtonActive]}
                onPress={toggleSTT}
              >
                {isRecording ? (
                  <Image
                    source={require('../assets/loading.gif')}
                    style={styles.sttLoadingIcon}
                  />
                ) : (
                  <Image
                    source={require('../assets/MicIcon.png')}
                    style={styles.sttMicIcon}
                    tintColor="white"
                  />
                )}
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </>
    );
  }

  return null;
});


const styles = StyleSheet.create({
  inputContainer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, marginBottom: Platform.OS === 'ios' ? 0 : 10, marginTop: 5, },
  input: { flex: 1, fontSize: 16, color: '#000', paddingVertical: 4, fontFamily: 'Figtree-Regular', borderRadius: 10, borderWidth: 2, borderColor: '#A8A7A7', backgroundColor: 'white', paddingHorizontal: 15, justifyContent: 'center', marginLeft: 5, },
  attachmentIcon: { width: 40, height: 40, tintColor: '#01B6CD', alignSelf: 'flex-end', },
  sendButton: { marginLeft: 10, },
  sttButton: { marginLeft: 10, padding: 5, },
  micIcon: { width: 28, height: 28, },
  // STT Modal Styles
  sttModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  sttModalContainer: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 30,
    paddingBottom: Platform.OS === 'ios' ? 40 : 30,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  sttModalTitle: {
    fontSize: 15,
    fontFamily: 'Figtree-Bold',
    color: '#4B5354',
    marginBottom: 30,
    textAlign: 'center',
    lineHeight: 20,
  },
  sttRecordButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(1, 182, 205, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sttRecordButtonActive: {
    backgroundColor: '#01B6CD',
  },
  sttMicIcon: {
    width: 40,
    height: 40,
  },
  sttLoadingIcon: {
    width: 40,
    height: 40,
    tintColor: 'white',
  },
  attachmentOptionsContainer: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12, backgroundColor: '#fff', },
  attachmentOption: { alignItems: 'center', },
  optionIcon: { width: 30, height: 30, marginBottom: 4, tintColor: '#01B6CD', },
  optionText: { fontSize: 14, color: '#333', fontFamily: 'Figtree-SemiBold', },
  step5SendContainer: { paddingHorizontal: 16, backgroundColor: 'white', },
  step5SendContainerKeyboard: { marginTop: -5, marginBottom: -5, backgroundColor: '#01B6CD', },
  step5SendButton: { marginTop: 5, marginBottom: 5, backgroundColor: '#01B6CD', height: 56, borderRadius: 15, alignItems: 'center', justifyContent: 'center', width: '100%', },
  step5SendButtonText: { color: '#FFFFFF', fontSize: 18, fontFamily: 'Figtree-Bold', },
  // ⭐️ [수정] leaveModal 관련 스타일 모두 제거
});

export default SendInput;