import React, { FC, useEffect, useState, useRef } from 'react';
import { Image, StyleSheet, View, Pressable, Text } from 'react-native';

import {
  GroupCallVideoView,
  LocalParticipant,
  Participant,
  ParticipantState,
  Room,
} from '@sendbird/calls-react-native';

import IconAssets from '../../../../assets';
import Palette from '../../../../styles/palette';
import SBIcon from '../../../../components/SBIcon';

type LayoutSize = {
  width: number;
  height: number;
};

type GroupCallVideoStreamViewProps = {
  room: Room;
  layoutSize: LayoutSize;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onToggleCamera: () => void;
  onToggleSpeaker: () => void;
  isSpeakerOn: boolean;
  onExit: () => void;
  isMinimized?: boolean;
  toggleFullscreenMode?: () => void;
  videoMode?: 'half' | 'full' | 'floating';
};

type RowCol = {
  row: number;
  column: number;
};

const MARGIN_SIZE = 2;
const SMALL_VIDEO_WIDTH = 64;
const SMALL_VIDEO_HEIGHT = 114;

const videoOnIcon = require('../../../../assets/video_on_one.png');
const videoOffIcon = require('../../../../assets/video_off_one.png');
const micOnIcon = require('../../../../assets/mic_on_one.png');
const micOffIcon = require('../../../../assets/mic_off_one.png');
const speakerOnIcon = require('../../../../assets/call_sound_on_one.png');
const speakerOffIcon = require('../../../../assets/call_sound_off_one.png');

