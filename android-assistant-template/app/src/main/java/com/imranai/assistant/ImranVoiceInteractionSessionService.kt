package com.imranai.assistant

import android.os.Bundle
import android.service.voice.VoiceInteractionSession
import android.service.voice.VoiceInteractionSessionService

/**
 * Menghasilkan sesi interaktif setiap kali pengguna mengaktifkan
 * IMRAN AI sebagai pembantu digital lalai.
 */
class ImranVoiceInteractionSessionService : VoiceInteractionSessionService() {

    override fun onNewSession(args: Bundle?): VoiceInteractionSession {
        return ImranVoiceInteractionSession(this)
    }
}
