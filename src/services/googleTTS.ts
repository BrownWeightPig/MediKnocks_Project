import Sound from 'react-native-sound';
import { Platform } from 'react-native';
import RNFS from 'react-native-fs';

// Using Google Translate's TTS endpoint (free, but limited to 200 characters)
const GOOGLE_TRANSLATE_TTS_URL = 'https://translate.google.com/translate_tts';

class GoogleTTS {
  private currentSound: Sound | null = null;
  private isPlaying: boolean = false;

  // Language code mapping
  private getLanguageCode(language: string): string {
    switch (language) {
      case 'jp':
        return 'ja'; // Japanese
      case 'ko':
        return 'ko'; // Korean
      case 'es':
        return 'es'; // Spanish
      case 'en':
      default:
        return 'en'; // English
    }
  }

  async speak(text: string, language: string = 'en'): Promise<void> {
    try {
      // Stop any currently playing audio
      await this.stop();

      // Google Translate TTS has a limit of ~200 characters
      // Split text if needed
      const chunks = this.splitText(text, 200);
      const languageCode = this.getLanguageCode(language);

      console.log(`Google TTS: Speaking in ${languageCode}`, text);

      for (const chunk of chunks) {
        await this.speakChunk(chunk, languageCode);
      }
    } catch (error) {
      console.error('Google TTS error:', error);
      throw error;
    }
  }

  private splitText(text: string, maxLength: number): string[] {
    if (text.length <= maxLength) {
      return [text];
    }

    const chunks: string[] = [];
    let currentChunk = '';

    // Split by sentences first
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];

    for (const sentence of sentences) {
      if ((currentChunk + sentence).length > maxLength) {
        if (currentChunk) {
          chunks.push(currentChunk.trim());
          currentChunk = '';
        }

        // If a single sentence is too long, split by words
        if (sentence.length > maxLength) {
          const words = sentence.split(' ');
          for (const word of words) {
            if ((currentChunk + ' ' + word).length > maxLength) {
              if (currentChunk) {
                chunks.push(currentChunk.trim());
                currentChunk = '';
              }
            }
            currentChunk += (currentChunk ? ' ' : '') + word;
          }
        } else {
          currentChunk = sentence;
        }
      } else {
        currentChunk += sentence;
      }
    }

    if (currentChunk) {
      chunks.push(currentChunk.trim());
    }

    return chunks;
  }

  private async speakChunk(text: string, languageCode: string): Promise<void> {
    return new Promise(async (resolve, reject) => {
      try {
        // Create URL with parameters
        const params = new URLSearchParams({
          ie: 'UTF-8',
          q: text,
          tl: languageCode,
          client: 'tw-ob',
          ttsspeed: '0.8' // Slightly slower for clarity
        });

        const url = `${GOOGLE_TRANSLATE_TTS_URL}?${params.toString()}`;
        console.log('TTS URL:', url);

        // Create a temporary file path
        const fileName = `tts_${Date.now()}.mp3`;
        const filePath = `${RNFS.CachesDirectoryPath}/${fileName}`;

        // Download the audio file
        const downloadResult = await RNFS.downloadFile({
          fromUrl: url,
          toFile: filePath,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
            'Referer': 'https://translate.google.com/'
          }
        }).promise;

        if (downloadResult.statusCode !== 200) {
          throw new Error(`Failed to download TTS audio: ${downloadResult.statusCode}`);
        }

        // Play the audio file
        Sound.setCategory('Playback');

        this.currentSound = new Sound(filePath, '', (error) => {
          if (error) {
            console.error('Failed to load sound:', error);
            // Clean up the temporary file
            RNFS.unlink(filePath).catch(() => {});
            reject(error);
            return;
          }

          // Play the sound
          this.isPlaying = true;
          this.currentSound?.play((success) => {
            this.isPlaying = false;

            // Clean up
            this.currentSound?.release();
            this.currentSound = null;

            // Delete the temporary file
            RNFS.unlink(filePath).catch(() => {});

            if (success) {
              resolve();
            } else {
              reject(new Error('Playback failed'));
            }
          });
        });
      } catch (error) {
        console.error('Error in speakChunk:', error);
        reject(error);
      }
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.currentSound) {
        this.currentSound.stop(() => {
          this.currentSound?.release();
          this.currentSound = null;
          this.isPlaying = false;
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  isCurrentlyPlaying(): boolean {
    return this.isPlaying;
  }
}

// Export singleton instance
export default new GoogleTTS();