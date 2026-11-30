package com.studiovektor.dynomark;

import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.DataItem;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.WearableListenerService;

/**
 * Receives climbs, undos and "end session" from the Wear OS app, even when DYNOMARK isn't open.
 * Each item goes into the WatchLink inbox and is then deleted from the Data Layer.
 */
public class WearListenerService extends WearableListenerService {
    @Override
    public void onDataChanged(DataEventBuffer events) {
        for (DataEvent e : events) {
            if (e.getType() != DataEvent.TYPE_CHANGED) continue;
            DataItem item = e.getDataItem();
            String path = item.getUri().getPath();
            if (path == null || !path.startsWith(WatchLink.ITEM_PREFIX + "/")) continue;
            String json = DataMapItem.fromDataItem(item).getDataMap().getString("json");
            if (json != null) WatchLink.add(this, json);
            WatchLink.consumed(this, item.getUri());
        }
    }
}
