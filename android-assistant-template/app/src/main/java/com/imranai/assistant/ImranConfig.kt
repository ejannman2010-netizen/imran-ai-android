package com.imranai.assistant

import android.content.Context

/**
 * Konfigurasi pusat backend, pilihan suara & mood emosi IMRAN AI dengan sokongan SharedPreferences
 * supaya dikongsi terus antara aplikasi penuh dan tetingkap terapung Pembantu Digital.
 */
object ImranConfig {
    const val BACKEND_URL = "https://ais-pre-nyd2h4r3vatwka55hnq6jp-1019937991973.asia-southeast1.run.app"
    const val DEFAULT_VOICE = "Kore"
    const val DEFAULT_TONE = "auto"

    val AVAILABLE_VOICES: List<Pair<String, String>> = listOf(
        "Kore" to "Jelas",
        "Puck" to "Ceria",
        "Charon" to "Dalam",
        "Fenrir" to "Tegas",
        "Zephyr" to "Lembut"
    )

    val AVAILABLE_TONES: List<Pair<String, String>> = listOf(
        "auto" to "Auto",
        "santai" to "Santai 😊",
        "gembira" to "Gembira 😄",
        "gelak" to "Gelak 😂",
        "serius" to "Serius 🎯",
        "sedih" to "Sedih 😢"
    )

    private val ALLOWED_VOICE_IDS: Set<String> = AVAILABLE_VOICES.map { it.first }.toSet()
    private val ALLOWED_TONE_IDS: Set<String> = AVAILABLE_TONES.map { it.first }.toSet()

    private const val PREFS_NAME = "imran_assistant_prefs"
    private const val KEY_BACKEND_URL = "backend_url"
    private const val KEY_VOICE_NAME = "voice_name"
    private const val KEY_CHAT_TONE = "chat_tone"

    fun getBackendUrl(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_BACKEND_URL, null)?.trim()?.trimEnd('/')
        return if (!saved.isNullOrBlank() && (saved.startsWith("https://") || saved.startsWith("http://"))) {
            saved
        } else {
            BACKEND_URL
        }
    }

    fun setBackendUrl(context: Context, rawUrl: String): Boolean {
        val cleaned = rawUrl.trim().trimEnd('/')
        if (!(cleaned.startsWith("https://") || cleaned.startsWith("http://"))) {
            return false
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_BACKEND_URL, cleaned)
            .apply()
        return true
    }

    fun resetBackendUrl(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_BACKEND_URL)
            .apply()
    }

    fun getVoiceName(context: Context): String {
        val saved = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_VOICE_NAME, DEFAULT_VOICE)
        return if (saved != null && saved in ALLOWED_VOICE_IDS) saved else DEFAULT_VOICE
    }

    fun setVoiceName(context: Context, voice: String): Boolean {
        if (voice !in ALLOWED_VOICE_IDS) return false
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_VOICE_NAME, voice)
            .apply()
        return true
    }

    fun getChatTone(context: Context): String {
        val saved = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_CHAT_TONE, DEFAULT_TONE)
        return if (saved != null && saved in ALLOWED_TONE_IDS) saved else DEFAULT_TONE
    }

    fun setChatTone(context: Context, tone: String): Boolean {
        if (tone !in ALLOWED_TONE_IDS) return false
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_CHAT_TONE, tone)
            .apply()
        return true
    }
}
