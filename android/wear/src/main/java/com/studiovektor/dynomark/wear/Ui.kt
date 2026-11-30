package com.studiovektor.dynomark.wear

import android.app.Activity
import android.content.Context
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.WindowManager
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import androidx.wear.compose.navigation.SwipeDismissableNavHost
import androidx.wear.compose.navigation.composable
import androidx.wear.compose.navigation.rememberSwipeDismissableNavController
import kotlinx.coroutines.delay
import kotlin.math.ceil
import kotlin.math.roundToInt

object Theme {
    val route = Color(0xFFC6F432)
    val boulder = Color(0xFFFF8A3D)
    val ink = Color(0xFFF2F1EC)
    val muted = Color(0xFF9A9CA3)
    val tile = Color(0xFF1E1F23)
    val ink2 = Color(0xFF111214)
}

/** Short haptics, like the Apple Watch app's click / success / start / stop. */
class Haptics(context: Context) {
    private val v: Vibrator? = context.getSystemService(Vibrator::class.java)
    private fun play(e: VibrationEffect) { try { v?.vibrate(e) } catch (_: Exception) { } }
    fun tick() = play(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK))
    fun click() = play(VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK))
    fun success() = play(VibrationEffect.createPredefined(VibrationEffect.EFFECT_DOUBLE_CLICK))
    fun start() = play(VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK))
    fun stop() = play(VibrationEffect.createWaveform(longArrayOf(0, 140, 90, 140), -1))
}

fun clock(ms: Long): String {
    val s = (ms / 1000).coerceAtLeast(0)
    val h = s / 3600; val m = (s % 3600) / 60; val ss = s % 60
    return if (h > 0) "%d:%02d:%02d".format(h, m, ss) else "%d:%02d".format(m, ss)
}

fun fmt(v: Double): String = if (v == Math.rint(v)) v.toInt().toString() else "%.1f".format(v)

/**
 * Turn the crown (rotary input) in steps: at most one step per event, so a clicking bezel
 * (one big event per detent) moves one grade, and a smooth crown needs a short turn per step.
 */
@Composable
fun Modifier.crown(onStep: (Int) -> Unit): Modifier {
    val fr = remember { FocusRequester() }
    var acc by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) { try { fr.requestFocus() } catch (_: Exception) { } }
    return this
        .onRotaryScrollEvent { e ->
            if ((acc > 0f) != (e.verticalScrollPixels > 0f)) acc = 0f // direction changed
            acc += e.verticalScrollPixels
            val th = 64f
            if (acc >= th) { onStep(1); acc = 0f } else if (acc <= -th) { onStep(-1); acc = 0f }
            true
        }
        .focusRequester(fr)
        .focusable()
}

@Composable
fun T(
    text: String, size: TextUnit, color: Color = Theme.ink, weight: FontWeight = FontWeight.Normal,
    mono: Boolean = false, align: TextAlign = TextAlign.Center, modifier: Modifier = Modifier, maxLines: Int = 2,
) = Text(
    text, modifier = modifier, color = color, fontSize = size, fontWeight = weight,
    fontFamily = FontFamily.Default, textAlign = align,
    maxLines = maxLines, overflow = TextOverflow.Ellipsis,
    // Numbers that tick (timers, counts) use tabular figures so they don't jump around.
    style = if (mono) TextStyle(fontFeatureSettings = "tnum") else TextStyle.Default,
)

/** A filled pill button. */
@Composable
fun Pill(
    label: String, color: Color, onClick: () -> Unit, modifier: Modifier = Modifier,
    textColor: Color = Theme.ink2, height: Dp = 44.dp, size: TextUnit = 16.sp,
) {
    Box(
        modifier
            .heightIn(min = height)
            .clip(RoundedCornerShape(50))
            .background(color)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp),
        contentAlignment = Alignment.Center,
    ) { T(label, size, textColor, FontWeight.Bold, maxLines = 1) }
}

/** A text-only button. */
@Composable
fun Link(label: String, color: Color = Theme.ink, size: TextUnit = 15.sp, onClick: () -> Unit) {
    Box(
        Modifier.clip(RoundedCornerShape(50)).clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 8.dp),
        contentAlignment = Alignment.Center,
    ) { T(label, size, color, FontWeight.SemiBold, maxLines = 1) }
}

