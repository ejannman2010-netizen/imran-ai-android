package com.imranai.assistant

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors

/**
 * Aktiviti pelancar lutsinar untuk TOGOL 2 (IMRAN AI Assistant).
 * - Menggunakan taskAffinity berasingan supaya TIDAK mengganggu atau membuka MainActivity.
 * - Jika IMRAN AI sudah ditetapkan sebagai Default Digital Assistant, ia terus mengaktifkan sesi
 *   rasmi Android VoiceInteractionService (overlay terapung penuh + mikrofon automatik).
 * - Jika belum ditetapkan sebagai Default Digital Assistant (atau ROM MIUI/HyperOS belum mengikat
 *   servis selepas reboot), ia menyediakan tetingkap Voice Assistant sebenar (SpeechRecognizer +
 *   /api/chat + TextToSpeech) beserta butang rasmi untuk menetapkan IMRAN AI sebagai pembantu lalai.
 */
class ImranAssistantTriggerActivity : Activity() {

    companion object {
        const val ACTION_TRIGGER_FROM_QS = "com.imranai.assistant.action.TRIGGER_FROM_QS"
        private const val REQ_RECORD_AUDIO = 4201
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private val ioExecutor = Executors.newSingleThreadExecutor()

    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var isTtsReady = false
    private var isListening = false
    private var isBusy = false
    private var uiShown = false

    private var statusView: TextView? = null
    private var transcriptView: TextView? = null
    private var replyView: TextView? = null
    private var micButton: Button? = null
    private var defaultBtn: Button? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val isDefault = AssistantLauncher.isImranDefaultAssistant(this)
        if (isDefault) {
            val args = Bundle().apply {
                putBoolean(AssistantLauncher.EXTRA_FROM_ASSISTANT_TILE, true)
                putString("source", "qs_tile")
            }
            if (ImranVoiceInteractionService.requestShowAssistantSession(args)) {
                finish()
                overridePendingTransition(0, 0)
                return
            }

            // Jika perkhidmatan masih mengikat pada permulaan sejuk (cold start MIUI/HyperOS),
            // tunggu seketika sebelum cuba sekali lagi.
            mainHandler.postDelayed({
                if (isFinishing || isDestroyed) return@postDelayed
                if (ImranVoiceInteractionService.requestShowAssistantSession(args)) {
                    finish()
                    overridePendingTransition(0, 0)
                } else {
                    showVoiceAssistantSheet(isDefault = true)
                }
            }, 300L)
            return
        }

        showVoiceAssistantSheet(isDefault = false)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (AssistantLauncher.isImranDefaultAssistant(this)) {
            val args = Bundle().apply {
                putBoolean(AssistantLauncher.EXTRA_FROM_ASSISTANT_TILE, true)
                putString("source", "qs_tile")
            }
            if (ImranVoiceInteractionService.requestShowAssistantSession(args)) {
                finish()
                overridePendingTransition(0, 0)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (!uiShown) return
        AssistantLauncher.refreshQuickSettingsTiles(this)
        val isNowDefault = AssistantLauncher.isImranDefaultAssistant(this)
        defaultBtn?.text = if (isNowDefault) "Tetapan Lalai" else "Tetapkan Lalai"
        if (isNowDefault && !isListening && !isBusy) {
            statusView?.text = "IMRAN AI ditetapkan sebagai Pembantu Digital Lalai."
        }
    }

    private fun dp(value: Int): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP,
        value.toFloat(),
        resources.displayMetrics
    ).toInt()

    private fun roundedBg(fillHex: String, strokeHex: String? = null, radiusDp: Int = 16): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp).toFloat()
            setColor(Color.parseColor(fillHex))
            if (strokeHex != null) {
                setStroke(dp(1), Color.parseColor(strokeHex))
            }
        }
    }

    private fun showVoiceAssistantSheet(isDefault: Boolean) {
        if (uiShown || isFinishing || isDestroyed) return
        uiShown = true
        initTts()

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#88000000"))
            setOnClickListener { finish() }
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedBg("#0F172A", "#1E3A34", 24)
            setPadding(dp(18), dp(18), dp(18), dp(16))
            isClickable = true
            isFocusable = true
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM
            ).apply {
                setMargins(dp(12), dp(12), dp(12), dp(20))
            }
        }

        // Baris kepala
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val badge = TextView(this).apply {
            text = "✦"
            textSize = 16f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#34D399"))
            background = roundedBg("#102A23", "#10B981", 12)
            layoutParams = LinearLayout.LayoutParams(dp(36), dp(36)).apply {
                marginEnd = dp(10)
            }
        }

        val titleWrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        val titleText = TextView(this).apply {
            text = getString(R.string.qs_tile_assistant_label)
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#F8FAFC"))
        }

        val status = TextView(this).apply {
            text = if (isDefault) {
                "Mod suara pantas sedia · Servis lalai sedang bersambung"
            } else {
                "Voice Assistant aktif · Belum ditetapkan sebagai lalai"
            }
            textSize = 11.5f
            setTextColor(Color.parseColor("#94A3B8"))
        }
        statusView = status

        titleWrap.addView(titleText)
        titleWrap.addView(status)

        val closeBtn = Button(this).apply {
            text = "✕"
            textSize = 14f
            isAllCaps = false
            setTextColor(Color.parseColor("#CBD5E1"))
            background = roundedBg("#1E293B", "#334155", 10)
            minimumWidth = dp(36)
            minWidth = dp(36)
            minimumHeight = dp(36)
            minHeight = dp(36)
            setPadding(0, 0, 0, 0)
            setOnClickListener { finish() }
        }

        header.addView(badge)
        header.addView(titleWrap)
        header.addView(closeBtn)

        // Paparan transkrip & jawapan
        val transcript = TextView(this).apply {
            text = "Tekan Bercakap dan sebut soalan atau arahan anda."
            textSize = 13.5f
            setTextColor(Color.parseColor("#E2E8F0"))
            background = roundedBg("#111C31", "#243248", 14)
            setPadding(dp(12), dp(10), dp(12), dp(10))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(12)
            }
        }
        transcriptView = transcript

        val replyScroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(8)
            }
            visibility = View.GONE
        }

        val reply = TextView(this).apply {
            textSize = 13.5f
            setTextColor(Color.parseColor("#D1FAE5"))
            background = roundedBg("#0C241E", "#134E3A", 14)
            setPadding(dp(12), dp(10), dp(12), dp(10))
            setLineSpacing(dp(2).toFloat(), 1.15f)
        }
        replyView = reply
        replyScroll.addView(reply)

        // Butang tindakan
        val actionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(14)
            }
        }

        val micBtn = Button(this).apply {
            text = "Bercakap"
            textSize = 13f
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#052E16"))
            background = roundedBg("#34D399", null, 14)
            minimumHeight = dp(44)
            minHeight = dp(44)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(8)
            }
            setOnClickListener {
                if (isListening) {
                    stopVoiceInput()
                } else {
                    ensureMicAndListen()
                }
            }
        }
        micButton = micBtn

        val setDefaultBtn = Button(this).apply {
            text = if (isDefault) "Tetapan Lalai" else "Tetapkan Lalai"
            textSize = 12.5f
            isAllCaps = false
            setTextColor(Color.parseColor("#E2E8F0"))
            background = roundedBg("#1E293B", "#334155", 14)
            minimumHeight = dp(44)
            minHeight = dp(44)
            setPadding(dp(14), 0, dp(14), 0)
            setOnClickListener {
                AssistantLauncher.launchDefaultAssistantSettings(this@ImranAssistantTriggerActivity)
            }
        }
        defaultBtn = setDefaultBtn

        actionRow.addView(micBtn)
        actionRow.addView(setDefaultBtn)

        card.addView(header)
        card.addView(transcript)
        card.addView(replyScroll)
        card.addView(actionRow)
        root.addView(card)
        setContentView(root)

        // Jika kebenaran mikrofon sudah diberikan, terus mulakan pendengaran suara
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            mainHandler.postDelayed({
                if (!isFinishing && !isDestroyed && !isListening && !isBusy) {
                    startVoiceInput()
                }
            }, 180L)
        }
    }

    private fun ensureMicAndListen() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            startVoiceInput()
        } else {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), REQ_RECORD_AUDIO)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_RECORD_AUDIO) {
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                startVoiceInput()
            } else {
                statusView?.text = "Kebenaran mikrofon diperlukan untuk mod suara."
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == AssistantLauncher.REQ_ROLE_ASSISTANT) {
            AssistantLauncher.refreshQuickSettingsTiles(this)
            val isNowDefault = AssistantLauncher.isImranDefaultAssistant(this)
            if (isNowDefault) {
                statusView?.text = "IMRAN AI kini Pembantu Digital Lalai."
                defaultBtn?.text = "Tetapan Lalai"
                val args = Bundle().apply {
                    putBoolean(AssistantLauncher.EXTRA_FROM_ASSISTANT_TILE, true)
                    putString("source", "qs_tile_role_granted")
                }
                mainHandler.postDelayed({
                    if (ImranVoiceInteractionService.requestShowAssistantSession(args)) {
                        finish()
                        overridePendingTransition(0, 0)
                    }
                }, 350L)
            }
        }
    }

    private fun initTts() {
        if (tts != null) return
        tts = TextToSpeech(this) { status ->
            if (status == TextToSpeech.SUCCESS) {
                val engine = tts ?: return@TextToSpeech
                val msLocale = Locale("ms", "MY")
                val res = engine.setLanguage(msLocale)
                if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                    engine.setLanguage(Locale("id", "ID"))
                }
                engine.setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANT)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                isTtsReady = true
            }
        }
    }

    private fun startVoiceInput() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            statusView?.text = "Perkhidmatan pengecaman suara tidak tersedia pada peranti ini."
            return
        }

        stopTts()
        destroyRecognizer()

        val recognizer = SpeechRecognizer.createSpeechRecognizer(this)
        speechRecognizer = recognizer
        isListening = true
        micButton?.text = "Mendengar..."
        micButton?.background = roundedBg("#10B981", "#6EE7B7", 14)
        statusView?.text = "Sedang mendengar suara anda..."

        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                statusView?.text = "Silakan bercakap sekarang..."
            }

            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}

            override fun onEndOfSpeech() {
                isListening = false
                micButton?.text = "Memproses..."
                statusView?.text = "Memproses ucapan anda..."
            }

            override fun onError(error: Int) {
                isListening = false
                micButton?.text = "Bercakap"
                micButton?.background = roundedBg("#34D399", null, 14)
                statusView?.text = when (error) {
                    SpeechRecognizer.ERROR_NO_MATCH -> "Tiada ucapan dikesan. Tekan Bercakap untuk cuba lagi."
                    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "Masa mendengar tamat. Tekan Bercakap untuk mula."
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT ->
                        "Sambungan rangkaian terganggu."
                    else -> "Ralat suara ($error). Tekan Bercakap untuk cuba lagi."
                }
            }

            override fun onResults(results: Bundle?) {
                isListening = false
                micButton?.text = "Bercakap"
                micButton?.background = roundedBg("#34D399", null, 14)
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val spoken = matches?.firstOrNull()?.trim().orEmpty()
                if (spoken.isBlank()) {
                    statusView?.text = "Tiada teks ucapan diterima."
                    return
                }
                transcriptView?.text = spoken
                sendToImranAi(spoken)
            }

            override fun onPartialResults(partialResults: Bundle?) {
                val partial = partialResults
                    ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()
                    ?.trim()
                if (!partial.isNullOrBlank()) {
                    transcriptView?.text = partial
                }
            }

            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ms-MY")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ms-MY")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }
        try {
            recognizer.startListening(intent)
        } catch (e: Exception) {
            isListening = false
            micButton?.text = "Bercakap"
            statusView?.text = "Tidak dapat memulakan mikrofon: ${e.message ?: "ralat"}"
        }
    }

    private fun stopVoiceInput() {
        isListening = false
        try {
            speechRecognizer?.stopListening()
        } catch (_: Exception) {
            // abaikan
        }
        micButton?.text = "Bercakap"
        micButton?.background = roundedBg("#34D399", null, 14)
    }

    private fun sendToImranAi(prompt: String) {
        if (isBusy) return
        isBusy = true
        statusView?.text = "IMRAN AI sedang berfikir..."

        ioExecutor.execute {
            val replyText = try {
                val endpoint = "${ImranConfig.getBackendUrl(this)}/api/chat/stream"
                val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 25000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                    setRequestProperty("Accept", "text/event-stream, application/json")
                }

                val body = JSONObject().apply {
                    put("message", prompt)
                    put("history", JSONArray())
                    put("mode", "chat")
                    put("webSearch", "auto")
                    put("preferredLanguage", "ms")
                    put("interactiveMode", false)
                    put("tone", ImranConfig.getChatTone(this@ImranAssistantTriggerActivity))
                    put("connector", "auto")
                }

                conn.outputStream.use { os ->
                    os.write(body.toString().toByteArray(Charsets.UTF_8))
                }

                val stream = if (conn.responseCode in 200..299) conn.inputStream else conn.errorStream
                val raw = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
                conn.disconnect()
                extractAssistantReply(raw)
            } catch (e: Exception) {
                "Maaf, tidak dapat menghubungi pelayan IMRAN AI buat masa ini (${e.message ?: "luar talian"})."
            }

            mainHandler.post {
                isBusy = false
                if (isFinishing || isDestroyed) return@post
                val clean = replyText.ifBlank { "Maaf, tiada jawapan diterima. Sila cuba lagi." }
                val rv = replyView ?: return@post
                rv.text = clean
                (rv.parent as? View)?.visibility = View.VISIBLE
                statusView?.text = "Jawapan siap · Tekan Bercakap untuk teruskan"
                speakText(clean)
            }
        }
    }

    private fun extractAssistantReply(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return ""
        if (trimmed.startsWith("{")) {
            return try {
                val obj = JSONObject(trimmed)
                obj.optString("reply")
                    .ifBlank { obj.optString("text") }
                    .ifBlank { obj.optString("content") }
                    .ifBlank { obj.optString("error") }
            } catch (_: Exception) {
                trimmed
            }
        }
        // Sokong respons SSE jika pelayan menghantar strim data: {...}
        val sb = StringBuilder()
        trimmed.lineSequence().forEach { line ->
            if (!line.startsWith("data:")) return@forEach
            val payload = line.removePrefix("data:").trim()
            if (payload.isEmpty() || payload == "[DONE]") return@forEach
            try {
                val ev = JSONObject(payload)
                val type = ev.optString("type")
                if (type == "delta" || type == "text") {
                    sb.append(ev.optString("text").ifBlank { ev.optString("delta") })
                } else if (type == "done" && sb.isEmpty()) {
                    sb.append(ev.optString("text").ifBlank { ev.optString("reply") })
                } else if (type == "error" && sb.isEmpty()) {
                    sb.append(ev.optString("error").ifBlank { ev.optString("text") })
                }
            } catch (_: Exception) {
                // abaikan baris bukan JSON
            }
        }
        return sb.toString().trim()
    }

    private fun speakText(text: String) {
        if (!isTtsReady) return
        val spoken = text.replace(Regex("[*_#`\\[\\]]"), " ").take(450)
        try {
            tts?.speak(spoken, TextToSpeech.QUEUE_FLUSH, null, "imran_qs_reply")
        } catch (_: Exception) {
            // abaikan
        }
    }

    private fun stopTts() {
        try {
            tts?.stop()
        } catch (_: Exception) {
            // abaikan
        }
    }

    private fun destroyRecognizer() {
        try {
            speechRecognizer?.destroy()
        } catch (_: Exception) {
            // abaikan
        }
        speechRecognizer = null
    }

    override fun onDestroy() {
        mainHandler.removeCallbacksAndMessages(null)
        destroyRecognizer()
        stopTts()
        try {
            tts?.shutdown()
        } catch (_: Exception) {
            // abaikan
        }
        tts = null
        ioExecutor.shutdownNow()
        super.onDestroy()
    }
}
