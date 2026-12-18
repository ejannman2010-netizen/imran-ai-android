package com.imranai.assistant

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

/**
 * Aktiviti utama yang memuatkan aplikasi IMRAN AI penuh dan meminta kebenaran mikrofon/kamera
 * mengikut sistem keselamatan rasmi Android.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    inner class ImranWebBridge {
        @JavascriptInterface
        fun setFlashlight(enable: Boolean): String =
            DeviceController.setFlashlight(this@MainActivity, enable)

        @JavascriptInterface
        fun openSetting(androidAction: String, label: String): String =
            DeviceController.openSystemSetting(this@MainActivity, androidAction, label)

        @JavascriptInterface
        fun launchApp(packageName: String, label: String): String =
            DeviceController.launchAppByPackage(this@MainActivity, packageName, label)
    }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { _ ->
        webView.loadUrl(BuildConfig.IMRAN_BACKEND_URL)
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            addJavascriptInterface(ImranWebBridge(), "ImranAndroidBridge")
            webViewClient = WebViewClient()
            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) {
                    request.grant(request.resources)
                }
            }
        }
        setContentView(webView)

        val needed = listOf(
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.CAMERA
        ).filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }

        if (needed.isNotEmpty()) {
            permissionLauncher.launch(needed.toTypedArray())
        } else {
            val openAssistantMode = intent?.action == Intent.ACTION_ASSIST ||
                intent?.action == Intent.ACTION_VOICE_COMMAND
            val url = if (openAssistantMode) {
                "${BuildConfig.IMRAN_BACKEND_URL}/?assistant=1"
            } else {
                BuildConfig.IMRAN_BACKEND_URL
            }
            webView.loadUrl(url)
        }
    }

    fun openDefaultAssistantSettings() {
        startActivity(Intent(Settings.ACTION_VOICE_INPUT_SETTINGS))
    }
}
