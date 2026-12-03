package com.hawassamesob.hawassa_mesob_vip

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import io.flutter.embedding.android.FlutterActivity

class MainActivity : FlutterActivity() {
    private var nativeSplashOverlay: View? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val overlay = LayoutInflater.from(this).inflate(R.layout.native_splash, null)
        nativeSplashOverlay = overlay
        addContentView(
            overlay,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
    }

    override fun onFlutterUiDisplayed() {
        super.onFlutterUiDisplayed()
        val overlay = nativeSplashOverlay ?: return
        overlay.postDelayed({
            overlay.visibility = View.GONE
            (overlay.parent as? ViewGroup)?.removeView(overlay)
            if (nativeSplashOverlay === overlay) {
                nativeSplashOverlay = null
            }
        }, 60L)
    }
}