/** Small round watches (under 210 dp) and large text: tighter layouts, so nothing is cut off or runs into the clock. */
@Composable
fun compact(): Boolean {
    val c = LocalConfiguration.current
    return c.screenWidthDp < 210 || c.fontScale > 1.1f
}

/** One line that gets smaller instead of being cut off. */
@Composable
fun FitText(text: String, max: TextUnit, color: Color = Theme.ink, weight: FontWeight = FontWeight.Bold, align: TextAlign = TextAlign.Start) = BasicText(
    text, style = TextStyle(color = color, fontWeight = weight, textAlign = align), maxLines = 1, softWrap = false,
    autoSize = TextAutoSize.StepBased(minFontSize = 9.sp, maxFontSize = max, stepSize = 0.5.sp),
)

@Composable
fun Screen(clearClock: Boolean = false, content: @Composable () -> Unit) {
    val c = LocalConfiguration.current
    // Large text on a small watch: start a little lower, clear of the clock.
    val top = if (clearClock && c.screenWidthDp < 210 && c.fontScale > 1.1f) 14.dp else 0.dp
    Box(Modifier.fillMaxSize().background(Color.Black).padding(start = 18.dp, end = 18.dp, top = top), contentAlignment = Alignment.Center) {
        content()
    }
}

@Composable
fun DynomarkWatchApp(m: WatchModel) {
    val haptics = Haptics(LocalContext.current)
    MaterialTheme {
        AppScaffold {
            val nav = rememberSwipeDismissableNavController()
            SwipeDismissableNavHost(navController = nav, startDestination = "home") {
                composable("home") { Home(m, nav, haptics) }
                composable("grade") { GradePicker(m, nav, haptics) }
                composable("outcome") { OutcomePicker(m, nav, haptics) }
                composable("tries/{key}") { e ->
                    val o = outcomesFor(m.kind).firstOrNull { it.key == e.arguments?.getString("key") }
                    if (o != null) TriesPicker(m, o, nav, haptics)
                }
                composable("logged") { Logged(m, nav, haptics) }
                composable("end") { EndConfirm(m, nav, haptics) }
                composable("hang/{added}") { e ->
                    HangRun(m, e.arguments?.getString("added")?.toDoubleOrNull() ?: 0.0, nav, haptics)
                }
            }
        }
    }
}

// Home: two vertical pages, Session and Hang (like the Apple Watch app).

@Composable
fun Home(m: WatchModel, nav: NavHostController, haptics: Haptics) {
    val pager = rememberPagerState(pageCount = { 2 })
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        VerticalPager(state = pager, modifier = Modifier.fillMaxSize()) { page ->
            if (page == 0) SessionPage(m, nav) else HangPage(m, nav, haptics)
        }
        // Page dots on the right edge.
        Column(
            Modifier.align(Alignment.CenterEnd).padding(end = 5.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            repeat(2) { i ->
                Box(Modifier.size(5.dp).clip(CircleShape).background(if (pager.currentPage == i) Theme.ink else Theme.muted.copy(alpha = 0.4f)))
            }
        }
    }
}

@Composable
fun SessionPage(m: WatchModel, nav: NavHostController) {
    val small = compact()
    Screen(clearClock = true) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(if (small) 2.dp else 6.dp)) {
            val start = m.sessionStart
            if (start != null) {
                var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
                LaunchedEffect(start) { while (true) { now = System.currentTimeMillis(); delay(1000) } }
                T(clock(now - start), if (small) 24.sp else 32.sp, weight = FontWeight.Bold, mono = true, maxLines = 1)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    T(if (m.sends == 1) "1 send" else "${m.sends} sends", 14.sp, Theme.muted)
                    m.top?.let {
                        T(" · top ", 14.sp, Theme.muted)
                        T(it, 14.sp, Theme.boulder, FontWeight.Bold)
                    }
                }
            } else {
                T("Ready", if (small) 24.sp else 28.sp, weight = FontWeight.Black)
                T(m.gymName ?: "Your first log starts a session", if (small) 12.sp else 13.sp, Theme.muted)
            }
            if (m.unsynced.isNotEmpty()) {
                T(
                    if (small) "${m.unsynced.size} waiting for phone"
                    else if (m.unsynced.size == 1) "1 climb waiting for phone" else "${m.unsynced.size} climbs waiting for phone",
                    12.sp, Theme.muted, maxLines = 1,
                )
            }
            if (m.canLog) {
                Pill("+  Log climb", Theme.route, { m.startLog(); nav.navigate("grade") }, Modifier.fillMaxWidth(), height = if (small) 40.dp else 44.dp, size = 17.sp)
            } else {
                T("Pick your gym in DYNOMARK on your phone first.", 14.sp, Theme.muted)
            }
            if (start != null) Link("End session", size = if (small) 14.sp else 15.sp) { nav.navigate("end") }
        }
    }
}