// Video stream view component handling participant video layout and controls
const GroupCallVideoStreamView: FC<GroupCallVideoStreamViewProps> = ({
  room,
  layoutSize,
  onToggleAudio,
  onToggleVideo,
  onToggleCamera,
  onToggleSpeaker,
  isSpeakerOn = false,
  onExit,
  isMinimized = false,
  toggleFullscreenMode,
  videoMode,
}) => {
  const [wasVideoEnabled, setWasVideoEnabled] = useState(true);
  const [rowCol, setRowCol] = useState<RowCol>({ row: 1, column: 1 });
  const [viewSize, setViewSize] = useState<LayoutSize>({ width: 0, height: 0 });
  const localParticipant = room.localParticipant;
  const [gridKey, setGridKey] = useState(0);
  const [participantUpdateKey, setParticipantUpdateKey] = useState(0);
  const [forceUpdateKey, setForceUpdateKey] = useState(0);
  const previousParticipantIds = useRef<string[]>([]);

  // Filter participants to show only connected/entered ones
  const displayableParticipants = room.participants.filter(
    p => p.state === ParticipantState.CONNECTED || p.state === ParticipantState.ENTERED
  );

  const remoteParticipants = displayableParticipants.filter(
    p => !isLocalParticipant(p, localParticipant)
  );

  const hasRemoteParticipants = remoteParticipants.length > 0;

  // Update grid layout based on participant count
  useEffect(() => {
    const participantCount = displayableParticipants.length;
    if (participantCount === 0) {
      setRowCol({ row: 1, column: 1 });
    } else if (participantCount === 1) {
      setRowCol({ row: 1, column: 1 });
    } else if (participantCount === 2) {
      setRowCol({ row: 1, column: 2 });
    } else if (participantCount <= 4) {
      setRowCol({ row: 2, column: 2 });
    } else {
      setRowCol({ row: 3, column: 2 });
    }
    setGridKey(prevKey => prevKey + 1);
  }, [displayableParticipants.length]);

  // Track participant state changes for re-rendering
  useEffect(() => {
    const participantStates = displayableParticipants.map(p => ({
      id: p.participantId,
      state: p.state,
      isVideoEnabled: p.isVideoEnabled,
      isAudioEnabled: p.isAudioEnabled
    }));
    
    setParticipantUpdateKey(prevKey => prevKey + 1);
    
    console.log('Participants updated:', participantStates);
  }, [
    displayableParticipants.length,
    ...displayableParticipants.map(p => p.state),
    ...displayableParticipants.map(p => p.isVideoEnabled),
    ...displayableParticipants.map(p => p.isAudioEnabled)
  ]);

  // Handle video state when minimized/maximized
  useEffect(() => {
    if (localParticipant) {
      if (isMinimized) {
        setWasVideoEnabled(localParticipant.isVideoEnabled);
        if (localParticipant.isVideoEnabled) {
          onToggleVideo();
        }
      } else if (wasVideoEnabled && !localParticipant.isVideoEnabled) {
        onToggleVideo();
      }
    }
  }, [isMinimized, localParticipant, onToggleVideo]);

  // Calculate video view sizes based on layout and participant count
  useEffect(() => {
    const { width, height } = layoutSize;
    
    if (width > 0 && height > 0) {
      if (hasRemoteParticipants) {
        setViewSize({ width: width, height: height });
      } else {
        const { row, column } = rowCol;
        const currentParticipantCount = displayableParticipants.length;

        if (row > 0 && column > 0) {
          const totalHorizontalPadding = MARGIN_SIZE * (column + 1);
          const totalVerticalPadding = MARGIN_SIZE * (row + 1);
          let cellWidth, cellHeight;

          if (rowCol.row === 1 && column === 1 && currentParticipantCount === 1) {
            cellWidth = width - MARGIN_SIZE * 2;
            cellHeight = height - MARGIN_SIZE * 2;
          } else {
            if (column === 0 || row === 0) {
              setViewSize({ width: 0, height: 0 });
              return;
            }
            cellWidth = (width - totalHorizontalPadding) / column;
            if (row > 1) {
              cellHeight = (height - totalVerticalPadding) / row;
            } else {
              if (width === 0) {
                cellHeight = 0;
              } else {
                cellHeight = cellWidth * (height / width);
              }
            }
          }
          setViewSize({ width: Math.max(0, cellWidth), height: Math.max(0, cellHeight) });
        }
      }
    } else {
      setViewSize({ width: 0, height: 0 });
    }
  }, [layoutSize, rowCol, displayableParticipants.length, hasRemoteParticipants]);

  if (isMinimized) {
    return (
      <View style={[styles.container, styles.minimizedContainer, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }]}>
        <Pressable
          style={{ justifyContent: 'center' }}
          hitSlop={10}
          onPress={onToggleVideo}
          disabled={isMinimized}
        >
          <Image
            source={localParticipant?.isVideoEnabled ? videoOnIcon : videoOffIcon}
            style={styles.minimizedControlButtonImage}
          />
        </Pressable>
        <Text style={styles.timerText}>Video Call</Text>
      </View>
    );
  }

  // Render local participant video with overlay when video disabled
  const renderLocalParticipant = (isSmall: boolean = false) => {
    if (!localParticipant) return null;

    const isVideoActuallyEnabled = getIsEnabled(localParticipant, localParticipant, 'video');
    const showOverlay = !isVideoActuallyEnabled;

    return (
      <View
        key={`local-${localParticipant.participantId}`}
        style={[
          styles.participantCell,
          isSmall ? styles.smallVideoCell : viewSize,
        ]}
      >
        <GroupCallVideoView
          participant={localParticipant}
          roomId={room.roomId}
          style={styles.videoViewElement}
          resizeMode={'contain'}
          android_zOrderMediaOverlay={isSmall}
          key={`local-video-${localParticipant.participantId}-${participantUpdateKey}`}
        />
        {showOverlay && (
          <View style={[styles.videoOverlay, StyleSheet.absoluteFillObject]}>
            <Image
              source={localParticipant.user.profileUrl ? { uri: localParticipant.user.profileUrl } : IconAssets.Avatar}
              style={[styles.profileImage, {width: 35, height: 35, }]}
            />
          </View>
        )}
        <View style={styles.userIdBar}>
          {!getIsEnabled(localParticipant, localParticipant, 'audio') && (
            <SBIcon icon="AudioOff" size={11} color={Palette.support01} style={{ marginRight: 4 }} />
          )}
        </View>
      </View>
    );
  };

  // Render all remote participants with video overlays
  const renderRemoteParticipants = () => {
    return remoteParticipants.map((participant, index) => {
      const isVideoActuallyEnabled = getIsEnabled(participant, localParticipant, 'video');
      const isParticipantActive = participant.state === ParticipantState.CONNECTED || 
                                  participant.state === ParticipantState.ENTERED;
      
      console.log(`Participant ${participant.user.nickname || participant.user.userId}:`, {
        state: participant.state,
        isVideoEnabled: participant.isVideoEnabled,
        isVideoActuallyEnabled,
        isParticipantActive,
        updateKey: participantUpdateKey
      });
      
      const showOverlay = !isVideoActuallyEnabled || !isParticipantActive;

      return (
        <View
          key={`${participant.participantId}-${participantUpdateKey}`}
          style={[
            styles.participantCell,
            viewSize,
          ]}
        >
          <GroupCallVideoView
            participant={participant}
            roomId={room.roomId}
            style={styles.videoViewElement}
            resizeMode={'contain'}
            android_zOrderMediaOverlay={false}
            key={`video-${participant.participantId}-${participantUpdateKey}`}
          />
          {showOverlay && (
            <View style={[styles.videoOverlay, StyleSheet.absoluteFillObject]}>
              <Image
                source={participant.user.profileUrl ? { uri: participant.user.profileUrl } : IconAssets.Avatar}
                style={styles.profileImage}
              />
            </View>
          )}
          <View style={styles.userIdBar}>
            {!getIsEnabled(participant, localParticipant, 'audio') && (
              <SBIcon icon="AudioOff" size={15} color={Palette.support01} style={{ marginLeft: 4, paddingHorizontal: 4, }} />
            )}
          </View>
        </View>
      );
    });
  };

  return (
    <View style={styles.fullscreenContainer}>
      {hasRemoteParticipants ? (
        <>
          <View style={styles.fullscreenVideoContainer}>
            {renderRemoteParticipants()}
          </View>
          
          <View style={styles.smallVideoContainer}>
            {renderLocalParticipant(true)}
          </View>
        </>
      ) : (
        <View
          key={gridKey}
          style={[
            styles.gridContainer,
            {
              flexWrap: rowCol.row > 1 || rowCol.column > 2 ? 'wrap' : 'nowrap',
              padding: MARGIN_SIZE,
            },
          ]}
        >
          {renderLocalParticipant(false)}
        </View>
      )}

      <View style={styles.TopControlOverlay}>
        {toggleFullscreenMode && (
          <Pressable hitSlop={10} onPress={toggleFullscreenMode} style={{ marginRight: 12 }}>
            <Image
              source={
                videoMode === 'full'
                  ? require('../../../../assets/VideoZoomIn.png')
                  : require('../../../../assets/VideoZoomOut.png')
              }
              style={styles.topControlButtonImage}
              resizeMode="contain"
            />
          </Pressable>
        )}
        {onToggleCamera && (
          <Pressable hitSlop={10} onPress={onToggleCamera}>
            <SBIcon icon="CameraFlipIos" color={Palette.background50} size={24}/>
          </Pressable>
        )}
      </View>
      <View style={styles.BottomControlOverlay}>
        {onToggleAudio && (
          <Pressable hitSlop={10} onPress={onToggleAudio}>
            <Image
              source={localParticipant?.isAudioEnabled ? micOnIcon : micOffIcon}
              style={styles.bottomControlButtonImage}
            />
          </Pressable>
        )}
        {onToggleVideo && (
          <Pressable style={{ marginLeft: 12 }} hitSlop={10} onPress={onToggleVideo}>
            <Image
              source={localParticipant?.isVideoEnabled ? videoOnIcon : videoOffIcon}
              style={styles.bottomControlButtonImage}
            />
          </Pressable>
        )}
        {onToggleSpeaker && (
          <Pressable style={{ paddingHorizontal: 12 }} hitSlop={10} onPress={onToggleSpeaker}>
            <Image
              source={isSpeakerOn ? speakerOnIcon : speakerOffIcon}
              style={styles.bottomControlButtonImage}
            />
          </Pressable>
        )}
        {onExit && (
          <Pressable hitSlop={10} disabled={!room} onPress={onExit}>
            <SBIcon icon={'btnCallEnd'} size={48} />
          </Pressable>
        )}
      </View>
    </View>
  );
};

