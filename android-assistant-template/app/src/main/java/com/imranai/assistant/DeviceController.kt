package com.imranai.assistant

import android.content.Context
import android.content.Intent
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.provider.MediaStore
import android.provider.Settings

/**
 * Pengawal perkakasan & pelancar aplikasi Android rasmi untuk IMRAN AI.
 */
object DeviceController {

    fun setFlashlight(context: Context, enable: Boolean): String {
        return try {
            val cameraManager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val cameraId = cameraManager.cameraIdList.firstOrNull { id ->
                cameraManager.getCameraCharacteristics(id)
                    .get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
            } ?: return "Tiada lampu suluh perkakasan ditemui pada peranti ini."

            cameraManager.setTorchMode(cameraId, enable)
            if (enable) "Lampu suluh telah dihidupkan." else "Lampu suluh telah dimatikan."
        } catch (e: Exception) {
            "Gagal mengawal lampu suluh: ${e.message}"
        }
    }

    fun openSystemSetting(context: Context, action: String, label: String): String {
        return try {
            val intent = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            "Membuka $label..."
        } catch (e: Exception) {
            "Tidak dapat membuka $label: ${e.message}"
        }
    }

    fun launchAppByPackage(context: Context, packageName: String, label: String): String {
        val launchIntent = context.packageManager.getLaunchIntentForPackage(packageName)
        return if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(launchIntent)
            "Membuka aplikasi $label..."
        } else {
            "Aplikasi $label ($packageName) tidak dipasang pada peranti ini."
        }
    }

    fun tryHandleLocalCommand(context: Context, rawPrompt: String): String? {
        val lower = rawPrompt.lowercase()
        return when {
            lower.contains("tutup lampu suluh") || lower.contains("matikan lampu suluh") || lower.contains("flashlight off") ->
                setFlashlight(context, false)

            lower.contains("lampu suluh") || lower.contains("flashlight") || lower.contains("torch") ->
                setFlashlight(context, true)

            lower.contains("bluetooth") ->
                openSystemSetting(context, Settings.ACTION_BLUETOOTH_SETTINGS, "Tetapan Bluetooth")

            lower.contains("wifi") || lower.contains("wi-fi") ->
                openSystemSetting(context, Settings.ACTION_WIFI_SETTINGS, "Tetapan Wi-Fi")

            lower.contains("lokasi") || lower.contains("gps") ->
                openSystemSetting(context, Settings.ACTION_LOCATION_SOURCE_SETTINGS, "Tetapan Lokasi")

            lower.contains("pembantu lalai") || lower.contains("default assistant") ->
                openSystemSetting(context, Settings.ACTION_VOICE_INPUT_SETTINGS, "Tetapan Pembantu Digital")

            lower.contains("whatsapp") ->
                launchAppByPackage(context, "com.whatsapp", "WhatsApp")

            lower.contains("youtube") ->
                launchAppByPackage(context, "com.google.android.youtube", "YouTube")

            lower.contains("maps") || lower.contains("peta") ->
                launchAppByPackage(context, "com.google.android.apps.maps", "Google Maps")

            lower.contains("waze") ->
                launchAppByPackage(context, "com.waze", "Waze")

            lower.contains("spotify") ->
                launchAppByPackage(context, "com.spotify.music", "Spotify")

            lower.contains("telegram") ->
                launchAppByPackage(context, "org.telegram.messenger", "Telegram")

            lower.contains("tiktok") ->
                launchAppByPackage(context, "com.zhiliaoapp.musically", "TikTok")

            lower.contains("kamera") || lower.contains("camera") ->
                openSystemSetting(context, MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA, "Kamera")

            else -> null
        }
    }
}