@Composable
fun EndConfirm(m: WatchModel, nav: NavHostController, haptics: Haptics) {
    Screen {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            FitText("End this session?", 17.sp, align = TextAlign.Center)
            Pill("End session", Theme.boulder, { m.endSession(); haptics.stop(); nav.popBackStack() }, Modifier.fillMaxWidth())
            Link("Keep going") { nav.popBackStack() }
        }
    }
}

// Log flow: grade -> outcome -> (tries) -> logged.

@Composable
fun GradePicker(m: WatchModel, nav: NavHostController, haptics: Haptics) {
    val list = m.labels
    val i = m.gradeIndex
    val accent = if (m.kind == ClimbKind.Boulder) Theme.boulder else Theme.route
    Screen {
        Column(
            Modifier.fillMaxWidth().crown { d -> if (m.step(d)) haptics.tick() },
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Link(if (m.kind == ClimbKind.Boulder) "Boulder  ⇄" else "Route  ⇄", accent) { m.toggleKind(); haptics.click() }
            NeighbourGrade(if (i > 0) list[i - 1] else null) { if (m.step(-1)) haptics.click() }
            Box(
                Modifier
                    .fillMaxWidth()
                    .heightIn(min = 60.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .border(2.5.dp, accent, RoundedCornerShape(16.dp))
                    .clickable { nav.navigate("outcome") }
                    .semantics { contentDescription = "Grade ${list[i]}. Tap to choose the outcome." },
                contentAlignment = Alignment.Center,
            ) {
                // Other grade systems have longer labels ("VII+/VIII-").
                val size = when { list[i].length <= 5 -> 40.sp; list[i].length <= 7 -> 34.sp; else -> 28.sp }
                T(list[i], size, accent, FontWeight.Black, maxLines = 1)
            }
            NeighbourGrade(if (i < list.size - 1) list[i + 1] else null) { if (m.step(1)) haptics.click() }
            if (!compact()) T("Turn the crown or tap a grade", 11.sp, Theme.muted, maxLines = 1)
        }
    }
}

@Composable
fun NeighbourGrade(g: String?, onClick: () -> Unit) {
    Box(
        Modifier.fillMaxWidth().height(26.dp).then(if (g != null) Modifier.clickable(onClick = onClick) else Modifier),
        contentAlignment = Alignment.Center,
    ) { if (g != null) T(g, 17.sp, Theme.muted.copy(alpha = 0.75f), FontWeight.SemiBold, maxLines = 1) }
}

@Composable
fun OutcomePicker(m: WatchModel, nav: NavHostController, haptics: Haptics) {
    val accent = if (m.kind == ClimbKind.Boulder) Theme.boulder else Theme.route
    val list = outcomesFor(m.kind)
    Screen {
        Column(Modifier.padding(horizontal = 6.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            T(m.gradeShown, 16.sp, accent, FontWeight.Bold, maxLines = 1)
            for (row in list.chunked(2)) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    for (o in row) {
                        Column(
                            Modifier
                                .weight(1f)
                                .heightIn(min = 50.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Theme.tile)
                                .border(1.5.dp, if (o.isSend) accent.copy(alpha = 0.6f) else Theme.muted.copy(alpha = 0.3f), RoundedCornerShape(14.dp))
                                .clickable {
                                    if (o.askTries) {
                                        m.prepareTries(o); nav.navigate("tries/${o.key}")
                                    } else {
                                        m.log(o, 1)
                                        if (o.isSend) haptics.success() else haptics.click()
                                        nav.navigate("logged") { popUpTo("home") }
                                    }
                                }
                                .padding(horizontal = 8.dp, vertical = 6.dp),
                            verticalArrangement = Arrangement.Center,
                        ) {
                            FitText(o.label, 15.sp, weight = FontWeight.Black)
                            FitText(o.hint, 11.sp, Theme.muted, FontWeight.Normal)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun TriesPicker(m: WatchModel, o: OutcomeChoice, nav: NavHostController, haptics: Haptics) {
    val accent = if (m.kind == ClimbKind.Boulder) Theme.boulder else Theme.route
    fun set(v: Int) { val n = v.coerceIn(1, 50); if (n != m.tries) { m.tries = n; haptics.tick() } }
    Screen {
        Column(
            Modifier.crown { d -> set(m.tries + d) },
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            FitText("${m.gradeShown} · ${o.label}", 13.sp, accent, align = TextAlign.Center)
            T(if (o.isSend) "Tries to send" else "Tries today", 13.sp, Theme.muted)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                RoundKey("−") { set(m.tries - 1) }
                T("${m.tries}", if (compact()) 36.sp else 46.sp, weight = FontWeight.Black, mono = true, modifier = Modifier.width(if (compact()) 56.dp else 64.dp), maxLines = 1)
                RoundKey("+") { set(m.tries + 1) }
            }
            Pill("Log it", accent, {
                m.log(o, m.tries)
                if (o.isSend) haptics.success() else haptics.click()
                nav.navigate("logged") { popUpTo("home") }
            }, Modifier.fillMaxWidth(), height = 40.dp)
        }
    }
}

@Composable
fun CheckMark(color: Color, modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val w = size.width
        val p = androidx.compose.ui.graphics.Path().apply {
            moveTo(w * 0.12f, w * 0.52f); lineTo(w * 0.40f, w * 0.78f); lineTo(w * 0.88f, w * 0.24f)
        }
        drawPath(p, color, style = Stroke(w * 0.15f, cap = StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round))
    }
}

@Composable
fun RoundKey(label: String, onClick: () -> Unit) {
    Box(
        Modifier.size(38.dp).clip(CircleShape).background(Theme.tile).clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) { T(label, 22.sp, weight = FontWeight.Bold, maxLines = 1) }
}

@Composable
fun Logged(m: WatchModel, nav: NavHostController, haptics: Haptics) {
    val c = m.last
    LaunchedEffect(Unit) {
        delay(2600)
        if (nav.currentDestination?.route == "logged") nav.popBackStack()
    }
    val small = compact()
    Screen(clearClock = true) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(if (small) 2.dp else 6.dp)) {
            Box(Modifier.size(if (small) 40.dp else 60.dp).clip(CircleShape).background(Theme.route), contentAlignment = Alignment.Center) {
                CheckMark(Theme.ink2, Modifier.size(if (small) 20.dp else 28.dp))
            }
            if (c != null) {
                val grade = m.shown(c.grade, c.kind)
                val color = if (c.kind == "boulder") Theme.boulder else Theme.route
                val result = c.label + (if (c.attempts > 1) " · ${c.attempts} tries" else "")
                if (grade.length + result.length <= 20) {
                    Row {
                        T(grade, 16.sp, color, FontWeight.Black, maxLines = 1)
                        T(" · $result", 16.sp, weight = FontWeight.Black, maxLines = 1)
                    }
                } else { // long labels: grade above the result
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        T(grade, 16.sp, color, FontWeight.Black, maxLines = 1)
                        T(result, 15.sp, weight = FontWeight.Black, maxLines = 1)
                    }
                }
            }
            T(if (m.sends == 1) "1 send this session" else "${m.sends} sends this session", 13.sp, Theme.muted)
            Link("Undo") { m.undo(); haptics.click(); nav.popBackStack() }
        }
    }
}

// Hangboard: 3 x 7 s max hangs, 2 min rest.

@Composable
fun HangPage(m: WatchModel, nav: NavHostController, haptics: Haptics) {
    var added by remember { mutableDoubleStateOf(0.0) }
    val step = if (m.units == "kg") 1.0 else 2.5
    fun set(v: Double) { val n = v.coerceIn(-40.0, 80.0); if (n != added) { added = n; haptics.tick() } }
    Screen {
        Column(
            Modifier.fillMaxWidth().crown { d -> set(added + d * step) },
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            T("Max hangs · 3 × 7 s", 14.sp, Theme.muted, maxLines = 1)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                RoundKey("−") { set(added - step) }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    T((if (added >= 0) "+" else "") + fmt(added) + " " + m.units, 15.sp, weight = FontWeight.Bold, maxLines = 1)
                    val bw = m.context?.bodyWeight
                    if (bw != null && bw > 0) T("${((bw + added) / bw * 100).roundToInt()}% BW", 13.sp, Theme.route, maxLines = 1)
                }
                RoundKey("+") { set(added + step) }
            }
            if (!compact()) T("Crown: added weight", 11.sp, Theme.muted, maxLines = 1)
            Pill("Start", Theme.route, { nav.navigate("hang/$added") }, Modifier.fillMaxWidth(0.9f), height = 40.dp)
        }
    }
}

