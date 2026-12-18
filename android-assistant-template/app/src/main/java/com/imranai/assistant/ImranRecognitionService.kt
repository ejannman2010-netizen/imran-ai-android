
package com.imranai.assistant

import android.content.Intent
import android.speech.RecognitionService

class ImranRecognitionService : RecognitionService() {

    override fun onStartListening(
        recognizerIntent: Intent,
        listener: Callback
    ) {
        listener.error(android.speech.SpeechRecognizer.ERROR_CLIENT)
    }

    override fun onStopListening(listener: Callback) {
        // Tiada proses pengecaman aktif.
    }

    override fun onCancel(listener: Callback) {
        // Tiada proses untuk dibatalkan.
    }
}
