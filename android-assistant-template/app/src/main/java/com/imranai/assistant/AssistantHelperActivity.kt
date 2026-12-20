package com.imranai.assistant

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle

/**
 * Activity lutsinar ringan untuk meminta kebenaran runtime (Kamera / Mikrofon / Kongsi Skrin
 * MediaProjection) terus dari tetingkap terapung Pembantu Digital tanpa meninggalkan konteks pengguna.
 */
class AssistantHelperActivity : Activity() {

    companion object {
        const val EXTRA_MODE = "helper_mode"
        const val MODE_SCREEN_SHARE = "screen_share"
        const val MODE_CAMERA_PERMISSION = "camera_permission"
        const val MODE_MIC_PERMISSION = "mic_permission"

        private const val REQ_SCREEN_CAPTURE = 3001
        private const val REQ_CAMERA_PERM = 3002
        private const val REQ_MIC_PERM = 3003
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        when (intent?.getStringExtra(EXTRA_MODE)) {
            MODE_SCREEN_SHARE -> launchScreenSharePrompt()
            MODE_CAMERA_PERMISSION -> requestCameraPermission()
            MODE_MIC_PERMISSION -> requestMicPermission()
            else -> finish()
        }
    }

    private fun launchScreenSharePrompt() {
        try {
            val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            @Suppress("DEPRECATION")
            startActivityForResult(mgr.createScreenCaptureIntent(), REQ_SCREEN_CAPTURE)
        } catch (e: Exception) {
            LiveVisualHub.updateScreenShareState(
                false,
                null,
                "Kongsi skrin tidak disokong pada paparan ini: ${e.message ?: "ralat"}"
            )
            finish()
        }
    }

    private fun requestCameraPermission() {
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            LiveVisualHub.notifyCameraPermissionResult(true)
            finish()
            return
        }
        requestPermissions(arrayOf(Manifest.permission.CAMERA), REQ_CAMERA_PERM)
    }

    private fun requestMicPermission() {
        val perms = mutableListOf(Manifest.permission.RECORD_AUDIO)
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            finish()
            return
        }
        requestPermissions(perms.toTypedArray(), REQ_MIC_PERM)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_SCREEN_CAPTURE) {
            if (resultCode == RESULT_OK && data != null) {
                val svcIntent = Intent(this, ScreenShareService::class.java).apply {
                    action = ScreenShareService.ACTION_START
                    putExtra(ScreenShareService.EXTRA_RESULT_CODE, resultCode)
                    putExtra(ScreenShareService.EXTRA_RESULT_DATA, data)
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(svcIntent)
                } else {
                    startService(svcIntent)
                }
            } else {
                LiveVisualHub.updateScreenShareState(false, null, "Kongsi skrin dibatalkan.")
            }
        }
        finish()
        overridePendingTransition(0, 0)
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_CAMERA_PERM) {
            val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
            LiveVisualHub.notifyCameraPermissionResult(granted)
        }
        finish()
        overridePendingTransition(0, 0)
    }
}
