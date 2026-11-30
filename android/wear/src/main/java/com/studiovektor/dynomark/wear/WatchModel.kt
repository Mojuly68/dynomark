package com.studiovektor.dynomark.wear

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.util.UUID

private const val RECHECK_MS = 15_000L

// Same grades and outcomes as the phone app (src/lib/grades.ts) and the Apple Watch app.
val boulderGrades = listOf("V0", "V1", "V2", "V3", "V4", "V5", "V6", "V7", "V8", "V9", "V10", "V11", "V12+")
val routeGrades = listOf(
    "5.5", "5.6", "5.7", "5.8", "5.9",
    "5.10a", "5.10b", "5.10c", "5.10d",
    "5.11a", "5.11b", "5.11c", "5.11d",
    "5.12a", "5.12b", "5.12c", "5.12d",
    "5.13a", "5.13b", "5.13c", "5.13d",
    "5.14a", "5.14b", "5.14c", "5.14d",
    "5.15a+",
)

enum class ClimbKind(val key: String) { Boulder("boulder"), Route("route") }

data class OutcomeChoice(val key: String, val label: String, val hint: String, val askTries: Boolean, val isSend: Boolean)

fun outcomesFor(kind: ClimbKind): List<OutcomeChoice> = when (kind) {
    ClimbKind.Boulder -> listOf(
        OutcomeChoice("flash", "Flash", "First try", askTries = false, isSend = true),
        OutcomeChoice("sent", "Sent", "After tries", askTries = true, isSend = true),
        OutcomeChoice("project", "Project", "Not yet", askTries = true, isSend = false),
        OutcomeChoice("repeat", "Repeat", "Sent before", askTries = false, isSend = true),
    )
    ClimbKind.Route -> listOf(
        OutcomeChoice("flash", "Flash", "With beta", askTries = false, isSend = true),
        OutcomeChoice("redpoint", "Redpoint", "After tries", askTries = true, isSend = true),
        OutcomeChoice("project", "Project", "Not yet", askTries = true, isSend = false),
        OutcomeChoice("onsight", "On-sight", "No beta", askTries = false, isSend = true),
    )
}

/** What the phone tells the watch (JSON from the web app, see watchContext() in src/lib/watch.ts). */
data class PhoneContext(
    val gym: String?,
    val hasGym: Boolean,
    val units: String,
    val bodyWeight: Double?,
    val boulderIdx: Int?,
    val routeIdx: Int?,
    /** Active session on the phone (ms since 1970), null if none. */
    val sessionStart: Long?,
    val sends: Int,
    val climbs: Int,
    val top: String?,
    /** Watch climb ids the phone has already saved. */
    val watchIds: Set<String>,
    /** How to show boulderGrades / routeGrades in the climber's grade system (same order and length), null for V / YDS. */
    val boulderLabels: List<String>? = null,
    val routeLabels: List<String>? = null,
) {
    companion object {
        fun parse(json: String?): PhoneContext? = try {
            val o = JSONObject(json ?: return null)
            val ids = o.optJSONArray("watchIds") ?: JSONArray()
            PhoneContext(
                gym = o.optString("gym").ifEmpty { null },
                hasGym = o.optBoolean("hasGym", true),
                units = o.optString("units", "lb"),
                bodyWeight = if (o.has("bodyWeight")) o.optDouble("bodyWeight") else null,
                boulderIdx = if (o.has("boulderIdx")) o.optInt("boulderIdx") else null,
                routeIdx = if (o.has("routeIdx")) o.optInt("routeIdx") else null,
                sessionStart = if (o.has("sessionStart")) o.optDouble("sessionStart").toLong() else null,
                sends = o.optInt("sends"),
                climbs = o.optInt("climbs"),
                top = o.optString("top").ifEmpty { null },
                watchIds = (0 until ids.length()).map { ids.optString(it) }.toSet(),
                boulderLabels = labels(o, "boulderLabels", boulderGrades.size),
                routeLabels = labels(o, "routeLabels", routeGrades.size),
            )
        } catch (_: Exception) {
            null
        }

        /** Display labels, only if there is one for every grade. */
        private fun labels(o: JSONObject, key: String, size: Int): List<String>? {
            val a = o.optJSONArray(key) ?: return null
            if (a.length() != size) return null
            return (0 until size).map { a.optString(it) }.takeIf { l -> l.all { it.isNotEmpty() } }
        }
    }
}