// Check if participant is the local user
const isLocalParticipant = (participant: Participant, localParticipant: LocalParticipant | null) => {
  return !!localParticipant && participant.participantId === localParticipant.participantId;
};

// Get audio/video enabled state for participant
const getIsEnabled = (participant: Participant, localParticipant: LocalParticipant | null, type: 'video' | 'audio') => {
  const isLocal = isLocalParticipant(participant, localParticipant);
  if (type === 'video') {
    if (isLocal && localParticipant) return localParticipant.isVideoEnabled;
    return participant.isVideoEnabled;
  } else {
    if (isLocal && localParticipant) return localParticipant.isAudioEnabled;
    return participant.isAudioEnabled;
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  minimizedContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerText: {
    color: Palette.background50,
    fontSize: 16,
    fontFamily: 'Figtree-Regular',
    marginLeft: 10,
  },
  fullscreenContainer: {
    flex: 1,
    backgroundColor: Palette.background600,
  },
  gridContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenVideoContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  smallVideoContainer: {
    position: 'absolute',
    top: 20,
    left: 10,
    zIndex: 999,
  },
  participantCell: {
    backgroundColor: Palette.background500,
    margin: MARGIN_SIZE,
    overflow: 'hidden',
    position: 'relative',
  },
  smallVideoCell: {
    width: SMALL_VIDEO_WIDTH,
    height: SMALL_VIDEO_HEIGHT,
    backgroundColor: Palette.background500,
    overflow: 'hidden',
    position: 'relative',
  },
  videoViewElement: {
    width: '100%',
    height: '100%',
  },
  videoOverlay: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Palette.background500,
  },
  profileImage: {
    width: '40%',
    aspectRatio: 1,
    borderRadius: 100,
    backgroundColor: Palette.background300,
  },
  userIdBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.overlay01 || 'rgba(0, 0, 0, 0.4)',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  userIdText: {
    color: 'white',
    fontSize: 10,
    flexShrink: 1,
  },
  TopControlOverlay: {
    position: 'absolute',
    top: 20,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    zIndex: 1000,
  },
  BottomControlOverlay: {
    position: 'absolute',
    bottom: 30,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  topControlButtonImage: {
    width: 24,
    height: 24,
    tintColor: Palette.background50,
  },
  bottomControlButtonImage: {
    width: 48,
    height: 48,
    resizeMode: 'contain',
  },
  minimizedControlButtonImage: {
    width: 47,
    height: 47,
    resizeMode: 'contain',
  },
});

export default GroupCallVideoStreamView;