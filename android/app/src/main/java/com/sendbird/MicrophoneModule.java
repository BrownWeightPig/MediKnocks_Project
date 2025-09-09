package com.mediknocksapp.login;

import android.content.Intent;
import android.os.Build;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

public class MicrophoneModule extends ReactContextBaseJavaModule {

    private final ReactApplicationContext reactContext;

    public MicrophoneModule(ReactApplicationContext context) {
        super(context);
        this.reactContext = context;
    }

    @Override
    public String getName() {
        return "MicrophoneModule";
    }

    @ReactMethod
    public void startMicrophoneService() {
        Intent intent = new Intent(reactContext, MicrophoneService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            reactContext.startForegroundService(intent);
        } else {
            reactContext.startService(intent);
        }
    }
}
