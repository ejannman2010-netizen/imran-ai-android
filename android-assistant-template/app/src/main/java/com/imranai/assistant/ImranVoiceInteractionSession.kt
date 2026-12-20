package com.imranai.assistant

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.provider.Settings
import android.service.voice.VoiceInteractionSession
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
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
 * Sesi Pembantu Digital Rasmi IMRAN AI (Android 10-15, Xiaomi MIUI/HyperOS & Google Pixel).
 * Dibina sepenuhnya menggunakan API rasmi Android Framework (tanpa kebergantungan pihak ketiga).
 *
 * Menyokong:
 * - Mod tetingkap terapung penuh & mod kompak bawah ("Live") dengan butang Mic & Hantar menyala
 * - Pengecaman suara berterusan (auto-mic ON apabila dibuka) & balasan suara TTS Bahasa Melayu
 * - Arahan peranti tempatan (lampu suluh, tetapan, buka aplikasi)
 * - Konteks skrin pilihan pengguna (on-demand AssistState)
 */
class ImranVoiceInteractionSession(
    private val serviceContext: Context
) : VoiceInteractionSession(serviceContext) {

    private val mainHandler = Handler(Looper.getMainLooper())
    private val ioExecutor = Executors.newSingleThreadExecutor()

    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var isTtsReady = false

    private var isCompactLiveMode = false
    private var isListening = false
    private var isGenerating = false
    private var autoRestartMic = true
    private var screenContextEnabled = false
    private var latestAssistContext: String = ""

    private var fullWindowCard: LinearLayout? = null
    private var compactLiveDock: LinearLayout? = null
    private var rootOverlay: FrameLayout? = null
    private var statusView: TextView? = null
    private var replyView: TextView? = null
    private var compactStatusView: TextView? = null
    private var inputBox: EditText? = null
    private var micButton: Button? = null
    private var compactMicButton: Button? = null
    private var sendButton: Button? = null
    private var compactSendButton: Button? = null
    private var autoButton: Button? = null
    private var screenContextButton: Button? = null
    private var waveView: VoiceWaveView? = null

    private val history = mutableListOf<Pair<String, String>>()

    private fun dp(value: Int): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP,
        value.toFloat(),
        serviceContext.resources.displayMetrics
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

    override fun onCreate() {
        super.onCreate()
        tts = TextToSpeech(serviceContext) { status ->
            if (status == TextToSpeech.SUCCESS) {
                val engine = tts ?: return@TextToSpeech
                val res = engine.setLanguage(Locale("ms", "MY"))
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

    override fun onCreateContentView(): View {
        val root = FrameLayout(serviceContext).apply {
            setBackgroundColor(Color.parseColor("#44000000"))
        }
        rootOverlay = root

        val fullCard = buildFullWindowCard()
        fullWindowCard = fullCard
        root.addView(fullCard)

        val dock = buildCompactLiveDock()
        compactLiveDock = dock
        root.addView(dock)

        return root
    }

    private fun buildFullWindowCard(): LinearLayout {
        val card = LinearLayout(serviceContext).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedBg("#0F141B", "#10B981", 22)
            setPadding(dp(16), dp(14), dp(16), dp(14))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM
            ).apply {
                setMargins(dp(10), dp(10), dp(10), dp(16))
            }
        }

        // Kepala tetingkap
        val header = LinearLayout(serviceContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val title = TextView(serviceContext).apply {
            text = "IMRAN AI Assistant"
            textSize = 15.5f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        val liveCollapseBtn = smallPillButton("● Live", "#10B981", "#052E16") {
            enterCompactLiveMode()
        }

        val autoBtn = smallPillButton("Auto ON", "#164E3E", "#6EE7B7") {
            autoRestartMic = !autoRestartMic
            autoButton?.text = if (autoRestartMic) "Auto ON" else "Auto OFF"
            autoButton?.background = roundedBg(if (autoRestartMic) "#164E3E" else "#1E293B", "#334155", 10)
            autoButton?.setTextColor(Color.parseColor(if (autoRestartMic) "#6EE7B7" else "#94A3B8"))
        }
        autoButton = autoBtn

        val closeBtn = smallPillButton("✕", "#1E293B", "#CBD5E1") {
            hide()
        }

        header.addView(title)
        header.addView(liveCollapseBtn)
        header.addView(autoBtn)
        header.addView(closeBtn)

        val status = TextView(serviceContext).apply {
            text = "Sedia menerima arahan suara atau soalan."
            textSize = 11.5f
            setTextColor(Color.parseColor("#94A3B8"))
            setPadding(0, dp(4), 0, dp(6))
        }
        statusView = status

        val wave = VoiceWaveView(serviceContext).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(36)
            )
        }
        waveView = wave

        val replyScroll = ScrollView(serviceContext).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(110)
            ).apply {
                topMargin = dp(8)
            }
        }

        val reply = TextView(serviceContext).apply {
            text = "Hai! Apa yang boleh saya bantu sekarang?"
            textSize = 13.5f
            setTextColor(Color.parseColor("#E2E8F0"))
            background = roundedBg("#141C27", "#233042", 14)
            setPadding(dp(12), dp(10), dp(12), dp(10))
            setLineSpacing(dp(2).toFloat(), 1.15f)
        }
        replyView = reply
        replyScroll.addView(reply)

        val inputRow = LinearLayout(serviceContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(10)
            }
        }

        val input = EditText(serviceContext).apply {
            hint = "Taip arahan atau soalan..."
            textSize = 13.5f
            setHintTextColor(Color.parseColor("#64748B"))
            setTextColor(Color.WHITE)
            background = roundedBg("#141C27", "#2B3A4E", 12)
            setPadding(dp(12), dp(9), dp(12), dp(9))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(8)
            }
        }
        inputBox = input

        val sendBtn = Button(serviceContext).apply {
            text = "Hantar"
            textSize = 12f
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#052E16"))
            background = roundedBg("#34D399", "#6EE7B7", 12)
            minimumHeight = dp(40)
            minHeight = dp(40)
            setPadding(dp(14), 0, dp(14), 0)
            setOnClickListener { sendCurrentInputOrPending() }
        }
        sendButton = sendBtn

        inputRow.addView(input)
        inputRow.addView(sendBtn)

        val actionRow = LinearLayout(serviceContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(10)
            }
        }

        val micBtn = createActionButton("Mic ON", "#10B981", "#052E16") {
            if (isListening) stopListening() else startListening()
        }
        micButton = micBtn

        val camBtn = createActionButton("Kamera", "#1E293B", "#E2E8F0") {
            launchCameraSafe()
        }

        val ctxBtn = createActionButton("Skrin: OFF", "#1E293B", "#CBD5E1") {
            screenContextEnabled = !screenContextEnabled
            screenContextButton?.text = if (screenContextEnabled) "Skrin: ON" else "Skrin: OFF"
            statusView?.text = if (screenContextEnabled) {
                if (latestAssistContext.isNotBlank()) "Konteks skrin dibenarkan untuk soalan seterusnya."
                else "Tiada konteks skrin tersedia."
            } else {
                "Konteks skrin tidak dihantar kepada AI."
            }
        }
        screenContextButton = ctxBtn

        val openBtn = createActionButton("Buka App", "#1E293B", "#E2E8F0") {
            val intent = AssistantLauncher.buildMainAppIntent(serviceContext)
            startAssistantActivity(intent)
            hide()
        }

        actionRow.addView(micBtn)
        actionRow.addView(camBtn)
        actionRow.addView(ctxBtn)
        actionRow.addView(openBtn)

        card.addView(header)
        card.addView(status)
        card.addView(wave)
        card.addView(replyScroll)
        card.addView(inputRow)
        card.addView(actionRow)
        return card
    }

    private fun buildCompactLiveDock(): LinearLayout {
        val dock = LinearLayout(serviceContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = roundedBg("#EE0B1220", "#10B981", 26)
            setPadding(dp(12), dp(8), dp(12), dp(8))
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM
            ).apply {
                setMargins(dp(10), dp(8), dp(10), dp(14))
            }
        }

        val logoBadge = TextView(serviceContext).apply {
            text = "✦"
            textSize = 15f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#34D399"))
            background = roundedBg("#102A23", "#34D399", 18)
            layoutParams = LinearLayout.LayoutParams(dp(34), dp(34)).apply {
                marginEnd = dp(8)
            }
            setOnClickListener { exitCompactLiveMode() }
        }

        val labelWrap = LinearLayout(serviceContext).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener { exitCompactLiveMode() }
        }

        val liveTitle = TextView(serviceContext).apply {
            text = "IMRAN AI Live"
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#6EE7B7"))
        }

        val liveSub = TextView(serviceContext).apply {
            text = "Mic sedia · Tekan untuk buka"
            textSize = 10.5f
            maxLines = 1
            setTextColor(Color.parseColor("#CBD5E1"))
        }
        compactStatusView = liveSub

        labelWrap.addView(liveTitle)
        labelWrap.addView(liveSub)

        val cMicBtn = smallPillButton("Mic ON", "#10B981", "#052E16") {
            if (isListening) stopListening() else startListening()
        }
        compactMicButton = cMicBtn

        val cSendBtn = smallPillButton("Hantar", "#34D399", "#052E16") {
            sendCurrentInputOrPending()
        }
        compactSendButton = cSendBtn

        val cCloseBtn = smallPillButton("✕", "#1E293B", "#CBD5E1") {
            hide()
        }

        dock.addView(logoBadge)
        dock.addView(labelWrap)
        dock.addView(cMicBtn)
        dock.addView(cSendBtn)
        dock.addView(cCloseBtn)
        return dock
    }

    private fun enterCompactLiveMode() {
        isCompactLiveMode = true
        fullWindowCard?.visibility = View.GONE
        compactLiveDock?.visibility = View.VISIBLE
        rootOverlay?.setBackgroundColor(Color.TRANSPARENT)
        refreshMicButtons()
        if (!isListening && !isGenerating) {
            startListening()
        }
    }

    private fun exitCompactLiveMode() {
        isCompactLiveMode = false
        compactLiveDock?.visibility = View.GONE
        fullWindowCard?.visibility = View.VISIBLE
        rootOverlay?.setBackgroundColor(Color.parseColor("#44000000"))
        refreshMicButtons()
    }

    override fun onShow(args: Bundle?, showFlags: Int) {
        super.onShow(args, showFlags)
        isCompactLiveMode = false
        fullWindowCard?.visibility = View.VISIBLE
        compactLiveDock?.visibility = View.GONE
        rootOverlay?.setBackgroundColor(Color.parseColor("#44000000"))
        refreshMicButtons()
        mainHandler.postDelayed({
            if (!isListening && !isGenerating) startListening()
        }, 180L)
    }

    override fun onHide() {
        stopListening()
        stopTts()
        isCompactLiveMode = false
        fullWindowCard?.visibility = View.VISIBLE
        compactLiveDock?.visibility = View.GONE
        super.onHide()
    }

    override fun onHandleAssist(state: AssistState) {
        super.onHandleAssist(state)
        val content = state.assistContent
        val webUri = content?.webUri?.toString()
        val structured = content?.structuredData
        latestAssistContext = listOfNotNull(webUri, structured)
            .filter { it.isNotBlank() }
            .joinToString(" | ")
            .take(800)
    }

    private fun sendCurrentInputOrPending() {
        val text = inputBox?.text?.toString()?.trim().orEmpty()
        if (text.isNotEmpty()) {
            inputBox?.setText("")
            sendPromptToImranApi(text)
        } else if (!isListening) {
            startListening()
        }
    }

    private fun refreshMicButtons() {
        val label = if (isListening) "Mic ON ●" else "Buka Mic"
        val bg = if (isListening) "#10B981" else "#1E293B"
        val fg = if (isListening) "#052E16" else "#E2E8F0"
        micButton?.text = label
        micButton?.background = roundedBg(bg, if (isListening) "#6EE7B7" else "#334155", 10)
        micButton?.setTextColor(Color.parseColor(fg))

        compactMicButton?.text = if (isListening) "Mic ●" else "Mic"
        compactMicButton?.background = roundedBg(bg, if (isListening) "#6EE7B7" else "#334155", 10)
        compactMicButton?.setTextColor(Color.parseColor(fg))

        val sendBg = if (isGenerating) "#475569" else "#34D399"
        sendButton?.isEnabled = !isGenerating
        sendButton?.background = roundedBg(sendBg, "#6EE7B7", 12)
        compactSendButton?.isEnabled = !isGenerating
        compactSendButton?.background = roundedBg(sendBg, "#6EE7B7", 10)
    }

    private fun updateStatus(msg: String) {
        statusView?.text = msg
        compactStatusView?.text = msg
    }

    private fun startListening() {
        if (!SpeechRecognizer.isRecognitionAvailable(serviceContext)) {
            updateStatus("Pengecaman suara tidak tersedia.")
            return
        }
        val hasMic = serviceContext.checkSelfPermission(Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
        if (!hasMic) {
            updateStatus("Berikan kebenaran mikrofon dalam Tetapan Aplikasi.")
            val settingsIntent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", serviceContext.packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startAssistantActivity(settingsIntent)
            return
        }

        stopTts()
        destroyRecognizer()

        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(serviceContext).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {
                    isListening = true
                    waveView?.setState(EdgeGlowView.GlowState.LISTENING)
                    refreshMicButtons()
                    updateStatus("Sedang mendengar suara anda...")
                }

                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {
                    waveView?.setAudioLevel(((rmsdB + 2f) / 12f).coerceIn(0f, 1f))
                }

                override fun onBufferReceived(buffer: ByteArray?) {}

                override fun onEndOfSpeech() {
                    isListening = false
                    waveView?.setState(EdgeGlowView.GlowState.THINKING)
                    refreshMicButtons()
                    updateStatus("Memproses ucapan...")
                }

                override fun onError(error: Int) {
                    isListening = false
                    waveView?.setState(EdgeGlowView.GlowState.IDLE)
                    refreshMicButtons()
                    updateStatus("Tiada suara dikesan. Tekan Mic untuk cuba lagi.")
                }

                override fun onResults(results: Bundle?) {
                    isListening = false
                    refreshMicButtons()
                    val spoken = results
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()
                        ?.trim()
                    if (!spoken.isNullOrBlank()) {
                        inputBox?.setText(spoken)
                        sendPromptToImranApi(spoken)
                    } else {
                        updateStatus("Tiada suara dikenal pasti.")
                    }
                }

                override fun onPartialResults(partialResults: Bundle?) {
                    val partial = partialResults
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()
                        ?.trim()
                    if (!partial.isNullOrBlank()) {
                        updateStatus(partial)
                    }
                }

                override fun onEvent(eventType: Int, params: Bundle?) {}
            })
        }

        val recognitionIntent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ms-MY")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        }
        try {
            speechRecognizer?.startListening(recognitionIntent)
            isListening = true
            refreshMicButtons()
        } catch (e: Exception) {
            isListening = false
            refreshMicButtons()
            updateStatus("Gagal memulakan mikrofon: ${e.message ?: "ralat"}")
        }
    }

    private fun stopListening() {
        isListening = false
        try {
            speechRecognizer?.stopListening()
        } catch (_: Exception) {
            // abaikan
        }
        refreshMicButtons()
    }

    private fun destroyRecognizer() {
        try {
            speechRecognizer?.destroy()
        } catch (_: Exception) {
            // abaikan
        }
        speechRecognizer = null
    }

    private fun launchCameraSafe() {
        val hasCam = serviceContext.checkSelfPermission(Manifest.permission.CAMERA) ==
            PackageManager.PERMISSION_GRANTED
        if (!hasCam) {
            updateStatus("Kebenaran kamera diperlukan.")
            val settingsIntent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", serviceContext.packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startAssistantActivity(settingsIntent)
            return
        }
        val cameraIntent = Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startAssistantActivity(cameraIntent)
    }

    private fun sendPromptToImranApi(prompt: String) {
        if (isGenerating) return
        val localOutcome = DeviceController.tryHandleLocalCommand(
            serviceContext,
            prompt
        ) { intent ->
            startAssistantActivity(intent)
        }
        if (localOutcome != null) {
            replyView?.text = localOutcome.message
            updateStatus(localOutcome.message)
            speakText(localOutcome.message)
            if (localOutcome.shouldHideOverlay) hide()
            return
        }

        isGenerating = true
        waveView?.setState(EdgeGlowView.GlowState.THINKING)
        refreshMicButtons()
        replyView?.text = "Memikirkan jawapan..."
        updateStatus("IMRAN AI sedang berfikir...")

        ioExecutor.execute {
            val answer = callImranChatEndpoint(prompt)
            mainHandler.post {
                isGenerating = false
                waveView?.setState(EdgeGlowView.GlowState.SPEAKING)
                history.add("user" to prompt)
                history.add("assistant" to answer)
                replyView?.text = answer
                updateStatus(if (isCompactLiveMode) "Jawapan siap · Mic sedia" else "Jawapan siap.")
                refreshMicButtons()
                speakText(answer)
                if (autoRestartMic && isCompactLiveMode) {
                    mainHandler.postDelayed({
                        if (!isListening && !isGenerating) startListening()
                    }, 900L)
                }
            }
        }
    }

    private fun callImranChatEndpoint(prompt: String): String {
        var connection: HttpURLConnection? = null
        return try {
            val endpoint = URL("${ImranConfig.getBackendUrl(serviceContext)}/api/chat/stream")
            connection = (endpoint.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                setRequestProperty("Accept", "text/event-stream, application/json")
                doOutput = true
                connectTimeout = 12000
                readTimeout = 25000
            }

            val fullPrompt = if (screenContextEnabled && latestAssistContext.isNotBlank()) {
                "$prompt\n\n[Konteks skrin yang dipilih pengguna: $latestAssistContext]"
            } else {
                prompt
            }

            val historyJson = JSONArray().apply {
                history.takeLast(6).forEach { (role, content) ->
                    put(JSONObject().put("role", role).put("content", content))
                }
            }

            val payload = JSONObject()
                .put("message", fullPrompt)
                .put("history", historyJson)
                .put("mode", "chat")
                .put("webSearch", "auto")
                .put("preferredLanguage", "ms")
                .put("tone", ImranConfig.getChatTone(serviceContext))
                .put("interactiveMode", false)
                .put("connector", "auto")

            connection.outputStream.use {
                it.write(payload.toString().toByteArray(Charsets.UTF_8))
            }

            val responseCode = connection.responseCode
            if (responseCode !in 200..299) {
                throw IllegalStateException("Pelayan memberikan kod HTTP $responseCode")
            }

            val textBuilder = StringBuilder()
            connection.inputStream.bufferedReader(Charsets.UTF_8).useLines { lines ->
                lines.forEach { rawLine ->
                    val trimmed = rawLine.trim()
                    if (trimmed.startsWith("data:")) {
                        val jsonString = trimmed.removePrefix("data:").trim()
                        if (jsonString.isNotEmpty() && jsonString != "[DONE]") {
                            try {
                                val event = JSONObject(jsonString)
                                when (event.optString("type")) {
                                    "delta", "text" -> textBuilder.append(event.optString("text").ifBlank { event.optString("delta") })
                                    "done" -> if (textBuilder.isEmpty()) {
                                        textBuilder.append(event.optString("text").ifBlank { event.optString("reply") })
                                    }
                                    "error" -> if (textBuilder.isEmpty()) {
                                        textBuilder.append(event.optString("error").ifBlank { event.optString("text") })
                                    }
                                }
                            } catch (_: Exception) {
                                // abaikan baris bukan JSON
                            }
                        }
                    }
                }
            }

            textBuilder.toString().trim().ifBlank {
                "Maaf, tiada jawapan diterima daripada pelayan IMRAN AI."
            }
        } catch (e: Exception) {
            "Gagal menyambung ke pelayan IMRAN AI: ${e.message ?: "luar talian"}"
        } finally {
            connection?.disconnect()
        }
    }

    private fun speakText(text: String) {
        if (!isTtsReady) return
        val spoken = text.replace(Regex("[*_#`\\[\\]]"), " ").take(450)
        try {
            tts?.speak(spoken, TextToSpeech.QUEUE_FLUSH, null, "imran_ai")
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

    private fun smallPillButton(
        label: String,
        bgHex: String,
        textHex: String,
        onClick: () -> Unit
    ): Button {
        return Button(serviceContext).apply {
            text = label
            textSize = 11f
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor(textHex))
            background = roundedBg(bgHex, null, 10)
            minimumHeight = dp(32)
            minHeight = dp(32)
            minimumWidth = dp(32)
            minWidth = dp(32)
            setPadding(dp(9), 0, dp(9), 0)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                marginStart = dp(5)
            }
            setOnClickListener { onClick() }
        }
    }

    private fun createActionButton(
        title: String,
        bgHex: String,
        textHex: String,
        onClick: () -> Unit
    ): Button {
        return Button(serviceContext).apply {
            text = title
            textSize = 11f
            isAllCaps = false
            setTextColor(Color.parseColor(textHex))
            background = roundedBg(bgHex, "#334155", 10)
            minimumHeight = dp(36)
            minHeight = dp(36)
            setPadding(dp(4), 0, dp(4), 0)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(4)
            }
            setOnClickListener { onClick() }
        }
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
        latestAssistContext = ""
        screenContextEnabled = false
        super.onDestroy()
    }
}
