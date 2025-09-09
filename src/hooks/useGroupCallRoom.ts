import { useNavigation } from '@react-navigation/native';
import { Platform } from 'react-native';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  AudioDeviceRoute,
  AudioDeviceType,
  Participant, // Participant 타입 임포트 확인
  Room,
  SendbirdCalls,
  SendbirdError, // SendbirdError 타입 임포트 확인
} from '@sendbird/calls-react-native';

import { AppLogger } from '../libs/logger';
import { useForceUpdate } from './useForceUpdate';

export const useGroupCallRoom = (roomId: string) => {
  const forceUpdate = useForceUpdate();
  const { canGoBack, goBack } = useNavigation();

  const [room, setRoom] = useState<Room | null>(null);
  const [isFetched, setIsFetched] = useState(false);
  const [currentAudioDeviceIOS, setCurrentAudioDeviceIOS] = useState<AudioDeviceRoute>({ inputs: [], outputs: [] });
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);

  const isSpeakerOnRef = useRef(isSpeakerOn);
  useEffect(() => {
    isSpeakerOnRef.current = isSpeakerOn;
  }, [isSpeakerOn]);

  const toggleLocalParticipantAudio = useCallback(() => {
    if (room?.localParticipant?.isAudioEnabled) {
      AppLogger.info('[useGroupCallRoom] Muting local microphone');
      room.localParticipant.muteMicrophone();
    } else {
      AppLogger.info('[useGroupCallRoom] Unmuting local microphone');
      room?.localParticipant?.unmuteMicrophone();
    }
    // forceUpdate(); // 로컬 오디오 상태 변경 시 UI 즉시 반영이 필요하면 호출
  }, [room]);

  const toggleLocalParticipantVideo = useCallback(() => {
    if (room?.localParticipant?.isVideoEnabled) {
      AppLogger.info('[useGroupCallRoom] Stopping local video');
      room.localParticipant.stopVideo(); // BUG 수정: muteMicrophone -> stopVideo
    } else {
      AppLogger.info('[useGroupCallRoom] Starting local video');
      room?.localParticipant?.startVideo();
    }
    // forceUpdate(); // 로컬 비디오 상태 변경 시 UI 즉시 반영이 필요하면 호출
  }, [room]);

  const flipCameraFrontAndBack = useCallback(async () => {
    try {
      AppLogger.info('[useGroupCallRoom] Attempting to switch camera');
      await room?.localParticipant?.switchCamera();
      AppLogger.info('[useGroupCallRoom] Camera switched successfully');
    } catch (e) {
      AppLogger.error('[useGroupCallRoom::ERROR] RoomScreen switchCamera - ', e);
    }
  }, [room]);

  const toggleAudioDevice = useCallback(() => {
    if (!room || Platform.OS !== 'android' || typeof room.android_selectAudioDevice !== 'function') {
      AppLogger.warn('[useGroupCallRoom] toggleAudioDevice - conditions not met', { roomId, hasRoom: !!room });
      return;
    }

    const previousSpeakerState = isSpeakerOnRef.current;
    const newDevice = !previousSpeakerState ? AudioDeviceType.SPEAKERPHONE : AudioDeviceType.EARPIECE;
    AppLogger.info(`[useGroupCallRoom] Attempting to switch audio device to: ${newDevice} (current isSpeakerOnRef: ${previousSpeakerState} -> ${!previousSpeakerState})`);

    setIsSpeakerOn(!previousSpeakerState); // 낙관적 업데이트

    room.android_selectAudioDevice(newDevice)
      .then(() => {
        AppLogger.info(`[useGroupCallRoom] Audio device switched to ${newDevice} successfully (API call success)`);
      })
      .catch(error => {
        AppLogger.error(`[useGroupCallRoom] Failed to switch audio device to ${newDevice} (API call failed):`, error);
        setIsSpeakerOn(previousSpeakerState); // 실패 시 롤백
      });
  }, [room, roomId]);

  useEffect(() => {
    let roomInstance: Room | null = null;
    let listenerRemover: (() => void) | null = null;

    const setupRoom = async () => {
      AppLogger.info(`[useGroupCallRoom] Initializing for roomId (${roomId})`);
      try {
        let fetchedRoom = await SendbirdCalls.getCachedRoomById(roomId);
        if (!fetchedRoom) {
          AppLogger.info('[useGroupCallRoom] 🔄 Not in cache, attempting to fetchRoomById', roomId);
          fetchedRoom = await SendbirdCalls.fetchRoomById(roomId);
        }

        if (fetchedRoom) {
          roomInstance = fetchedRoom;
          setRoom(roomInstance); // room 상태 업데이트
          setIsFetched(true);
          AppLogger.info('[useGroupCallRoom] Room object set:', roomInstance.roomId);

          listenerRemover = roomInstance.addListener({
            onPropertyUpdatedManually() {
              AppLogger.info('[useGroupCallRoom] Listener: onPropertyUpdatedManually');
              forceUpdate();
            },
            onDeleted() {
              AppLogger.info('[useGroupCallRoom] Listener: onDeleted - Room deleted', roomId);
              if (canGoBack()) goBack();
            },
            // ✅ 참가자 입장 및 퇴장 시 forceUpdate() 호출 추가
            onRemoteParticipantEntered(participant: Participant) {
              AppLogger.info('[useGroupCallRoom] Listener: onRemoteParticipantEntered', participant.participantId);
              forceUpdate();
            },
            onRemoteParticipantExited(participant: Participant) {
              AppLogger.info('[useGroupCallRoom] Listener: onRemoteParticipantExited', participant.participantId);
              forceUpdate();
            },
            onRemoteParticipantStreamStarted(participant: Participant) { // 필요시 스트림 시작 시에도 업데이트
              AppLogger.info('[useGroupCallRoom] Listener: onRemoteParticipantStreamStarted', participant.participantId);
              forceUpdate();
            },
            onRemoteVideoSettingsChanged(p: Participant) {
              AppLogger.info('[useGroupCallRoom] Listener: onRemoteVideoSettingsChanged', p.participantId);
              forceUpdate();
            },
            onRemoteAudioSettingsChanged(p: Participant) {
              AppLogger.info('[useGroupCallRoom] Listener: onRemoteAudioSettingsChanged', p.participantId);
              forceUpdate();
            },
            onAudioDeviceChanged({ platform, data }) {
              AppLogger.info(`[useGroupCallRoom] Listener: onAudioDeviceChanged - platform: ${platform}`);
              if (platform === 'ios' && data.currentRoute) {
                setCurrentAudioDeviceIOS(data.currentRoute);
                AppLogger.info('[useGroupCallRoom] iOS audio device updated:', data.currentRoute);
              } else if (platform === 'android' && data.currentAudioDevice) {
                const eventDeviceIsSpeaker = data.currentAudioDevice === AudioDeviceType.SPEAKERPHONE;
                if (isSpeakerOnRef.current !== eventDeviceIsSpeaker) {
                  AppLogger.info(`[useGroupCallRoom] onAudioDeviceChanged (Android) - Syncing isSpeakerOn state: ${eventDeviceIsSpeaker} (was ${isSpeakerOnRef.current})`);
                  setIsSpeakerOn(eventDeviceIsSpeaker);
                } else {
                  AppLogger.info(`[useGroupCallRoom] onAudioDeviceChanged (Android) - isSpeakerOn state already synced (event: ${eventDeviceIsSpeaker}, ref: ${isSpeakerOnRef.current}). No action.`);
                }
              } else {
                AppLogger.warn('[useGroupCallRoom] onAudioDeviceChanged - currentRoute or currentAudioDevice missing in data', data);
              }
            },
            onCustomItemsUpdated(keys: string[]) { // 타입 명시
              AppLogger.info('[useGroupCallRoom] Listener: onCustomItemsUpdated', keys);
              forceUpdate();
            },
            onCustomItemsDeleted(keys: string[]) { // 타입 명시
              AppLogger.info('[useGroupCallRoom] Listener: onCustomItemsDeleted', keys);
              forceUpdate();
            },
          });
          AppLogger.info('[useGroupCallRoom] Event listener added for room:', roomInstance.roomId);
        } else {
          AppLogger.warn('[useGroupCallRoom] Could not fetch or find room:', roomId);
          setIsFetched(true); // room을 찾지 못했더라도 fetch 시도는 완료된 것으로 처리
        }
      } catch (error) {
        AppLogger.error('[useGroupCallRoom] Error during room initialization:', error, roomId);
        setIsFetched(true); // 에러 발생 시에도 fetch 시도는 완료된 것으로 처리
      }
    };

    setupRoom();

    return () => {
      AppLogger.info(`[useGroupCallRoom] Cleanup initiated for room ${roomId}`);
      if (listenerRemover) {
        AppLogger.info(`[useGroupCallRoom] Calling listener remover for room ${roomId}`);
        listenerRemover();
      }
      // roomInstance = null; // 컴포넌트 언마운트 시 roomInstance 참조 해제 (선택적)
      // setRoom(null); // 필요하다면 room 상태도 초기화 (선택적)
    };
  }, [roomId, canGoBack, goBack, forceUpdate]); // forceUpdate는 useForceUpdate 훅에서 반환되므로 일반적으로 안정적이지만, 명시적으로 포함

  return {
    room,
    isFetched,
    currentAudioDeviceIOS,
    toggleLocalParticipantAudio,
    toggleLocalParticipantVideo,
    flipCameraFrontAndBack,
    toggleAudioDevice,
    isSpeakerOn,
  };
};