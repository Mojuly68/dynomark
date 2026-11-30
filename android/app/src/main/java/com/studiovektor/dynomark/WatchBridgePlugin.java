package com.studiovektor.dynomark;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

/**
 * Capacitor plugin "WatchBridge" on Android (Wear OS). Same API as the iPhone plugin, so src/lib/watch.ts
 * works unchanged: the web app reads the inbox, acknowledges what it saved and sends context.
 */
@CapacitorPlugin(name = "WatchBridge")
public class WatchBridgePlugin extends Plugin {
    @Override
    public void load() {
        WatchLink.onInbox = () -> notifyListeners("inbox", new JSObject());
    }

    @PluginMethod
    public void pending(PluginCall call) {
        JSObject r = new JSObject();
        try {
            r.put("items", new JSArray(WatchLink.pending(getContext()).toString()));
        } catch (Exception e) {
            r.put("items", new JSArray());
        }
        call.resolve(r);
    }

    @PluginMethod
    public void ack(PluginCall call) {
        JSArray ids = call.getArray("ids");
        WatchLink.ack(getContext(), WatchLink.ids(ids));
        call.resolve();
    }

    @PluginMethod
    public void sendContext(PluginCall call) {
        String json = call.getString("json");
        if (json != null) WatchLink.send(getContext(), json);
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        // Blocking Play services calls: plugin methods run off the main thread.
        JSONObject s = WatchLink.status(getContext());
        try {
            call.resolve(JSObject.fromJSONObject(s));
        } catch (Exception e) {
            call.resolve(new JSObject().put("supported", false));
        }
    }
}