data class WatchClimb(
    val id: String, val kind: String, val grade: String, val outcome: String,
    val label: String, val attempts: Int, val isSend: Boolean, val at: Long,
) {
    /** The item the phone saves (same fields as the Apple Watch sends). */
    fun item(): JSONObject = JSONObject()
        .put("kind", "climb").put("id", id).put("type", kind).put("grade", grade).put("outcome", outcome)
        .put("attempts", attempts.toString()).put("at", Instant.ofEpochMilli(at).toString())

    fun toJson(): JSONObject = item().put("label", label).put("isSend", isSend).put("atMs", at)

    companion object {
        fun fromJson(o: JSONObject) = WatchClimb(
            o.getString("id"), o.getString("type"), o.getString("grade"), o.getString("outcome"),
            o.optString("label", o.getString("outcome")), o.optString("attempts", "1").toIntOrNull() ?: 1,
            o.optBoolean("isSend"), o.optLong("atMs"),
        )
    }
}

/** Data Layer paths shared with the phone (android/app/.../WatchLink.java). */
object Paths {
    const val ITEM = "/dynomark/item"      // watch -> phone: one data item per climb / undo / end, deleted by the phone once saved
    const val CONTEXT = "/dynomark/context" // phone -> watch: the latest context JSON
}

/**
 * The watch's state. Climbs are sent to the phone as Data Layer items, which the system delivers
 * even when either app is closed; the phone confirms them through the context (watchIds).
 */
class WatchModel(app: Context) : DataClient.OnDataChangedListener {
    private val prefs = app.getSharedPreferences("dynomark.watch", Context.MODE_PRIVATE)
    private val data = Wearable.getDataClient(app)

    var context by mutableStateOf<PhoneContext?>(null); private set
    var kind by mutableStateOf(ClimbKind.Boulder)
    var boulderIdx by mutableIntStateOf(4)
    var routeIdx by mutableIntStateOf(9)
    var tries by mutableIntStateOf(2)
    var last by mutableStateOf<WatchClimb?>(null); private set
    /** Climbs logged on this watch that the phone hasn't confirmed yet. */
    val unsynced = mutableStateListOf<WatchClimb>()
    var localStart by mutableStateOf<Long?>(null); private set
    /** When End was last pressed here. The phone's context can be older than that until its app next opens. */
    private var endedAt by mutableStateOf(0L)

    private var pickedGradeOnce = false

    init {
        try {
            val a = JSONArray(prefs.getString("unsynced", "[]"))
            for (i in 0 until a.length()) unsynced.add(WatchClimb.fromJson(a.getJSONObject(i)))
        } catch (_: Exception) { /* start clean */ }
        val t = prefs.getLong("localStart", 0L)
        if (t > 0 && System.currentTimeMillis() - t < 12 * 3600_000L) localStart = t
        endedAt = prefs.getLong("endedAt", 0L)
        context = PhoneContext.parse(prefs.getString("context", null))
    }

    // A context update can be missed if Play services restarts on the watch: while climbs wait, look again.
    private val recheck = Handler(Looper.getMainLooper())
    private val recheckTask = object : Runnable {
        override fun run() {
            if (unsynced.isNotEmpty()) readContext()
            recheck.postDelayed(this, RECHECK_MS)
        }
    }

    private fun readContext() {
        data.getDataItems(Uri.Builder().scheme("wear").path(Paths.CONTEXT).build()).addOnSuccessListener { buf ->
            for (item in buf) receive(DataMapItem.fromDataItem(item).dataMap.getString("json"))
            buf.release()
        }
    }

    fun start() {
        data.addListener(this)
        readContext()
        // Anything the phone hasn't confirmed: send again (the phone ignores duplicates).
        for (c in unsynced) put(c.item())
        recheck.removeCallbacks(recheckTask)
        recheck.postDelayed(recheckTask, RECHECK_MS)
    }

    fun stop() {
        recheck.removeCallbacks(recheckTask)
        data.removeListener(this)
    }

    // derived

