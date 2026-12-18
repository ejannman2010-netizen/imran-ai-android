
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

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    private val baseUrl = BuildConfig.IMRAN_BACKEND_URL.trimEnd('/')

    private fun assistantUrl(): String {
        val isAssistant =
            intent?.action == Intent.ACTION_ASSIST ||
            intent?.action == Intent.ACTION_VOICE_COMMAND

        return if (isAssistant) "$baseUrl/?assistant=1" else baseUrl
    }

    inner class ImranWebBridge {
        @JavascriptInterface
        fun setFlashlight(enable: Boolean): String =
            DeviceController.setFlashlight(this@MainActivity, enable)

        @JavascriptInterface
        fun openSetting(action: String, label: String): String =
            DeviceController.openSystemSetting(this@MainActivity, action, label)

        @JavascriptInterface
        fun launchApp(packageName: String, label: String): String =
            DeviceController.launchAppByPackage(this@MainActivity, packageName, label)
    }

    private val permissionLauncher =
        registerForActivityResult(
            ActivityResultContracts.RequestMultiplePermissions()
        ) {
            loadAssistant()
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = true
            settings.mixedContentMode =
                WebSettings.MIXED_CONTENT_NEVER_ALLOW

            addJavascriptInterface(
                ImranWebBridge(),
                "ImranAndroidBridge"
            )

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    url: String
                ): Boolean {
                    return !url.startsWith(baseUrl)
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) {
                    runOnUiThread {
                        val trusted =
                            request.origin.host == "imranai2.ai.studio"

                        val allowed = request.resources.filter {
                            when (it) {
                                PermissionRequest.RESOURCE_AUDIO_CAPTURE ->
                                    ContextCompat.checkSelfPermission(
                                        this@MainActivity,
                                        Manifest.permission.RECORD_AUDIO
                                    ) == PackageManager.PERMISSION_GRANTED

                                PermissionRequest.RESOURCE_VIDEO_CAPTURE ->
                                    ContextCompat.checkSelfPermission(
                                        this@MainActivity,
                                        Manifest.permission.CAMERA
                                    ) == PackageManager.PERMISSION_GRANTED

                                else -> false
                            }
                        }.toTypedArray()

                        if (trusted && allowed.isNotEmpty()) {
                            request.grant(allowed)
                        } else {
                            request.deny()
                        }
                    }
                }
            }
        }

        setContentView(webView)

        val needed = listOf(
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.CAMERA
        ).filter {
            ContextCompat.checkSelfPermission(
                this,
                it
            ) != PackageManager.PERMISSION_GRANTED
        }

        if (needed.isNotEmpty()) {
            permissionLauncher.launch(needed.toTypedArray())
        } else {
            loadAssistant()
        }
    }

    private fun loadAssistant() {
        if (::webView.isInitialized) {
            webView.loadUrl(assistantUrl())
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        loadAssistant()
    }

    fun openDefaultAssistantSettings() {
        startActivity(Intent(Settings.ACTION_VOICE_INPUT_SETTINGS))
    }

    override fun onDestroy() {
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface("ImranAndroidBridge")
            webView.destroy()
        }
        super.onDestroy()
    }
}
