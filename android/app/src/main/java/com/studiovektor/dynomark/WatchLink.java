package com.studiovektor.dynomark;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;

import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.tasks.Tasks;
import com.google.android.gms.wearable.CapabilityClient;
import com.google.android.gms.wearable.CapabilityInfo;
import com.google.android.gms.wearable.Node;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.PutDataRequest;
import com.google.android.gms.wearable.Wearable;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * The phone end of the Wear OS link (the Android twin of ios/App/App/WatchBridge.swift).
 * Climbs logged on the watch arrive as Data Layer items (WearListenerService, even when the app isn't running)
 * and wait in an inbox until the web app has saved and acknowledged them. The web app sends a small context
 * back (current gym, working grades, today's session) as the data item /dynomark/context.
 */
public final class WatchLink {
    public static final String ITEM_PREFIX = "/dynomark/item";
    public static final String CONTEXT_PATH = "/dynomark/context";
    public static final String CAPABILITY = "dynomark_watch";

    private static final String PREFS = "dynomark.watch";
    private static final String INBOX = "inbox";
    private static final Object LOCK = new Object();

    /** Called on any thread when the inbox gets a new item (the plugin tells the web app). */
    public static volatile Runnable onInbox;
    private static volatile String lastError;

    private WatchLink() {}

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONArray read(Context c) {
        try {
            return new JSONArray(prefs(c).getString(INBOX, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    /** Items from the watch the web app hasn't acknowledged yet, oldest first. */
    public static JSONArray pending(Context c) {
        synchronized (LOCK) {
            return read(c);
        }
    }

    public static void ack(Context c, Set<String> ids) {
        synchronized (LOCK) {
            JSONArray all = read(c), left = new JSONArray();
            for (int i = 0; i < all.length(); i++) {
                JSONObject o = all.optJSONObject(i);
                if (o != null && !ids.contains(o.optString("id"))) left.put(o);
            }
            prefs(c).edit().putString(INBOX, left.toString()).apply();
        }
    }

    /** Store one item (JSON object with at least an id). Duplicates are ignored. */
    public static void add(Context c, String json) {
        boolean added = false;
        synchronized (LOCK) {
            try {
                JSONObject item = new JSONObject(json);
                String id = item.optString("id");
                if (id.isEmpty()) return;
                JSONArray all = read(c);
                for (int i = 0; i < all.length(); i++) {
                    JSONObject o = all.optJSONObject(i);
                    if (o != null && id.equals(o.optString("id"))) return;
                }
                all.put(item);
                prefs(c).edit().putString(INBOX, all.toString()).commit();
                added = true;
            } catch (Exception e) {
                lastError = "bad item: " + e.getMessage();
            }
        }
        Runnable r = onInbox;
        if (added && r != null) r.run();
    }

    /** Context for the watch, as a JSON string (the watch decodes it). */
    public static void send(Context c, String json) {
        PutDataMapRequest req = PutDataMapRequest.create(CONTEXT_PATH);
        req.getDataMap().putString("json", json);
        PutDataRequest put = req.asPutDataRequest().setUrgent();
        Wearable.getDataClient(c.getApplicationContext()).putDataItem(put)
            .addOnSuccessListener(x -> lastError = null)
            .addOnFailureListener(e -> lastError = e.getMessage());
    }

    /** Delete a watch item from the Data Layer once it is safely in the inbox. */
    public static void consumed(Context c, Uri uri) {
        Wearable.getDataClient(c.getApplicationContext()).deleteDataItems(uri);
    }

    /** Link status for the Profile card. Blocking: call off the main thread. */
    public static JSONObject status(Context c) {
        JSONObject out = new JSONObject();
        try {
            Context app = c.getApplicationContext();
            boolean gms = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(app) == ConnectionResult.SUCCESS;
            out.put("supported", gms);
            if (!gms) return out;
            List<Node> nodes = Tasks.await(Wearable.getNodeClient(app).getConnectedNodes(), 5, TimeUnit.SECONDS);
            CapabilityInfo all = Tasks.await(Wearable.getCapabilityClient(app).getCapability(CAPABILITY, CapabilityClient.FILTER_ALL), 5, TimeUnit.SECONDS);
            CapabilityInfo near = Tasks.await(Wearable.getCapabilityClient(app).getCapability(CAPABILITY, CapabilityClient.FILTER_REACHABLE), 5, TimeUnit.SECONDS);
            out.put("activated", true);
            out.put("paired", !nodes.isEmpty());
            out.put("installed", !all.getNodes().isEmpty());
            out.put("reachable", !near.getNodes().isEmpty());
            out.put("waiting", pending(app).length());
            if (lastError != null) out.put("error", lastError);
        } catch (Exception e) {
            try {
                out.put("error", e.getClass().getSimpleName());
            } catch (Exception ignored) {
            }
        }
        return out;
    }

    public static Set<String> ids(JSONArray a) {
        Set<String> s = new HashSet<>();
        for (int i = 0; a != null && i < a.length(); i++) s.add(a.optString(i));
        return s;
    }
}
