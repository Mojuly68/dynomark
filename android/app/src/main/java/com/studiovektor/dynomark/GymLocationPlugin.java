package com.studiovektor.dynomark;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;

import androidx.core.content.ContextCompat;
import androidx.core.location.LocationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * GymLocation.current() from JS (src/lib/location.ts), the Android twin of ios/App/App/GymLocation.swift: one rough
 * position, asked for only when the climber taps Nearby. Nothing is stored or sent; the app sorts its own gym list.
 * Only approximate location is requested.
 */
@CapacitorPlugin(name = "GymLocation", permissions = @Permission(alias = "coarse", strings = { Manifest.permission.ACCESS_COARSE_LOCATION }))
public class GymLocationPlugin extends Plugin {
    private static final long WAIT_MS = 12_000;

    @PluginMethod
    public void current(PluginCall call) {
        if (getPermissionState("coarse") == PermissionState.GRANTED) locate(call);
        else requestPermissionForAlias("coarse", call, "answered");
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        if (getPermissionState("coarse") == PermissionState.GRANTED) locate(call);
        else call.reject("denied", "denied");
    }

    @SuppressLint("MissingPermission")
    private void locate(PluginCall call) {
        LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (lm == null || !LocationManagerCompat.isLocationEnabled(lm)) {
            call.reject("unavailable", "unavailable");
            return;
        }
        String provider = provider(lm);
        if (provider == null) {
            answer(call, lastKnown(lm));
            return;
        }
        // Both answers below run on the main thread, so the flag needs no lock.
        boolean[] done = { false };
        CancellationSignal cancel = new CancellationSignal();
        try {
            LocationManagerCompat.getCurrentLocation(lm, provider, cancel, ContextCompat.getMainExecutor(getContext()), (l) -> {
                if (done[0]) return;
                done[0] = true;
                answer(call, l != null ? l : lastKnown(lm));
            });
        } catch (Exception e) {
            answer(call, lastKnown(lm));
            return;
        }
        new Handler(Looper.getMainLooper()).postDelayed(
            () -> {
                if (done[0]) return;
                done[0] = true;
                cancel.cancel();
                answer(call, lastKnown(lm));
            },
            WAIT_MS
        );
    }

    private static String provider(LocationManager lm) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && usable(lm, LocationManager.FUSED_PROVIDER)) return LocationManager.FUSED_PROVIDER;
        return usable(lm, LocationManager.NETWORK_PROVIDER) ? LocationManager.NETWORK_PROVIDER : null;
    }

    private static boolean usable(LocationManager lm, String p) {
        try {
            return lm.getAllProviders().contains(p) && lm.isProviderEnabled(p);
        } catch (Exception e) {
            return false;
        }
    }

    @SuppressLint("MissingPermission")
    private static Location lastKnown(LocationManager lm) {
        Location best = null;
        for (String p : lm.getAllProviders()) {
            try {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            } catch (Exception ignored) {
                // this provider needs precise location
            }
        }
        return best;
    }

    private static void answer(PluginCall call, Location l) {
        if (l == null) {
            call.reject("unavailable", "unavailable");
            return;
        }
        JSObject r = new JSObject();
        r.put("lat", l.getLatitude());
        r.put("lng", l.getLongitude());
        call.resolve(r);
    }
}
