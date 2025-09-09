package com.mediknocksapp.login;

import android.content.Context;
import android.media.AudioManager;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

public class AudioManagerModule extends ReactContextBaseJavaModule {
    private final AudioManager audioManager;

    public AudioManagerModule(ReactApplicationContext reactContext) {
        super(reactContext);
        audioManager = (AudioManager) reactContext.getSystemService(Context.AUDIO_SERVICE);
    }

    @Override
    public String getName() {
        return "AudioManager";
    }

    @ReactMethod
    public void getRingerMode(Promise promise) {
        try {
            int mode = audioManager.getRingerMode();
            switch (mode) {
                case AudioManager.RINGER_MODE_NORMAL:
                    promise.resolve("normal");
                    break;
                case AudioManager.RINGER_MODE_VIBRATE:
                    promise.resolve("vibrate");
                    break;
                case AudioManager.RINGER_MODE_SILENT:
                    promise.resolve("silent");
                    break;
                default:
                    promise.resolve("unknown");
            }
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }
}