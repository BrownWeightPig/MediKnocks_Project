import { FileMessage } from '@sendbird/chat/message';
import { getFileType, isMyMessage } from '@sendbird/uikit-utils';
import React, { useState, useEffect, useRef } from 'react';
import { GroupChannel } from '@sendbird/chat/groupChannel';
import { View, Text, StyleSheet, Image, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRootContext } from '../contexts/RootContext';
import { useLanguage } from '../contexts/LanguageContext';
import SendingStatus from './SendingStatus';
import { Routes, useAppNavigation } from '../libs/navigation';
import Video from 'react-native-video';

const translations = {
  en: {
    payNow: 'Pay now',
    previousInfoTitle: 'Your Previous Information',
    previousInfoSubtitle: 'You have previously entered information Tap to review',
    prescriptionTitle: 'Prescription',
    prescriptionSubtitle: 'View your prescription document',
    unknownFile: 'Unknown File',
  },
  es: {
    payNow: 'Pagar ahora',
    previousInfoTitle: 'Tu Información Anterior',
    previousInfoSubtitle: 'Has ingresado información anteriormente. Toca para revisar',
    prescriptionTitle: 'Receta médica',
    prescriptionSubtitle: 'Ver tu documento de receta médica',
    unknownFile: 'Archivo Desconocido',
  },
  ko: {
    payNow: '지금 결제하기',
    previousInfoTitle: '이전 정보',
    previousInfoSubtitle: '이전에 입력한 정보가 있습니다. 확인하려면 탭하세요',
    prescriptionTitle: '처방전',
    prescriptionSubtitle: '처방전 문서를 확인하세요',
    unknownFile: '알 수 없는 파일',
  },
  jp: {
    payNow: '今すぐ支払う',
    previousInfoTitle: '以前の情報',
    previousInfoSubtitle: '以前に入力した情報があります。確認するにはタップしてください',
    prescriptionTitle: '処方箋',
    prescriptionSubtitle: '処方箋を確認してください',
    unknownFile: '不明なファイル',
  },
};

// 파일의 양식 설정
const isVideoType = (type?: string): boolean => {
    if (!type) return false;
    return getFileType(type) === 'video';
};

const isImageType = (type?: string): boolean => {
    if (!type) return false;
    return getFileType(type) === 'image';
}

// 시간을 mm:ss 형식으로 포맷하는 함수
const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
};

type Props = {
  channel: GroupChannel;
  message: FileMessage;
  onPress: (message: FileMessage) => void;
  onPressPreviousInfoButton: () => void;
  isFirstMessageOfGroup: boolean;
  paymentDueDate?: string | null;
  isLastMessage: boolean;
};

