package com.studiovektor.dynomark;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // App-local plugins must be registered before the bridge starts.
        registerPlugin(WatchBridgePlugin.class); // Wear OS link (src/lib/watch.ts)
        registerPlugin(AppThemePlugin.class); // system bar colors (src/lib/native.ts)
        registerPlugin(GymLocationPlugin.class); // Nearby gyms (src/lib/location.ts)
        super.onCreate(savedInstanceState);
    }
}
