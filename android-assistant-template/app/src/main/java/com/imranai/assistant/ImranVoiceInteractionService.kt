package com.imranai.assistant

import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.service.voice.VoiceInteractionService
import android.service.voice.VoiceInteractionSession
import java.lang.ref.WeakReference

/**
 * Perkhidmatan utama yang mendaftarkan IMRAN AI dalam tetapan
 * Default Digital Assistant Android (Android 10-15, Xiaomi 11T MIUI/HyperOS, Pixel).
 *
 * Menyediakan akses selamat bagi togol Quick Settings "IMRAN AI Assistant"
 * untuk memulakan sesi pembantu digital rasmi melalui showSession().
 */
class ImranVoiceInteractionService : VoiceInteractionService() {

    companion object {
        private val mainHandler = Handler(Looper.getMainLooper())
        @Volatile
        private var instanceRef: WeakReference<ImranVoiceInteractionService>? = null

        fun isServiceReady(): Boolean = instanceRef?.get() != null

        fun requestShowAssistantSession(args: Bundle? = null): Boolean {
            val service = instanceRef?.get() ?: return false
            return try {
                if (Looper.myLooper() == Looper.getMainLooper()) {
                    service.showSession(args, VoiceInteractionSession.SHOW_WITH_ASSIST)
                } else {
                    mainHandler.post {
                        try {
                            instanceRef?.get()?.showSession(args, VoiceInteractionSession.SHOW_WITH_ASSIST)
                        } catch (_: Exception) {
                            // servis mungkin telah ditutup
                        }
                    }
                }
                true
            } catch (_: Exception) {
                false
            }
        }
    }

    override fun onReady() {
        super.onReady()
        instanceRef = WeakReference(this)
        AssistantLauncher.refreshQuickSettingsTiles(this)
    }

    override fun onShutdown() {
        if (instanceRef?.get() === this) {
            instanceRef = null
        }
        AssistantLauncher.refreshQuickSettingsTiles(this)
        super.onShutdown()
    }

    override fun onLaunchVoiceAssistFromKeyguard() {
        super.onLaunchVoiceAssistFromKeyguard()
        showSession(null, VoiceInteractionSession.SHOW_WITH_ASSIST)
    }
}
