declare module 'react-native-video' {
    import { Component } from 'react';
    import { ViewStyle } from 'react-native';
  
    export type VideoProps = {
      source: { uri: string } | number;
      resizeMode?: 'contain' | 'cover' | 'stretch';
      controls?: boolean;
      style?: ViewStyle;
      paused?: boolean;
      onBuffer?: (event: any) => void;
      onError?: (error: any) => void;
      onLoad?: (data: any) => void;
      onProgress?: (data: any) => void;
      onEnd?: () => void;
      repeat?: boolean;
    };
  
    export default class Video extends Component<VideoProps> {}
  }
  