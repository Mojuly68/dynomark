package com.studiovektor.dynomark;

import android.content.res.Configuration;
import android.graphics.Color;
import android.view.Window;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Keeps the system bars in step with the app's own theme (src/lib/native.ts, syncStatusBar).
 * With a WebView older than 140 Capacitor pads the page away from the bars and shows the window background there;
 * without this the bars are white on phones in light mode. Same colors as --c-bg in src/index.css.
 */
@CapacitorPlugin(name = "AppTheme")
public class AppThemePlugin extends Plugin {
    private static final int DARK = Color.parseColor("#111214");
    private static final int LIGHT = Color.parseColor("#F3F2ED");
    private boolean dark = true;

    @PluginMethod
    public void set(PluginCall call) {
        dark = Boolean.TRUE.equals(call.getBoolean("dark", true));
        getBridge().executeOnMainThread(() -> {
            apply();
            call.resolve();
        });
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        // Capacitor's SystemBars resets the colors for the phone's theme: put the app's back.
        getBridge().getWebView().post(this::apply);
    }

    private void apply() {
        Window window = getActivity().getWindow();
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
        bars.setAppearanceLightStatusBars(!dark);
        bars.setAppearanceLightNavigationBars(!dark);
        window.getDecorView().setBackgroundColor(dark ? DARK : LIGHT);
    }
}