    val grades: List<String> get() = if (kind == ClimbKind.Boulder) boulderGrades else routeGrades
    val gradeIndex: Int get() = (if (kind == ClimbKind.Boulder) boulderIdx else routeIdx).coerceIn(0, grades.size - 1)
    /** The grade to save and send: always V or YDS. */
    val grade: String get() = grades[gradeIndex]
    /** The grades as shown: the climber's grade system from the phone, or V and YDS. */
    val labels: List<String> get() = labelsFor(kind)
    val gradeShown: String get() = labels[gradeIndex]
    private fun labelsFor(k: ClimbKind): List<String> =
        if (k == ClimbKind.Boulder) context?.boulderLabels ?: boulderGrades else context?.routeLabels ?: routeGrades
    /** A logged grade (always V or YDS) in the climber's grade system. */
    fun shown(grade: String, kindKey: String): String {
        val k = if (kindKey == ClimbKind.Boulder.key) ClimbKind.Boulder else ClimbKind.Route
        val i = (if (k == ClimbKind.Boulder) boulderGrades else routeGrades).indexOf(grade)
        return if (i >= 0) labelsFor(k)[i] else grade
    }
    /** The phone's session, unless it's the one already ended on this watch. */
    private val phoneSession: Long? get() = context?.sessionStart?.takeIf { it > endedAt }
    private val phoneCounts: Boolean get() = context?.sessionStart == null || phoneSession != null
    private val current: List<WatchClimb> get() = unsynced.filter { it.at > endedAt }
    val sessionStart: Long? get() = phoneSession ?: localStart
    val sends: Int get() = (if (phoneCounts) context?.sends ?: 0 else 0) + current.count { it.isSend }
    val climbs: Int get() = (if (phoneCounts) context?.climbs ?: 0 else 0) + current.size
    val top: String?
        get() {
            var best = if (phoneCounts) context?.top else null
            for (c in current) if (c.isSend && c.kind == "boulder") {
                if (boulderGrades.indexOf(c.grade) > (best?.let { boulderGrades.indexOf(it) } ?: -1)) best = c.grade
            }
            return best?.let { shown(it, ClimbKind.Boulder.key) }
        }
    val canLog: Boolean get() = context?.hasGym ?: true
    val gymName: String? get() = context?.gym
    val units: String get() = context?.units ?: "lb"

    // actions

    fun startLog() {
        val ctx = context
        if (!pickedGradeOnce && ctx != null) {
            ctx.boulderIdx?.let { boulderIdx = it }
            ctx.routeIdx?.let { routeIdx = it }
        }
    }

    fun toggleKind() {
        kind = if (kind == ClimbKind.Boulder) ClimbKind.Route else ClimbKind.Boulder
    }

    /** Move the grade by d steps; returns false at either end. */
    fun step(d: Int): Boolean {
        val n = (gradeIndex + d).coerceIn(0, grades.size - 1)
        if (n == gradeIndex) return false
        if (kind == ClimbKind.Boulder) boulderIdx = n else routeIdx = n
        return true
    }

    fun prepareTries(o: OutcomeChoice) {
        pickedGradeOnce = true
        tries = if (o.isSend) 2 else 1
    }

    fun log(o: OutcomeChoice, attempts: Int): WatchClimb {
        pickedGradeOnce = true
        val c = WatchClimb(
            "w-" + UUID.randomUUID().toString(), kind.key, grade, o.key, o.label,
            attempts.coerceAtLeast(1), o.isSend, System.currentTimeMillis(),
        )
        unsynced.add(c)
        if (sessionStart == null) localStart = c.at
        save()
        put(c.item())
        last = c
        return c
    }

    fun undo() {
        val c = last ?: return
        // Take the climb back if it hasn't reached the phone yet, and ask the phone to delete it if it has.
        data.deleteDataItems(Uri.Builder().scheme("wear").path("${Paths.ITEM}/${c.id}").build())
        put(JSONObject().put("kind", "undo").put("id", "u-" + c.id).put("target", c.id))
        unsynced.removeAll { it.id == c.id }
        last = null
        save()
    }

    fun endSession() {
        // "at": the session ends when End was pressed, not when the phone app next opens.
        put(JSONObject().put("kind", "end").put("id", "e-" + UUID.randomUUID().toString()).put("at", Instant.ofEpochMilli(System.currentTimeMillis()).toString()))
        localStart = null
        endedAt = System.currentTimeMillis()
        save()
    }

    private fun put(item: JSONObject) {
        val req = PutDataMapRequest.create("${Paths.ITEM}/${item.getString("id")}").apply {
            dataMap.putString("json", item.toString())
            dataMap.putLong("t", System.currentTimeMillis()) // a resend must count as a change
        }.asPutDataRequest().setUrgent()
        data.putDataItem(req)
    }

    private fun save() {
        prefs.edit()
            .putString("unsynced", JSONArray(unsynced.map { it.toJson() }).toString())
            .putLong("localStart", localStart ?: 0L)
            .putLong("endedAt", endedAt)
            .apply()
    }

    private fun receive(json: String?) {
        val ctx = PhoneContext.parse(json) ?: return
        context = ctx
        prefs.edit().putString("context", json).apply()
        unsynced.removeAll { it.id in ctx.watchIds }
        if (phoneSession != null) localStart = null
        save()
    }

    override fun onDataChanged(events: DataEventBuffer) {
        for (e in events) {
            if (e.type == DataEvent.TYPE_CHANGED && e.dataItem.uri.path == Paths.CONTEXT) {
                receive(DataMapItem.fromDataItem(e.dataItem).dataMap.getString("json"))
            }
        }
    }
}
