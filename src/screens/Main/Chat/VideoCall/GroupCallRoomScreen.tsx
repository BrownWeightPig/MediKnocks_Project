import { useKeepAwake } from '@sayem314/react-native-keep-awake';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import axios from 'axios';

import GroupCallVideoStreamView from './GroupCallVideoStreamView';
import { useGroupCallRoom } from '../../../../hooks/useGroupCallRoom';
import { AppLogger } from '../../../../libs/logger';
import { APP_IP, APP_PORT } from '../../../../../App';

type Props = {
  roomId: string;
  chatChannelUrl: string;
  isCreated?: boolean;
  onExitCall?: () => void;
  isMinimized?: boolean;
  toggleFullscreenMode?: () => void;
  videoMode?: 'half' | 'full' | 'floating';
};

// 그룹 영상통화 화면 컴포넌트
const GroupCallRoomScreen: React.FC<Props> = ({
  roomId,
  chatChannelUrl,
  isMinimized = false,
  onExitCall,
  toggleFullscreenMode,
  videoMode,
}) => {
    useEffect(() => {
    AppLogger.info(`[GroupCallRoomScreen] isMinimized prop changed or component re-rendered. isMinimized: ${isMinimized}`);
  }, [isMinimized]);
  useKeepAwake();


  const [layoutSize, setLayoutSize] = useState({ width: 10, height: 10 });

  const {
    room,
    isFetched,
    toggleLocalParticipantAudio,
    toggleLocalParticipantVideo,
    flipCameraFrontAndBack,
    toggleAudioDevice,
    isSpeakerOn,
  } = useGroupCallRoom(roomId);

  // 룸과 채널 정보 로깅
  useEffect(() => {
    console.log('[📡 GroupCallRoomScreen] roomId:', roomId);
    console.log('[💬 GroupCallRoomScreen] chatChannelUrl:', chatChannelUrl);
    console.log('[✔️ isFetched:', isFetched);
  }, [roomId, chatChannelUrl, isFetched]);

  // 룸 입장 처리
  useEffect(() => {
    if (isFetched && room && room.localParticipant == null) {
      room
        .enter({ audioEnabled: true, videoEnabled: true })
        .then(() => {
          AppLogger.info(`[✅ Successfully entered room ${room.roomId}] for chat channel ${chatChannelUrl}`);
        })
        .catch((err) => {
          AppLogger.error(`[❌ Failed to enter room ${room.roomId}] for chat channel ${chatChannelUrl}`, err);
        });
    }
  }, [room, isFetched, chatChannelUrl]);

  // 통화 종료 처리
  const handleExitCall = async () => {
    if (room) {
      room.exit();
      AppLogger.info(`[🚪 Room exited] ${room.roomId} (Chat Channel: ${chatChannelUrl})`);
    }

    if (onExitCall) {
      onExitCall();
    }

    try {
      const payload: { channelUrl: string; originalChatChannelUrl?: string } = {
        channelUrl: chatChannelUrl,
      };
      console.log('fdsafsd', chatChannelUrl);

      const response = await axios.post(`http://${APP_IP}:${APP_PORT}/sb_call/call_end`, payload);
      AppLogger.info('[📞 Call end API] Success:', response.data.message);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        AppLogger.error('[📞 Call end API] Axios Error:', error.response?.data || error.message);
      } else {
        AppLogger.error('[📞 Call end API] Unexpected Error:', error);
      }
    }
  };

  return (
    <View style={styles.container}>
      <View
        style={styles.videoView}
        onLayout={({
          nativeEvent: {
            layout: { width, height },
          },
        }) => setLayoutSize({ width, height })}
      >
        {room && isFetched && (room.participants.length > 0 || room.localParticipant) && (
          <GroupCallVideoStreamView
            room={room}
            layoutSize={layoutSize}
            onToggleAudio={toggleLocalParticipantAudio}
            onToggleVideo={toggleLocalParticipantVideo}
            onToggleCamera={flipCameraFrontAndBack}
            onToggleSpeaker={toggleAudioDevice}
            isSpeakerOn={isSpeakerOn}
            isMinimized={isMinimized}
            videoMode={videoMode}
            onExit={handleExitCall}
            toggleFullscreenMode={toggleFullscreenMode}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'red',
  },
  videoView: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'black',
  },
});

export default GroupCallRoomScreen;