const FileMessageView: React.FC<Props> = ({ message, channel, onPress, onPressPreviousInfoButton, isFirstMessageOfGroup, isLastMessage }) => {
  const { sdk } = useRootContext();
  const { language } = useLanguage();
  const t = translations[language];

  const isOutgoing = isMyMessage(message, sdk.currentUser?.userId);

  if (!isOutgoing && message.name) {
    console.log('[FileMessageView] Incoming message with name:', message.name, 'url:', message.url, 'type:', message.type);
  }
  const [imagePreviewSize, setImagePreviewSize] = useState<{ width: number; height: number }>({ width: 230, height: 230 });
  const { navigation } = useAppNavigation<Routes.GroupChannel>();
  
  // 동영상 길이 상태
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const videoRef = useRef<Video>(null);

  useEffect(() => {
    if (isImageType(message.type)) {
      Image.getSize(message.url, (width, height) => {
        const aspectRatio = width / height;
        const previewWidth = 230;
        setImagePreviewSize({ width: previewWidth, height: Math.max(100, previewWidth / aspectRatio) });
      }, (error) => {
        console.error("Failed to get image size for preview:", error);
        setImagePreviewSize({ width: 230, height: 230 });
      });
    }
  }, [message.url, message.type]);

  const messageTime = new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // 동영상 로드 완료 시 호출
  const onVideoDurationLoad = (data: any) => {
    const duration = data.duration;
    if (duration && duration > 0) {
      setVideoDuration(duration);
    }
  };

  if (!isOutgoing && message.name === 'payment_request_btn') {
      return (
        <View style={styles.paymentWrapperSpecialButtons}>
            <TouchableOpacity
            style={styles.paymentContainer}
            onPress={() => navigation.navigate(Routes.BeforePayment)}
            >
                <Image source={require('../assets/DollarIcon.png')} style={styles.paymentIcon} resizeMode="contain" />
                <Text style={styles.paymentTitle}>{t.payNow}</Text>
                <Image source={require('../assets/StartArrow.png')} style={styles.paymentArrowIcon} resizeMode="contain" />
            </TouchableOpacity>
        </View>
      );
  }

  if (!isOutgoing && message.name === 'mediknocks_user_previous_info_btn') {
    return (
      <View style={styles.paymentWrapperSpecialButtons}>
          <TouchableOpacity
              style={styles.previousInfoContainer}
              onPress={onPressPreviousInfoButton}
          >
              <View style={styles.previousInfoTextContent}>
                  <Text style={styles.previousInfoTitle}>{t.previousInfoTitle}</Text>
                  <Text style={styles.previousInfoSubtitle}>{t.previousInfoSubtitle}</Text>
              </View>
              <Image
                  source={require('../assets/StartArrow.png')}
                  style={styles.previousInfoArrowIcon}
                  resizeMode="contain"
              />
          </TouchableOpacity>
      </View>
    );
  }

  // 처방전 버튼 처리
  if (!isOutgoing && message.name === 'prescription_btn') {
    return (
      <View style={styles.paymentWrapperSpecialButtons}>
          <TouchableOpacity
              style={styles.prescriptionContainer}
              onPress={() => onPress(message)}
          >
              <View style={styles.prescriptionIconContainer}>
                  <Image
                      source={require('../assets/History.png')}
                      style={styles.prescriptionIconImage}
                      resizeMode="contain"
                  />
              </View>
              <View style={styles.prescriptionTextContent}>
                  <Text style={styles.prescriptionTitle}>{t.prescriptionTitle}</Text>
                  <Text style={styles.prescriptionSubtitle}>{t.prescriptionSubtitle}</Text>
              </View>
              <Image
                  source={require('../assets/StartArrow.png')}
                  style={styles.prescriptionArrowIcon}
                  resizeMode="contain"
              />
          </TouchableOpacity>
      </View>
    );
  }

  // 처방전 PDF 파일 처리 (prescription_로 시작하는 파일)
  // 웹에서 진료 완료시 처방전을 pdf파일로 전송
  if (!isOutgoing && message.name && message.name.startsWith('prescription_') && message.type === 'application/pdf') {
    return (
      <View style={styles.paymentWrapperSpecialButtons}>
          <TouchableOpacity
              style={styles.prescriptionContainer}
              onPress={() => onPress(message)}
          >
              <View style={styles.prescriptionIconContainer}>
                  <Image
                      source={require('../assets/Disable_History.png')}
                      style={styles.prescriptionIconImage}
                      resizeMode="contain"
                  />
              </View>
              <View style={styles.prescriptionTextContent}>
                  <Text style={styles.prescriptionTitle}>{t.prescriptionTitle}</Text>
                  <Text style={styles.prescriptionSubtitle}>{t.prescriptionSubtitle}</Text>
              </View>
              <Image
                  source={require('../assets/StartArrow.png')}
                  style={styles.prescriptionArrowIcon}
                  resizeMode="contain"
              />
          </TouchableOpacity>
      </View>
    );
}

  const renderFileMessage = () => {
    const messageAlignment = isOutgoing ? 'flex-end' : 'flex-start';
    const _isImageType = isImageType(message.type);
    const _isVideoType = isVideoType(message.type);

    // 미디어 타입의 수신 메시지만 클릭 가능
    const isClickable = !isOutgoing && (_isImageType || _isVideoType);

    // 전송 상태 렌더링
    const renderMessageStatus = () => {
        if (!isOutgoing) return null; // 수신 메시지는 상태 표시 안함
        
        return (
            <View style={styles.statusContainer}>
                {message.sendingStatus === 'pending' ? (
                    <ActivityIndicator size="small" color="#B9C3C4" style={{marginRight: 6}}/>
                ) : (
                    <>
                        <SendingStatus channel={channel} message={message} />
                        <Text style={styles.timeTextOutgoing}>{messageTime}</Text>
                    </>
                )}
            </View>
        );
    }

    if (_isImageType) {
      return (
        <View style={[styles.messageRow, { justifyContent: messageAlignment }]}>
          {/* 상태 렌더링 */}
          {renderMessageStatus()}
          <TouchableOpacity
            disabled={!isClickable}
            onPress={() => onPress(message)}
            style={[styles.imageContainer, isOutgoing ? styles.outgoingImage : styles.incomingImage]}
          >
            <Image
              source={{ uri: message.url }}
              style={[styles.imagePreview, { height: imagePreviewSize.height, width: imagePreviewSize.width }]}
              resizeMode="cover"
            />
          </TouchableOpacity>
          {!isOutgoing && ( <View style={styles.statusContainer}><Text style={styles.timeTextIncoming}>{messageTime}</Text></View> )}
        </View>
      );
    }
    else {
      // 이미지가 아닌 파일의 경우 미디어 타입만 클릭 가능
      const isMediaClickable = !isOutgoing && (_isImageType || _isVideoType);

      return (
        <View style={[styles.messageRow, { justifyContent: messageAlignment }]}>
           {/* 상태 렌더링 */}
           {renderMessageStatus()}
          <TouchableOpacity
            disabled={!isMediaClickable && isOutgoing} // 송신 메시지와 미디어가 아닌 수신 메시지는 비활성화
            onPress={() => onPress(message)}
            style={[ styles.fileMessageContainer, isOutgoing ? styles.outgoingFile : styles.incomingFile ]}
          >
            <View style={styles.iconContainer}>
              <Image
                  source={
                      _isVideoType
                          ? require('../assets/iconCallVideoFilled.png')
                          : require('../assets/FileIcon.png')
                  }
                  style={styles.fileIcon}
               />
            </View>
            <Text
                style={[ styles.fileName, isOutgoing ? styles.fileNameOutgoing : styles.fileNameIncoming ]}
                numberOfLines={2}
            >
                {message.name || t.unknownFile}
            </Text>
            {_isVideoType && videoDuration > 0 && (
                <View style={styles.videoDurationBadge}>
                    <Text style={styles.videoDurationText}>
                        {formatTime(videoDuration)}
                    </Text>
                </View>
            )}
          </TouchableOpacity>
          {!isOutgoing && ( <View style={styles.statusContainer}><Text style={styles.timeTextIncoming}>{messageTime}</Text></View> )}
        </View>
      );
    }
  };

  return (
    <>
      {isVideoType(message.type) && videoDuration === 0 && (
          <Video
              ref={videoRef}
              source={{ uri: message.url }}
              style={styles.hiddenVideo}
              paused={true}
              onLoad={onVideoDurationLoad}
              onError={(e) => console.log('Hidden video load error', e)}
          />
      )}

      <View style={[styles.messageWrapper, !isFirstMessageOfGroup && styles.messageWithoutProfile]}>
        {!isOutgoing && isFirstMessageOfGroup && ( <Image source={{ uri: message.sender?.profileUrl }} style={styles.profileImage} /> )}
        <View style={styles.messageContent}>{renderFileMessage()}</View>
      </View>
    </>
  );
};

