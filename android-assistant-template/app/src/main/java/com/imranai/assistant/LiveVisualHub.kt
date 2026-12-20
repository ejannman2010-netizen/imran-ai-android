package com.imranai.assistant

import android.graphics.Bitmap
import android.util.Base64
import java.io.ByteArrayOutputStream
import java.util.concurrent.CopyOnWriteArraySet

/**
 * Hab memori ringan untuk berkongsi keadaan Kongsi Skrin (MediaProjection),
 * tangkapan skrin Assist, serta acara kebenaran antara Activity/Service dan
 * tetingkap terapung VoiceInteractionSession.
 */
object LiveVisualHub {

    interface Listener {
        fun onScreenShareStateChanged(active: Boolean, frame: Bitmap?, statusMessage: String?)
        fun onCameraPermissionResult(granted: Boolean)
    }

    private val listeners = CopyOnWriteArraySet<Listener>()

    @Volatile
    var isScreenSharing: Boolean = false
        private set

    @Volatile
    var latestScreenFrame: Bitmap? = null
        private set

    @Volatile
    var screenCaptureProvider: (() -> Bitmap?)? = null

    @Volatile
    var stopScreenShareCallback: (() -> Unit)? = null

    fun addListener(listener: Listener) {
        listeners.add(listener)
    }

    fun removeListener(listener: Listener) {
        listeners.remove(listener)
    }

    fun updateScreenShareState(active: Boolean, frame: Bitmap? = null, statusMessage: String? = null) {
        isScreenSharing = active
        if (frame != null) {
            latestScreenFrame = frame
        } else if (!active) {
            latestScreenFrame = null
        }
        val snapshot = latestScreenFrame
        listeners.forEach { l ->
            try {
                l.onScreenShareStateChanged(active, snapshot, statusMessage)
            } catch (_: Exception) {
            }
        }
    }

    fun publishScreenFrame(frame: Bitmap) {
        latestScreenFrame = frame
        if (isScreenSharing) {
            listeners.forEach { l ->
                try {
                    l.onScreenShareStateChanged(true, frame, null)
                } catch (_: Exception) {
                }
            }
        }
    }

    fun getBestScreenFrame(): Bitmap? {
        val fresh = try {
            screenCaptureProvider?.invoke()
        } catch (_: Exception) {
            null
        }
        if (fresh != null) {
            latestScreenFrame = fresh
            return fresh
        }
        return latestScreenFrame
    }

    fun requestStopScreenShare() {
        val cb = stopScreenShareCallback
        stopScreenShareCallback = null
        screenCaptureProvider = null
        if (cb != null) {
            try {
                cb.invoke()
            } catch (_: Exception) {
            }
        }
        updateScreenShareState(false, null, "Kongsi skrin dihentikan")
    }

    fun notifyCameraPermissionResult(granted: Boolean) {
        listeners.forEach { l ->
            try {
                l.onCameraPermissionResult(granted)
            } catch (_: Exception) {
            }
        }
    }

    fun bitmapToJpegBase64(source: Bitmap, maxWidth: Int = 768, quality: Int = 78): String? {
        return try {
            val scaled = if (source.width > maxWidth && source.width > 0 && source.height > 0) {
                val ratio = maxWidth.toFloat() / source.width.toFloat()
                val newH = (source.height * ratio).toInt().coerceAtLeast(1)
                Bitmap.createScaledBitmap(source, maxWidth, newH, true)
            } else {
                source
            }
            val baos = ByteArrayOutputStream()
            scaled.compress(Bitmap.CompressFormat.JPEG, quality, baos)
            val bytes = baos.toByteArray()
            if (scaled !== source) {
                scaled.recycle()
            }
            Base64.encodeToString(bytes, Base64.NO_WRAP)
        } catch (_: Exception) {
            null
        }
    }
}
