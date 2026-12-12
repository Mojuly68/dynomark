package com.studiovektor.dynomark;

import android.os.Build;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // App-local plugins must be registered before the bridge starts.
        registerPlugin(WatchBridgePlugin.class); // Wear OS link (src/lib/watch.ts)
        registerPlugin(AppThemePlugin.class); // system bar colors (src/lib/native.ts)
        registerPlugin(GymLocationPlugin.class); // Nearby gyms (src/lib/location.ts)
        registerPlugin(ReviewPlugin.class); // Play in-app rating (src/lib/review.ts)
        // Crew nearby (src/crew/radio.ts). Older Android needs the location to scan, so it stays hidden there.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) registerPlugin(NearbyPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
