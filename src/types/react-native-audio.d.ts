// src/types/react-native-audio.d.ts

declare module 'react-native-audio' {
    export interface AudioRecorderProps {
      SampleRate?: number;
      Channels?: number;
      AudioQuality?: 'Low' | 'Medium' | 'High';
      AudioEncoding?: string;
      MeteringEnabled?: boolean;
    }
  
    interface ProgressData {
      currentTime: number;
      currentMetering?: number;
    }
  
    export const AudioRecorder: {
      prepareRecordingAtPath: (path: string, options: AudioRecorderProps) => Promise<void>;
      startRecording: () => Promise<void>;
      stopRecording: () => Promise<string>;
      pauseRecording: () => Promise<void>;
      resumeRecording: () => Promise<void>;
      onProgress: ((data: ProgressData) => void) | null;
      removeListeners: () => void;
    };
  
    export const AudioUtils: {
      DocumentDirectoryPath: string;
      MainBundlePath: string;
    };
  }