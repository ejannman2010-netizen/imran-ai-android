package com.imranai.assistant

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.role.RoleManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher

/**
 * Aktiviti utama yang memuatkan aplikasi IMRAN AI penuh, menguruskan RoleManager
 * (Default Digital Assistant untuk Android 10-15 / Xiaomi MIUI / HyperOS / Pixel),
 * togol Quick Settings, push notifikasi natif, serta kebenaran mikrofon & kamera.
 */
class MainActivity : Activity() {

    companion object {
        const val EXTRA_OPEN_ASSISTANT = "open_assistant"
        private const val REQ_PERMISSIONS = 1001
        private const val REQ_ROLE_ASSISTANT = 1002
        private const val REQ_FILE_CHOOSER = 1003
        private const val PUSH_CHANNEL_ID = "imran_ai_push_channel"
    }

    private lateinit var webView: WebView
    private var assistantBanner: LinearLayout? = null
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingTargetUrl: String = ImranConfig.BACKEND_URL
    private var backCallback: OnBackInvokedCallback? = null

    inner class ImranWebBridge {
        @JavascriptInterface
        fun setFlashlight(enable: Boolean): String =
            DeviceController.setFlashlight(this@MainActivity, enable)

        @JavascriptInterface
        fun openSetting(androidAction: String, label: String): String =
            DeviceController.openSystemSetting(this@MainActivity, androidAction, label).message

        @JavascriptInterface
        fun launchApp(packageName: String, label: String): String =
            DeviceController.launchAppByPackage(this@MainActivity, packageName, label).message

        @JavascriptInterface
        fun requestDefaultAssistant(): Boolean {
            runOnUiThread { promptDefaultAssistantRole() }
            return true
        }

        @JavascriptInterface
        fun openDefaultAssistantSettings() {
            runOnUiThread { this@MainActivity.openDefaultAssistantSettings() }
        }

        @JavascriptInterface
        fun isDefaultAssistant(): Boolean =
            AssistantLauncher.isImranDefaultAssistant(this@MainActivity)

        @JavascriptInterface
        fun getBackendUrl(): String = ImranConfig.getBackendUrl(this@MainActivity)

        @JavascriptInterface
        fun setBackendUrl(url: String): Boolean {
            val saved = ImranConfig.setBackendUrl(this@MainActivity, url)
            if (saved) {
                runOnUiThread {
                    val target = ImranConfig.getBackendUrl(this@MainActivity)
                    pendingTargetUrl = target
                    webView.loadUrl(target)
                }
            }
            return saved
        }

        @JavascriptInterface
        fun getVoiceName(): String = ImranConfig.getVoiceName(this@MainActivity)

        @JavascriptInterface
        fun setVoiceName(voice: String): Boolean = ImranConfig.setVoiceName(this@MainActivity, voice)

        @JavascriptInterface
        fun getChatTone(): String = ImranConfig.getChatTone(this@MainActivity)

        @JavascriptInterface
        fun setChatTone(tone: String): Boolean = ImranConfig.setChatTone(this@MainActivity, tone)

        @JavascriptInterface
        fun showPushNotification(title: String, body: String): Boolean {
            return try {
                val nm = getSystemService(NotificationManager::class.java) ?: return false
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    val channel = NotificationChannel(
                        PUSH_CHANNEL_ID,
                        "Notifikasi IMRAN AI",
                        NotificationManager.IMPORTANCE_HIGH
                    ).apply {
                        description = "Push notifikasi teks, peringatan, dan pengesahan Memori Disimpan."
                    }
                    nm.createNotificationChannel(channel)
                }
                val openIntent = Intent(this@MainActivity, MainActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                }
                val pendingIntent = PendingIntent.getActivity(
                    this@MainActivity,
                    (System.currentTimeMillis() and 0x7FFF).toInt(),
                    openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                val safeTitle = title.ifBlank { "IMRAN AI" }.take(80)
                val safeBody = body.take(400)
                val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    Notification.Builder(this@MainActivity, PUSH_CHANNEL_ID)
                } else {
                    @Suppress("DEPRECATION")
                    Notification.Builder(this@MainActivity)
                }
                val notification = builder
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle(safeTitle)
                    .setContentText(safeBody)
                    .setStyle(Notification.BigTextStyle().bigText(safeBody))
                    .setAutoCancel(true)
                    .setContentIntent(pendingIntent)
                    .build()
                val notifId = ((System.currentTimeMillis() / 100) and 0x7FFFFFFF).toInt()
                nm.notify(notifId, notification)
                true
            } catch (_: Exception) {
                false
            }
        }
    }

    private fun dp(value: Int): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP,
        value.toFloat(),
        resources.displayMetrics
    ).toInt()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0A0D12"))
        }

        val banner = buildAssistantBanner()
        assistantBanner = banner
        root.addView(
            banner,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        )

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0A0D12"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = false
            settings.mediaPlaybackRequiresUserGesture = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.userAgentString = "${settings.userAgentString} ImranAI-Android/2.6.0"

            try {
                CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)
            } catch (_: Exception) {
                // abaikan pada peranti tanpa pengendali kuki WebView
            }

            addJavascriptInterface(ImranWebBridge(), "ImranAndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val uri = request.url ?: return false
                    val scheme = uri.scheme?.lowercase().orEmpty()
                    if (scheme != "https" && scheme != "http") {
                        return try {
                            startActivity(Intent(Intent.ACTION_VIEW, uri))
                            true
                        } catch (_: Exception) {
                            true
                        }
                    }
                    val baseHost = Uri.parse(ImranConfig.getBackendUrl(this@MainActivity)).host
                    val reqHost = uri.host
                    val isInternal = reqHost == baseHost ||
                        reqHost?.endsWith(".run.app") == true ||
                        reqHost?.endsWith(".google.com") == true ||
                        reqHost?.endsWith(".googleapis.com") == true ||
                        reqHost?.endsWith(".firebaseapp.com") == true ||
                        reqHost?.endsWith(".gstatic.com") == true
                    if (!isInternal) {
                        return try {
                            startActivity(Intent(Intent.ACTION_VIEW, uri))
                            true
                        } catch (_: Exception) {
                            false
                        }
                    }
                    return false
                }

                override fun onReceivedError(
                    view: WebView,
                    request: WebResourceRequest,
                    error: WebResourceError
                ) {
                    if (request.isForMainFrame) {
                        showOfflineFallbackHtml(view, error.description?.toString() ?: "tiada sambungan")
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) {
                    runOnUiThread {
                        val baseHost = Uri.parse(ImranConfig.getBackendUrl(this@MainActivity)).host
                        val originHost = request.origin?.host
                        val trusted = !baseHost.isNullOrBlank() && originHost == baseHost
                        if (!trusted) {
                            request.deny()
                            return@runOnUiThread
                        }
                        val allowed = request.resources.filter { res ->
                            when (res) {
                                PermissionRequest.RESOURCE_AUDIO_CAPTURE ->
                                    checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
                                PermissionRequest.RESOURCE_VIDEO_CAPTURE ->
                                    checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                                else -> false
                            }
                        }.toTypedArray()

                        if (allowed.isNotEmpty()) {
                            request.grant(allowed)
                        } else {
                            request.deny()
                        }
                    }
                }

                override fun onShowFileChooser(
                    webView: WebView,
                    filePathCallback: ValueCallback<Array<Uri>>,
                    fileChooserParams: FileChooserParams
                ): Boolean {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = filePathCallback
                    return try {
                        @Suppress("DEPRECATION")
                        startActivityForResult(fileChooserParams.createIntent(), REQ_FILE_CHOOSER)
                        true
                    } catch (_: Exception) {
                        this@MainActivity.filePathCallback = null
                        false
                    }
                }
            }
        }

        root.addView(
            webView,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        )

        setContentView(root)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val cb = OnBackInvokedCallback {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
            backCallback = cb
            onBackInvokedDispatcher.registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                cb
            )
        }

        pendingTargetUrl = resolveLaunchUrl(intent)
        updateAssistantBannerVisibility()

        val requiredList = mutableListOf(
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.CAMERA
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            requiredList.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        val needed = requiredList.filter {
            checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED
        }

        if (needed.isNotEmpty()) {
            requestPermissions(needed.toTypedArray(), REQ_PERMISSIONS)
        } else {
            webView.loadUrl(pendingTargetUrl)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_PERMISSIONS && ::webView.isInitialized) {
            webView.loadUrl(pendingTargetUrl)
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_ROLE_ASSISTANT) {
            updateAssistantBannerVisibility()
            AssistantLauncher.refreshQuickSettingsTiles(this)
        } else if (requestCode == REQ_FILE_CHOOSER) {
            val callback = filePathCallback ?: return
            val uris = mutableListOf<Uri>()
            if (resultCode == RESULT_OK && data != null) {
                data.clipData?.let { clip ->
                    for (i in 0 until clip.itemCount) {
                        clip.getItemAt(i).uri?.let { uris.add(it) }
                    }
                } ?: data.data?.let { uris.add(it) }
            }
            callback.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
            filePathCallback = null
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val fromAppTile = intent.getBooleanExtra(AssistantLauncher.EXTRA_FROM_APP_TILE, false)
        val nextUrl = resolveLaunchUrl(intent)
        pendingTargetUrl = nextUrl
        if (::webView.isInitialized) {
            if (fromAppTile) {
                val baseUrl = ImranConfig.getBackendUrl(this)
                val currentUrl = webView.url.orEmpty()
                val alreadyOnMainApp = currentUrl.startsWith(baseUrl) && !currentUrl.contains("assistant=1")
                if (!alreadyOnMainApp) {
                    webView.loadUrl(baseUrl)
                }
            } else {
                webView.loadUrl(nextUrl)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        updateAssistantBannerVisibility()
        AssistantLauncher.refreshQuickSettingsTiles(this)
    }

    override fun onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            backCallback?.let { onBackInvokedDispatcher.unregisterOnBackInvokedCallback(it) }
        }
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface("ImranAndroidBridge")
            webView.destroy()
        }
        super.onDestroy()
    }

    private fun resolveLaunchUrl(launchIntent: Intent?): String {
        val baseUrl = ImranConfig.getBackendUrl(this)
        val openAssistantMode = launchIntent?.action == Intent.ACTION_ASSIST ||
            launchIntent?.action == Intent.ACTION_VOICE_COMMAND ||
            launchIntent?.getBooleanExtra(EXTRA_OPEN_ASSISTANT, false) == true
        return if (openAssistantMode) {
            "$baseUrl/?assistant=1"
        } else {
            baseUrl
        }
    }

    private fun buildAssistantBanner(): LinearLayout {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12), dp(8), dp(12), dp(8))
            setBackgroundColor(Color.parseColor("#0F2922"))
            visibility = View.GONE
        }

        val label = TextView(this).apply {
            text = "Jadikan IMRAN AI sebagai Pembantu Digital Lalai"
            textSize = 12f
            setTextColor(Color.parseColor("#D1FAE5"))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        val setBtn = Button(this).apply {
            text = "Tetapkan"
            textSize = 11f
            isAllCaps = false
            setTextColor(Color.parseColor("#052E16"))
            setBackgroundColor(Color.parseColor("#34D399"))
            minimumHeight = dp(34)
            minHeight = dp(34)
            setPadding(dp(12), dp(4), dp(12), dp(4))
            setOnClickListener { promptDefaultAssistantRole() }
        }

        val dismissBtn = Button(this).apply {
            text = "Tutup"
            textSize = 11f
            isAllCaps = false
            setTextColor(Color.parseColor("#94A3B8"))
            setBackgroundColor(Color.TRANSPARENT)
            minimumHeight = dp(34)
            minHeight = dp(34)
            setPadding(dp(8), dp(4), dp(4), dp(4))
            setOnClickListener { assistantBanner?.visibility = View.GONE }
        }

        bar.addView(label)
        bar.addView(setBtn)
        bar.addView(dismissBtn)
        return bar
    }

    private fun updateAssistantBannerVisibility() {
        val banner = assistantBanner ?: return
        val showBanner = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val roleManager = getSystemService(RoleManager::class.java)
            roleManager != null &&
                roleManager.isRoleAvailable(RoleManager.ROLE_ASSISTANT) &&
                !AssistantLauncher.isImranDefaultAssistant(this)
        } else {
            !AssistantLauncher.isImranDefaultAssistant(this)
        }
        banner.visibility = if (showBanner) View.VISIBLE else View.GONE
    }

    private fun promptDefaultAssistantRole() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val roleManager = getSystemService(RoleManager::class.java)
            if (roleManager != null && roleManager.isRoleAvailable(RoleManager.ROLE_ASSISTANT)) {
                try {
                    @Suppress("DEPRECATION")
                    startActivityForResult(
                        roleManager.createRequestRoleIntent(RoleManager.ROLE_ASSISTANT),
                        REQ_ROLE_ASSISTANT
                    )
                    return
                } catch (_: Exception) {
                    // Terus ke tetapan sistem jika dialog RoleManager disekat oleh ROM MIUI / HyperOS
                }
            }
        }
        openDefaultAssistantSettings()
    }

    fun openDefaultAssistantSettings() {
        try {
            startActivity(Intent(Settings.ACTION_VOICE_INPUT_SETTINGS))
        } catch (_: Exception) {
            startActivity(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS))
        }
    }

    private fun showOfflineFallbackHtml(view: WebView, reason: String) {
        val safeUrl = ImranConfig.getBackendUrl(this)
        val html = """
            <!DOCTYPE html>
            <html lang="ms">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width,initial-scale=1" />
              <style>
                body { margin:0; font-family:sans-serif; background:#0A0D12; color:#E2E8F0; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:24px; text-align:center; }
                .card { max-width:360px; background:#111827; border:1px solid #1F2937; border-radius:20px; padding:24px; }
                h2 { margin:0 0 8px; color:#34D399; font-size:20px; }
                p { font-size:14px; color:#94A3B8; line-height:1.5; }
                button { margin-top:16px; background:#10B981; color:#052E16; border:none; border-radius:12px; padding:12px 20px; font-weight:700; font-size:14px; }
              </style>
            </head>
            <body>
              <div class="card">
                <h2>IMRAN AI</h2>
                <p>Tidak dapat mencapai pelayan buat masa ini ($reason). Sila pastikan sambungan internet aktif.</p>
                <button onclick="location.href='$safeUrl'">Cuba Semula</button>
              </div>
            </body>
            </html>
        """.trimIndent()
        view.loadDataWithBaseURL(safeUrl, html, "text/html", "UTF-8", null)
    }
}
