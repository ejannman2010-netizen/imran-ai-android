package com.imranai.assistant

import android.service.voice.VoiceInteractionService

/**
 * Perkhidmatan utama yang mendaftarkan IMRAN AI dalam tetapan
 * Default Digital Assistant Android (Android 10+, MIUI, HyperOS, Pixel).
 */
class ImranVoiceInteractionService : VoiceInteractionService() {

    override fun onReady() {
        super.onReady()
        // Sedia menerima pengaktifan daripada butang kuasa, gesture atau arahan suara sistem.
    }
}
