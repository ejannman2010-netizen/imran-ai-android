
package com.imranai.assistant

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.provider.Settings
import android.service.voice.VoiceInteractionSession
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale

class ImranVoiceInteractionSession(
    private val serviceContext: Context
) : VoiceInteractionSession(serviceContext) {

    private val sessionScope =
        CoroutineScope(SupervisorJob() + Dispatchers.Main)

    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null

    private lateinit var replyView: TextView
    private lateinit var waveformBar: ProgressBar
    private lateinit var inputBox: EditText
    private lateinit var screenContextBanner: TextView

    private var latestAssistContext: String = ""
    private var screenContextEnabled = false

    private val history = mutableListOf<Pair<String, String>>()

    override fun onCreate() {
        super.onCreate()

        tts = TextToSpeech(serviceContext) { status ->
            if (status == TextToSpeech.SUCCESS) {
                tts?.language = Locale("ms", "MY")
            }
        }
    }

    override fun onCreateContentView(): View {
        val root = LinearLayout(serviceContext).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.BOTTOM
            setPadding(28, 28, 28, 36)
        }

        val card = LinearLayout(serviceContext).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(36, 32, 36, 32)

            background = GradientDrawable().apply {
                setColor(Color.parseColor("#0F141B"))
                cornerRadius = 48f
                setStroke(2, Color.parseColor("#10B981"))
            }
        }

        val header = TextView(serviceContext).apply {
            text = "IMRAN AI Assistant"
            textSize = 17f
            setTextColor(Color.WHITE)
        }

        screenContextBanner = TextView(serviceContext).apply {
            text = "Sedia menerima arahan suara atau soalan."
            textSize = 12f
            setTextColor(Color.parseColor("#94A3B8"))
            setPadding(0, 8, 0, 12)
        }

        waveformBar = ProgressBar(
            serviceContext,
            null,
            android.R.attr.progressBarStyleHorizontal
        ).apply {
            isIndeterminate = false
            max = 100
            progress = 15
        }

        replyView = TextView(serviceContext).apply {
            text = "Hai! Apa yang boleh saya bantu sekarang?"
            textSize = 14f
            setTextColor(Color.parseColor("#E2E8F0"))
            setPadding(0, 16, 0, 16)
        }

        inputBox = EditText(serviceContext).apply {
            hint = "Taip arahan atau soalan di sini..."
            setHintTextColor(Color.parseColor("#64748B"))
            setTextColor(Color.WHITE)
            visibility = View.GONE
        }

        val actionRow = LinearLayout(serviceContext).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 12, 0, 0)
        }

        val micBtn = createActionButton("Mikrofon") {
            startListening()
        }

        val kbBtn = createActionButton("Kekunci") {
            if (inputBox.visibility == View.GONE) {
                inputBox.visibility = View.VISIBLE
                inputBox.requestFocus()
            } else {
                val question = inputBox.text.toString().trim()

                if (question.isNotEmpty()) {
                    inputBox.setText("")
                    sendPromptToImranApi(question)
                } else {
                    inputBox.visibility = View.GONE
                }
            }
        }

        val camBtn = createActionButton("Kamera") {
            launchCameraPermissionSafe()
        }

        lateinit var contextBtn: Button

        contextBtn = createActionButton("Skrin: OFF") {
            screenContextEnabled = !screenContextEnabled

            contextBtn.text = if (screenContextEnabled) {
                "Skrin: ON"
            } else {
                "Skrin: OFF"
            }

            screenContextBanner.text = if (screenContextEnabled) {
                if (latestAssistContext.isNotBlank()) {
                    "Konteks skrin dibenarkan untuk soalan seterusnya."
                } else {
                    "Tiada konteks skrin tersedia buat masa ini."
                }
            } else {
                "Konteks skrin tidak akan dihantar kepada AI."
            }
        }

        val fullBtn = createActionButton("Buka Penuh") {
            val intent = Intent(
                serviceContext,
                MainActivity::class.java
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }

            startAssistantActivity(intent)
            hide()
        }

        actionRow.addView(micBtn)
        actionRow.addView(kbBtn)
        actionRow.addView(camBtn)
        actionRow.addView(contextBtn)
        actionRow.addView(fullBtn)

        card.addView(header)
        card.addView(screenContextBanner)
        card.addView(waveformBar)
        card.addView(replyView)
        card.addView(inputBox)
        card.addView(actionRow)

        root.addView(
            card,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        )

        return root
    }

    override fun onHandleAssist(state: AssistState) {
        super.onHandleAssist(state)

        val content = state.assistContent
        val webUri = content?.webUri?.toString()
        val structured = content?.structuredData

        latestAssistContext = listOfNotNull(
            webUri,
            structured
        )
            .filter { it.isNotBlank() }
            .joinToString(" | ")
            .take(800)

        if (::screenContextBanner.isInitialized) {
            screenContextBanner.text =
                if (screenContextEnabled &&
                    latestAssistContext.isNotBlank()
                ) {
                    "Konteks skrin tersedia untuk soalan seterusnya."
                } else {
                    "Konteks skrin tidak dihantar secara automatik."
                }
        }
    }

    private fun startListening() {
        if (!SpeechRecognizer.isRecognitionAvailable(serviceContext)) {
            replyView.text =
                "Pengecaman suara tidak tersedia pada peranti ini."
            return
        }

        val hasMic = ContextCompat.checkSelfPermission(
            serviceContext,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasMic) {
            replyView.text =
                "Sila berikan kebenaran mikrofon dalam Tetapan Aplikasi."

            val settingsIntent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS
            ).apply {
                data = Uri.fromParts(
                    "package",
                    serviceContext.packageName,
                    null
                )
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }

            startAssistantActivity(settingsIntent)
            return
        }

        waveformBar.isIndeterminate = true
        replyView.text = "Sedang mendengar suara anda..."

        speechRecognizer?.destroy()

        speechRecognizer =
            SpeechRecognizer.createSpeechRecognizer(serviceContext).apply {

                setRecognitionListener(object : RecognitionListener {

                    override fun onReadyForSpeech(params: Bundle?) {}

                    override fun onBeginningOfSpeech() {}

                    override fun onRmsChanged(rmsdB: Float) {
                        waveformBar.isIndeterminate = false
                        waveformBar.progress =
                            ((rmsdB + 2f) * 8f)
                                .toInt()
                                .coerceIn(10, 100)
                    }

                    override fun onBufferReceived(buffer: ByteArray?) {}

                    override fun onEndOfSpeech() {
                        waveformBar.isIndeterminate = true
                    }

                    override fun onError(error: Int) {
                        waveformBar.isIndeterminate = false
                        replyView.text =
                            "Tidak dapat mengecam suara. Cuba semula."
                    }

                    override fun onResults(results: Bundle?) {
                        waveformBar.isIndeterminate = false

                        val spoken = results
                            ?.getStringArrayList(
                                SpeechRecognizer.RESULTS_RECOGNITION
                            )
                            ?.firstOrNull()

                        if (!spoken.isNullOrBlank()) {
                            sendPromptToImranApi(spoken)
                        } else {
                            replyView.text =
                                "Tiada suara yang dapat dikenal pasti."
                        }
                    }

                    override fun onPartialResults(
                        partialResults: Bundle?
                    ) {}

                    override fun onEvent(
                        eventType: Int,
                        params: Bundle?
                    ) {}
                })
            }

        val recognitionIntent = Intent(
            RecognizerIntent.ACTION_RECOGNIZE_SPEECH
        ).apply {
            putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
            )
            putExtra(
                RecognizerIntent.EXTRA_LANGUAGE,
                "ms-MY"
            )
        }

        speechRecognizer?.startListening(recognitionIntent)
    }

    private fun launchCameraPermissionSafe() {
        val hasCam = ContextCompat.checkSelfPermission(
            serviceContext,
            Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasCam) {
            replyView.text =
                "Kebenaran kamera diperlukan. Membuka tetapan..."

            val settingsIntent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS
            ).apply {
                data = Uri.fromParts(
                    "package",
                    serviceContext.packageName,
                    null
                )
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }

            startAssistantActivity(settingsIntent)
            return
        }

        val cameraIntent = Intent(
            MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }

        startAssistantActivity(cameraIntent)
    }

    private fun sendPromptToImranApi(prompt: String) {
        DeviceController.tryHandleLocalCommand(
            serviceContext,
            prompt
        )?.let { localMessage ->
            replyView.text = localMessage

            tts?.speak(
                localMessage,
                TextToSpeech.QUEUE_FLUSH,
                null,
                "imran_local"
            )
            return
        }

        replyView.text = "Memikirkan jawapan..."

        sessionScope.launch {
            val answer = withContext(Dispatchers.IO) {
                callImranChatEndpoint(prompt)
            }

            history.add("user" to prompt)
            history.add("assistant" to answer)

            replyView.text = answer

            tts?.speak(
                answer.take(500),
                TextToSpeech.QUEUE_FLUSH,
                null,
                "imran_ai"
            )
        }
    }

    private fun callImranChatEndpoint(prompt: String): String {
        var connection: HttpURLConnection? = null

        return try {
            val endpoint = URL(
                "${BuildConfig.IMRAN_BACKEND_URL.trimEnd('/')}/api/chat/stream"
            )

            connection = endpoint.openConnection() as HttpURLConnection

            connection.apply {
                requestMethod = "POST"
                setRequestProperty(
                    "Content-Type",
                    "application/json"
                )
                setRequestProperty(
                    "Accept",
                    "text/event-stream"
                )
                doOutput = true
                connectTimeout = 12000
                readTimeout = 20000
            }

            val fullPrompt = if (
                screenContextEnabled &&
                latestAssistContext.isNotBlank()
            ) {
                "$prompt\n\n[Konteks skrin yang dipilih pengguna: $latestAssistContext]"
            } else {
                prompt
            }

            val historyJson = JSONArray().apply {
                history.takeLast(6).forEach { (role, content) ->
                    put(
                        JSONObject()
                            .put("role", role)
                            .put("content", content)
                    )
                }
            }

            val payload = JSONObject()
                .put("message", fullPrompt)
                .put("history", historyJson)
                .put("preferredLanguage", "ms")
                .put("interactiveMode", false)

            connection.outputStream.use {
                it.write(payload.toString().toByteArray(Charsets.UTF_8))
            }

            val responseCode = connection.responseCode

            if (responseCode !in 200..299) {
                throw IllegalStateException(
                    "Pelayan memberikan kod HTTP $responseCode"
                )
            }

            val textBuilder = StringBuilder()

            connection.inputStream.bufferedReader().useLines { lines ->
                lines.forEach { rawLine ->
                    val trimmed = rawLine.trim()

                    if (trimmed.startsWith("data:")) {
                        val jsonString =
                            trimmed.removePrefix("data:").trim()

                        if (jsonString.isNotEmpty()) {
                            val event = JSONObject(jsonString)

                            if (event.optString("type") == "delta") {
                                textBuilder.append(
                                    event.optString("text")
                                )
                            }
                        }
                    }
                }
            }

            textBuilder.toString().ifBlank {
                "Maaf, tiada jawapan diterima daripada pelayan IMRAN AI."
            }

        } catch (e: Exception) {
            "Gagal menyambung ke pelayan IMRAN AI: ${e.message}"
        } finally {
            connection?.disconnect()
        }
    }

    private fun createActionButton(
        title: String,
        onClick: () -> Unit
    ): Button {
        return Button(serviceContext).apply {
            text = title
            textSize = 11f
            setTextColor(Color.WHITE)

            setOnClickListener {
                onClick()
            }

            layoutParams = LinearLayout.LayoutParams(
                0,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                1f
            )
        }
    }

    override fun onDestroy() {
        speechRecognizer?.destroy()
        speechRecognizer = null

        tts?.shutdown()
        tts = null

        sessionScope.cancel()

        latestAssistContext = ""
        screenContextEnabled = false

        super.onDestroy()
    }
}