// 스타일 정의
const styles = StyleSheet.create({
    hiddenVideo: {
        width: 0,
        height: 0,
        position: 'absolute',
    },
    imageContainer: {
        borderRadius: 10,
        overflow: 'hidden',
        maxWidth: '75%',
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 1,
        backgroundColor: '#e0e0e0',
    },
    outgoingImage: {},
    incomingImage: {},
    imagePreview: {
        borderRadius: 10,
    },
    fileMessageContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 15,
        maxWidth: '75%',
        minHeight: 50,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 1,
        position: 'relative',
    },
    videoDurationBadge: {
        position: 'absolute',
        bottom: 4,
        right: 4,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    videoDurationText: {
        color: '#FFFFFF',
        fontSize: 10,
        lineHeight: 14,
        fontFamily: 'Figtree-Regular',
        fontWeight: '500',
    },
    outgoingFile: {
        backgroundColor: '#01B6CD',
        alignSelf: 'flex-end',
    },
    incomingFile: {
        backgroundColor: '#EFF2F3',
        alignSelf: 'flex-start',
    },
    iconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    fileIcon: {
        width: 20,
        height: 20,
        tintColor: '#01B6CD',
    },
    fileName: {
        fontSize: 15,
        lineHeight: 19,
        fontFamily: 'Figtree-Regular',
        flexShrink: 1,
        marginRight: 5,
    },
    fileNameOutgoing: {
        color: '#FFFFFF',
    },
    fileNameIncoming: {
        color: '#2F3637',
    },
    messageWrapper: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginHorizontal: 1,
        marginVertical: 2,
    },
    messageWithoutProfile: {
        marginLeft: 43,
        marginTop: -8,
    },
    profileImage: {
        width: 35,
        height: 35,
        borderRadius: 20,
        marginRight: 8,
        marginTop: 4,
    },
    messageContent: {
        flex: 1,
    },
    messageRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        marginTop: 4,
        marginBottom: 6,
    },
    statusContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-end',
        marginBottom: 1,
    },
    timeTextIncoming: {
        fontSize: 11,
        lineHeight: 15,
        color: '#B9C3C4',
        marginLeft: 6,
        marginRight: 3,
        fontFamily: 'Figtree-Regular',
    },
    timeTextOutgoing: {
        fontSize: 11,
        lineHeight: 15,
        color: '#B9C3C4',
        marginRight: 6,
        marginLeft: 3,
        fontFamily: 'Figtree-Regular',
    },
    paymentWrapperSpecialButtons: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginHorizontal: 1,
        marginVertical: 2,
        marginTop: -8,
        marginBottom: 6,
    },
    paymentContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        width: '70%',
        paddingVertical: 15,
        borderRadius: 10,
        backgroundColor: '#01B6CD',
        overflow: 'hidden',
    },
    paymentIcon: {
        width: 33,
        height: 33,
        tintColor: '#fff',
        marginRight: 8,
    },
    paymentTitle: {
        fontSize: 20,
        lineHeight: 25,
        fontFamily: 'Figtree-SemiBold',
        color: '#fff',
    },
    paymentArrowIcon: {
        width: 18,
        height: 18,
        tintColor: '#fff',
        marginLeft: 15,
    },
    previousInfoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderWidth: 3,
        borderColor: '#01B6CD',
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 15,
        width: '90%',
        maxWidth: 350,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 1,
    },
    previousInfoIconLeft: {
        width: 28,
        height: 28,
        marginRight: 12,
    },
    previousInfoTextContent: {
        flex: 1,
        flexDirection: 'column',
    },
    previousInfoTitle: {
        fontSize: 16,
        lineHeight: 20,
        fontFamily: 'Figtree-SemiBold',
        color: '#01B6CD',
        marginBottom: 2,
    },
    previousInfoSubtitle: {
        fontSize: 12,
        lineHeight: 16,
        fontFamily: 'Figtree-Regular',
        color: '#01B6CD',
    },
    previousInfoArrowIcon: {
        width: 18,
        height: 18,
        tintColor: '#01B6CD',
        marginLeft: 10,
    },
    prescriptionContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderWidth: 3,
        borderColor: '#01B6CD',
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 15,
        width: '90%',
        maxWidth: 350,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 1,
    },
    prescriptionIconContainer: {
        width: 35,
        height: 35,
        borderRadius: 20,
        backgroundColor: '#01B6CD',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    prescriptionIconImage: {
        width: 20,
        height: 20,
        tintColor: '#FFFFFF',
    },
    prescriptionIcon: {
        width: 28,
        height: 28,
        marginRight: 12,
        tintColor: '#01B6CD',
    },
    prescriptionTextContent: {
        flex: 1,
        flexDirection: 'column',
    },
    prescriptionTitle: {
        fontSize: 16,
        lineHeight: 20,
        fontFamily: 'Figtree-SemiBold',
        color: '#01B6CD',
        marginBottom: 2,
    },
    prescriptionSubtitle: {
        fontSize: 12,
        lineHeight: 16,
        fontFamily: 'Figtree-Regular',
        color: '#01B6CD',
    },
    prescriptionArrowIcon: {
        width: 18,
        height: 18,
        tintColor: '#01B6CD',
        marginLeft: 10,
    },
});

export default FileMessageView;