data class HangPhase(val rep: Int, val isHang: Boolean, val leftMs: Long, val totalMs: Long, val done: Boolean) {
    val key get() = if (done) "done" else "$rep-$isHang"
}

const val HANG_MS = 7_000L
const val REST_MS = 120_000L
const val REPS = 3

fun hangState(elapsed: Long): HangPhase {
    var t = elapsed
    for (r in 1..REPS) {
        if (t < HANG_MS) return HangPhase(r, true, HANG_MS - t, HANG_MS, false)
        t -= HANG_MS
        if (r == REPS) break
        if (t < REST_MS) return HangPhase(r, false, REST_MS - t, REST_MS, false)
        t -= REST_MS
    }
    return HangPhase(REPS, false, 0, 1, true)
}

/**
 * The timer runs from the clock, so the countdown stays right if the screen dims. The screen is kept on
 * and the app is ambient-capable (MainActivity), so the haptics keep firing with the wrist down:
 * a tap for each of the last 3 seconds of a hang, and a cue at each hang/rest switch.
 */
@Composable
fun HangRun(m: WatchModel, added: Double, nav: NavHostController, haptics: Haptics) {
    val activity = LocalContext.current as? Activity
    DisposableEffect(Unit) {
        activity?.window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        onDispose { activity?.window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    }
    val start = remember { SystemClock.elapsedRealtime() }
    var phase by remember { mutableStateOf(hangState(0)) }
    LaunchedEffect(Unit) {
        haptics.start()
        var lastKey = phase.key
        var lastTick = -1
        while (true) {
            val p = hangState(SystemClock.elapsedRealtime() - start)
            phase = p
            if (p.key != lastKey) {
                if (p.done) haptics.success() else if (p.isHang) haptics.start() else haptics.stop()
                lastKey = p.key
                lastTick = -1
            }
            if (p.isHang && !p.done) {
                val s = ceil(p.leftMs / 1000.0).toInt()
                if (s in 1..3 && s != lastTick) { lastTick = s; if (s < 3 || p.leftMs < 2900) haptics.click() }
            }
            if (p.done) break
            delay(200)
        }
    }
    val s = phase
    val ring = if (s.isHang) Theme.route else Theme.boulder
    val small = compact()
    Screen(clearClock = true) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(if (small) 2.dp else 4.dp)) {
            T(if (s.done) "Done" else "Rep ${s.rep} of $REPS", 13.sp, Theme.muted)
            Box(Modifier.size(if (small) 88.dp else 104.dp), contentAlignment = Alignment.Center) {
                Canvas(Modifier.fillMaxSize()) {
                    val w = 8.dp.toPx()
                    val d = size.minDimension - w
                    val tl = Offset((size.width - d) / 2, (size.height - d) / 2)
                    drawArc(Theme.tile, 0f, 360f, false, tl, Size(d, d), style = Stroke(w))
                    val frac = if (s.done) 1f else (s.leftMs.toFloat() / s.totalMs).coerceIn(0f, 1f)
                    drawArc(ring, -90f, 360f * frac, false, tl, Size(d, d), style = Stroke(w, cap = StrokeCap.Round))
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    if (s.done) CheckMark(Theme.route, Modifier.size(40.dp))
                    else T(
                        if (s.isHang) ceil(s.leftMs / 1000.0).toInt().toString() else clock((ceil(s.leftMs / 1000.0) * 1000).toLong()),
                        if (s.isHang) (if (small) 34.sp else 42.sp) else (if (small) 24.sp else 28.sp), weight = FontWeight.Black, mono = true, maxLines = 1,
                    )
                    T(if (s.done) "Nice work" else if (s.isHang) "HANG" else "REST", 12.sp, ring, FontWeight.Bold, maxLines = 1)
                }
            }
            if (!small) T((if (added >= 0) "+" else "") + fmt(added) + " " + m.units, 13.sp, weight = FontWeight.Bold, maxLines = 1)
            Link(if (s.done) "Close" else "Stop") { nav.popBackStack() }
        }
    }
}
