package com.studiovektor.dynomark.wear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.wear.ambient.AmbientLifecycleObserver

/** DYNOMARK for Wear OS. Climbs go to the phone app, which keeps the log. */
class MainActivity : ComponentActivity() {
    private lateinit var model: WatchModel

    // Ambient-capable: with the wrist down the app stays on screen (dimmed) instead of going to the
    // watch face, so a running hang timer keeps its haptics.
    private val ambient = object : AmbientLifecycleObserver.AmbientLifecycleCallback {
        override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) {}
        override fun onUpdateAmbient() {}
        override fun onExitAmbient() {}
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        model = WatchModel(applicationContext)
        lifecycle.addObserver(AmbientLifecycleObserver(this, ambient))
        setContent { DynomarkWatchApp(model) }
    }

    override fun onStart() {
        super.onStart()
        model.start()
    }

    override fun onStop() {
        model.stop()
        super.onStop()
    }
}
