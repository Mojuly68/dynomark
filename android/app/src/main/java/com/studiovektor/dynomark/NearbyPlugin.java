package com.studiovektor.dynomark;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;
import android.os.SystemClock;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Crew nearby (src/crew/radio.ts), the Android twin of ios/App/App/Nearby.swift. Sends out one service id whose second
 * half is a random code from the server, and listens for others like it. Nothing connects, no name is sent, and it only
 * runs while the app is open. Android 12 and later (MainActivity registers it only there): before that, Bluetooth
 * scanning asks for the location, which Crew nearby never uses.
 */
@SuppressLint("MissingPermission") // asked for in start()
@CapacitorPlugin(name = "Nearby", permissions = @Permission(alias = "bluetooth", strings = { Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_ADVERTISE }))
public class NearbyPlugin extends Plugin {
    /** DYNOMARK's own: the same as NearbyRadio.prefix in Nearby.swift (D1A0C11B-7B3E-4D52-). */
    private static final long PREFIX = 0xD1A0C11B7B3E4D52L;
    private static final long FRESH_MS = 12_000, TELL_MS = 2_500;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String, Long> heard = new HashMap<>();
    private String code;
    private boolean scanning;
    private BroadcastReceiver power;

    private BluetoothAdapter adapter() {
        BluetoothManager m = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return m == null ? null : m.getAdapter();
    }

    private String state() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || adapter() == null) return "unsupported";
        if (getPermissionState("bluetooth") != PermissionState.GRANTED) return "denied";
        return adapter().isEnabled() ? "on" : "off";
    }

    @PluginMethod
    public void start(PluginCall call) {
        String c = call.getString("code", "");
        if (c == null || !c.matches("[0-9a-f]{16}")) { call.reject("bad code"); return; }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && adapter() != null && getPermissionState("bluetooth") != PermissionState.GRANTED) {
            requestPermissionForAlias("bluetooth", call, "asked");
            return;
        }
        begin(call);
    }

    @PermissionCallback
    private void asked(PluginCall call) { begin(call); }

    private void begin(PluginCall call) {
        main.post(() -> {
            code = call.getString("code");
            watchPower();
            run();
            JSObject r = new JSObject();
            r.put("state", state());
            call.resolve(r);
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> { halt(); call.resolve(); });
    }

    private void run() {
        if (code == null || !state().equals("on")) return;
        BluetoothLeAdvertiser a = adapter().getBluetoothLeAdvertiser();
        if (a != null) {
            a.stopAdvertising(sent);
            ParcelUuid id = new ParcelUuid(new UUID(PREFIX, Long.parseUnsignedLong(code, 16)));
            a.startAdvertising(
                new AdvertiseSettings.Builder().setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_BALANCED).setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM).setConnectable(false).build(),
                new AdvertiseData.Builder().addServiceUuid(id).setIncludeDeviceName(false).build(), sent);
        }
        BluetoothLeScanner s = adapter().getBluetoothLeScanner();
        if (s != null && !scanning) {
            ScanFilter f = new ScanFilter.Builder().setServiceUuid(new ParcelUuid(new UUID(PREFIX, 0)), new ParcelUuid(new UUID(-1L, 0))).build();
            s.startScan(Collections.singletonList(f), new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_BALANCED).build(), found);
            scanning = true;
        }
        main.removeCallbacks(tell);
        main.postDelayed(tell, TELL_MS);
    }

    private void halt() {
        code = null;
        main.removeCallbacks(tell);
        heard.clear();
        if (power != null) { getContext().unregisterReceiver(power); power = null; }
        if (state().equals("on")) {
            BluetoothLeAdvertiser a = adapter().getBluetoothLeAdvertiser();
            if (a != null) a.stopAdvertising(sent);
            BluetoothLeScanner s = adapter().getBluetoothLeScanner();
            if (s != null && scanning) s.stopScan(found);
        }
        scanning = false;
    }

    /** Bluetooth switched off or on while the app is looking. */
    private void watchPower() {
        if (power != null) return;
        power = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                int now = i.getIntExtra(BluetoothAdapter.EXTRA_STATE, -1);
                if (now != BluetoothAdapter.STATE_ON && now != BluetoothAdapter.STATE_OFF) return;
                scanning = false;
                run();
                JSObject r = new JSObject();
                r.put("state", state());
                notifyListeners("state", r);
            }
        };
        ContextCompat.registerReceiver(getContext(), power, new IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED), ContextCompat.RECEIVER_EXPORTED);
    }

    private final Runnable tell = new Runnable() {
        @Override
        public void run() {
            long now = SystemClock.elapsedRealtime();
            heard.values().removeIf(t -> now - t > FRESH_MS);
            JSObject r = new JSObject();
            r.put("codes", new JSArray(heard.keySet()));
            notifyListeners("seen", r);
            main.postDelayed(this, TELL_MS);
        }
    };

    private final AdvertiseCallback sent = new AdvertiseCallback() { };

    private final ScanCallback found = new ScanCallback() {
        @Override
        public void onScanResult(int type, ScanResult r) {
            if (r.getScanRecord() == null || r.getScanRecord().getServiceUuids() == null) return;
            for (ParcelUuid p : r.getScanRecord().getServiceUuids()) {
                UUID u = p.getUuid();
                if (u.getMostSignificantBits() != PREFIX) continue;
                String c = String.format("%016x", u.getLeastSignificantBits());
                main.post(() -> { if (code != null && !c.equals(code)) heard.put(c, SystemClock.elapsedRealtime()); });
            }
        }
    };

    @Override
    protected void handleOnDestroy() { halt(); }
}
