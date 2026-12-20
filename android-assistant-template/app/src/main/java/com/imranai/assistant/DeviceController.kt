package com.imranai.assistant

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.provider.AlarmClock
import android.provider.MediaStore
import android.provider.Settings
import org.json.JSONObject
import java.util.Locale

/**
 * Pengawal perkakasan, tetapan sistem Android 10-14, dan pelancar dinamik
 * untuk mana-mana aplikasi yang dipasang pada telefon (Xiaomi 11T MIUI/HyperOS & Pixel).
 */
object DeviceController {

    data class ActionOutcome(
        val message: String,
        val shouldHideOverlay: Boolean = false
    )

    private val APP_ALIASES: Map<String, List<String>> = mapOf(
        "com.whatsapp" to listOf("whatsapp", "ws", "wasap"),
        "com.whatsapp.w4b" to listOf("whatsapp business", "ws business"),
        "com.google.android.youtube" to listOf("youtube", "yt"),
        "com.google.android.apps.maps" to listOf("google maps", "maps", "peta"),
        "com.waze" to listOf("waze"),
        "com.spotify.music" to listOf("spotify"),
        "org.telegram.messenger" to listOf("telegram", "tele"),
        "com.zhiliaoapp.musically" to listOf("tiktok", "tik tok"),
        "com.instagram.android" to listOf("instagram", "ig"),
        "com.facebook.katana" to listOf("facebook", "fb"),
        "com.android.chrome" to listOf("chrome", "google chrome", "pelayar", "browser"),
        "com.google.android.gm" to listOf("gmail", "emel", "email", "mail"),
        "com.android.vending" to listOf("play store", "google play", "store"),
        "com.shopee.my" to listOf("shopee"),
        "com.grabtaxi.passenger" to listOf("grab"),
        "my.com.tngdigital.ewallet" to listOf("touch n go", "tng", "ewallet"),
        "com.maybank2u.life" to listOf("mae", "maybank"),
        "com.lemon.lvoverseas" to listOf("capcut"),
        "com.google.android.apps.meetings" to listOf("google meet", "meet"),
        "us.zoom.videomeetings" to listOf("zoom"),
        "com.miui.gallery" to listOf("galeri", "gallery"),
        "com.google.android.apps.photos" to listOf("photos", "gambar"),
        "com.miui.calculator" to listOf("kalkulator", "calculator", "calc"),
        "com.google.android.calculator" to listOf("kalkulator", "calculator", "calc"),
        "com.miui.notes" to listOf("nota", "notes", "memo"),
        "com.mi.android.globalFileexplorer" to listOf("fail", "files", "file manager"),
        "com.google.android.calendar" to listOf("kalender", "calendar"),
        "com.android.calendar" to listOf("kalender", "calendar"),
        "com.android.deskclock" to listOf("jam", "clock", "alarm", "penggera"),
        "com.google.android.deskclock" to listOf("jam", "clock", "alarm", "penggera"),
        "com.netflix.mediaclient" to listOf("netflix"),
        "com.twitter.android" to listOf("twitter", "x")
    )

    private fun startIntentSafe(
        context: Context,
        intent: Intent,
        launcher: ((Intent) -> Unit)?
    ): Boolean {
        return try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            if (launcher != null) {
                launcher(intent)
            } else {
                context.startActivity(intent)
            }
            true
        } catch (_: Exception) {
            try {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                true
            } catch (_: Exception) {
                false
            }
        }
    }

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

    private fun adjustVolume(context: Context, action: String): String {
        return try {
            val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            when (action) {
                "up" -> {
                    audio.adjustStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        AudioManager.ADJUST_RAISE,
                        AudioManager.FLAG_SHOW_UI
                    )
                    "Bunyi media telah dikuatkan."
                }
                "down" -> {
                    audio.adjustStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        AudioManager.ADJUST_LOWER,
                        AudioManager.FLAG_SHOW_UI
                    )
                    "Bunyi media telah diperlahankan."
                }
                "mute" -> {
                    audio.adjustStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        AudioManager.ADJUST_MUTE,
                        AudioManager.FLAG_SHOW_UI
                    )
                    "Bunyi media telah disenyapkan."
                }
                else -> {
                    audio.adjustStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        AudioManager.ADJUST_UNMUTE,
                        AudioManager.FLAG_SHOW_UI
                    )
                    "Bunyi media telah diaktifkan semula."
                }
            }
        } catch (e: Exception) {
            "Tidak dapat melaraskan bunyi: ${e.message}"
        }
    }

    fun openSystemSetting(
        context: Context,
        action: String,
        label: String,
        launcher: ((Intent) -> Unit)? = null,
        fallbackAction: String = Settings.ACTION_SETTINGS
    ): ActionOutcome {
        val ok = startIntentSafe(context, Intent(action), launcher) ||
            (fallbackAction != action && startIntentSafe(context, Intent(fallbackAction), launcher))
        return if (ok) {
            ActionOutcome("Membuka $label...", shouldHideOverlay = true)
        } else {
            ActionOutcome("Tidak dapat membuka $label pada peranti ini.", shouldHideOverlay = false)
        }
    }

    fun openSettingByKey(
        context: Context,
        settingKey: String,
        launcher: ((Intent) -> Unit)? = null
    ): ActionOutcome {
        return when (settingKey.lowercase(Locale.ROOT)) {
            "bluetooth" -> openSystemSetting(context, Settings.ACTION_BLUETOOTH_SETTINGS, "Tetapan Bluetooth", launcher)
            "wifi", "wi-fi" -> openSystemSetting(context, Settings.ACTION_WIFI_SETTINGS, "Tetapan Wi-Fi", launcher)
            "location", "gps" -> openSystemSetting(context, Settings.ACTION_LOCATION_SOURCE_SETTINGS, "Tetapan Lokasi / GPS", launcher)
            "mobile_data", "data" -> openSystemSetting(
                context,
                Settings.ACTION_DATA_ROAMING_SETTINGS,
                "Tetapan Data Mudah Alih",
                launcher,
                Settings.ACTION_WIRELESS_SETTINGS
            )
            "hotspot", "tether" -> openSystemSetting(
                context,
                "android.settings.TETHER_SETTINGS",
                "Tetapan Hotspot & Tethering",
                launcher,
                Settings.ACTION_WIRELESS_SETTINGS
            )
            "airplane", "flight" -> openSystemSetting(context, Settings.ACTION_AIRPLANE_MODE_SETTINGS, "Mod Pesawat", launcher)
            "sound", "audio", "volume" -> openSystemSetting(context, Settings.ACTION_SOUND_SETTINGS, "Tetapan Bunyi & Getaran", launcher)
            "display", "screen", "brightness" -> openSystemSetting(context, Settings.ACTION_DISPLAY_SETTINGS, "Tetapan Paparan & Kecerahan", launcher)
            "battery" -> openSystemSetting(context, Settings.ACTION_BATTERY_SAVER_SETTINGS, "Tetapan Bateri", launcher, Settings.ACTION_SETTINGS)
            "storage" -> openSystemSetting(context, Settings.ACTION_INTERNAL_STORAGE_SETTINGS, "Tetapan Storan", launcher)
            "notifications", "notification" -> openSystemSetting(
                context,
                Settings.ACTION_ALL_APPS_NOTIFICATION_SETTINGS,
                "Tetapan Notifikasi",
                launcher,
                Settings.ACTION_SETTINGS
            )
            "dnd" -> openSystemSetting(
                context,
                Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS,
                "Tetapan Jangan Ganggu (DND)",
                launcher,
                Settings.ACTION_SOUND_SETTINGS
            )
            "security", "lock", "biometric" -> openSystemSetting(context, Settings.ACTION_SECURITY_SETTINGS, "Tetapan Keselamatan & Kunci Skrin", launcher)
            "accessibility" -> openSystemSetting(context, Settings.ACTION_ACCESSIBILITY_SETTINGS, "Tetapan Kebolehcapaian", launcher)
            "nfc" -> openSystemSetting(context, Settings.ACTION_NFC_SETTINGS, "Tetapan NFC", launcher, Settings.ACTION_WIRELESS_SETTINGS)
            "cast" -> openSystemSetting(context, Settings.ACTION_CAST_SETTINGS, "Tetapan Siar Skrin (Cast)", launcher, Settings.ACTION_DISPLAY_SETTINGS)
            "date", "time" -> openSystemSetting(context, Settings.ACTION_DATE_SETTINGS, "Tetapan Tarikh & Masa", launcher)
            "language" -> openSystemSetting(context, Settings.ACTION_LOCALE_SETTINGS, "Tetapan Bahasa", launcher)
            "developer" -> openSystemSetting(context, Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS, "Pilihan Pembangun", launcher)
            "device_info", "about" -> openSystemSetting(context, Settings.ACTION_DEVICE_INFO_SETTINGS, "Tentang Telefon", launcher)
            "assistant", "default_assistant" -> openSystemSetting(
                context,
                Settings.ACTION_VOICE_INPUT_SETTINGS,
                "Tetapan Pembantu Digital Lalai",
                launcher,
                Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS
            )
            "apps", "app" -> openSystemSetting(context, Settings.ACTION_APPLICATION_SETTINGS, "Tetapan Aplikasi", launcher)
            "default_apps" -> openSystemSetting(context, Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS, "Aplikasi Lalai", launcher)
            else -> openSystemSetting(context, Settings.ACTION_SETTINGS, "Tetapan Telefon", launcher)
        }
    }

    fun launchAppByPackage(
        context: Context,
        packageName: String,
        label: String,
        launcher: ((Intent) -> Unit)? = null
    ): ActionOutcome {
        val launchIntent = context.packageManager.getLaunchIntentForPackage(packageName)
        return if (launchIntent != null && startIntentSafe(context, launchIntent, launcher)) {
            ActionOutcome("Membuka $label...", shouldHideOverlay = true)
        } else {
            ActionOutcome("Aplikasi $label tidak ditemui pada peranti ini.", shouldHideOverlay = false)
        }
    }

    /**
     * Cari dan buka mana-mana aplikasi yang dipasang secara dinamik berdasarkan nama sebutan pengguna.
     */
    fun launchAppByName(
        context: Context,
        spokenQuery: String,
        launcher: ((Intent) -> Unit)? = null
    ): ActionOutcome? {
        val target = spokenQuery
            .lowercase(Locale.ROOT)
            .replace(Regex("[^a-z0-9 ]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
        if (target.length < 2) return null

        // 1. Semak nama alias popular terlebih dahulu
        for ((pkg, aliases) in APP_ALIASES) {
            if (aliases.any { target == it || target.contains(it) }) {
                val launch = context.packageManager.getLaunchIntentForPackage(pkg)
                if (launch != null && startIntentSafe(context, launch, launcher)) {
                    val pretty = aliases.first().replaceFirstChar { it.uppercase(Locale.ROOT) }
                    return ActionOutcome("Membuka $pretty...", shouldHideOverlay = true)
                }
            }
        }

        // 2. Imbas semua aplikasi dipasang melalui LAUNCHER intent (Android 11-14 <queries>)
        return try {
            val pm = context.packageManager
            val queryIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.queryIntentActivities(queryIntent, PackageManager.ResolveInfoFlags.of(0L))
            } else {
                @Suppress("DEPRECATION")
                pm.queryIntentActivities(queryIntent, 0)
            }

            var bestPkg: String? = null
            var bestLabel: String? = null
            var bestScore = 0

            for (ri in resolved) {
                val appLabel = ri.loadLabel(pm)?.toString()?.trim().orEmpty()
                if (appLabel.isEmpty()) continue
                val normLabel = appLabel.lowercase(Locale.ROOT)
                val pkg = ri.activityInfo?.packageName ?: continue
                if (pkg == context.packageName) continue

                val score = when {
                    normLabel == target -> 100
                    normLabel.startsWith(target) -> 80
                    target.contains(normLabel) && normLabel.length >= 3 -> 70
                    normLabel.contains(target) && target.length >= 3 -> 60
                    else -> 0
                }
                if (score > bestScore) {
                    bestScore = score
                    bestPkg = pkg
                    bestLabel = appLabel
                }
            }

            if (bestPkg != null && bestLabel != null) {
                launchAppByPackage(context, bestPkg, bestLabel, launcher)
            } else {
                null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun isQuestionAboutTopic(lower: String): Boolean {
        val questionStarters = listOf("apa itu", "apakah", "macam mana", "bagaimana", "kenapa", "mengapa", "siapa", "what is", "how to", "why ")
        return questionStarters.any { lower.startsWith(it) } ||
            (lower.endsWith("?") && !lower.contains("buka") && !lower.contains("hidupkan") && !lower.contains("matikan"))
    }

    /**
     * Tafsir arahan suara/teks terus pada peranti tanpa perlu menunggu AI jika arahannya jelas.
     */
    fun tryHandleLocalCommand(
        context: Context,
        rawPrompt: String,
        launcher: ((Intent) -> Unit)? = null
    ): ActionOutcome? {
        val lower = rawPrompt.lowercase(Locale.ROOT).trim()
        if (lower.isEmpty() || isQuestionAboutTopic(lower)) return null

        // 1. Lampu suluh ON / OFF
        val offCue = lower.contains("tutup") || lower.contains("matikan") || lower.contains("padam") || lower.contains("off") || lower.contains("turn off")
        val onCue = lower.contains("buka") || lower.contains("hidupkan") || lower.contains("pasang") || lower.contains("on") || lower.contains("turn on")
        if (lower.contains("lampu suluh") || lower.contains("flashlight") || lower.contains("torch") || lower.contains("lampu telefon")) {
            return ActionOutcome(setFlashlight(context, !offCue), shouldHideOverlay = false)
        }

        // 2. Kawalan bunyi / volume terus
        when {
            lower.contains("kuatkan bunyi") || lower.contains("kuatkan suara") || lower.contains("volume up") || lower.contains("besarkan volume") ->
                return ActionOutcome(adjustVolume(context, "up"), shouldHideOverlay = false)
            lower.contains("perlahankan bunyi") || lower.contains("perlahankan suara") || lower.contains("volume down") || lower.contains("kecilkan volume") ->
                return ActionOutcome(adjustVolume(context, "down"), shouldHideOverlay = false)
            lower.contains("senyapkan") || lower.contains("mute") || lower.contains("biso") ->
                return ActionOutcome(adjustVolume(context, "mute"), shouldHideOverlay = false)
            lower.contains("unmute") || lower.contains("bunyikan semula") ->
                return ActionOutcome(adjustVolume(context, "unmute"), shouldHideOverlay = false)
        }

        // 3. Semua tetapan Android (Xiaomi 11T / Android 14)
        val hasActionOrSettingWord = onCue || offCue ||
            lower.contains("setting") || lower.contains("tetapan") ||
            lower.contains("pergi") || lower.contains("tunjuk") ||
            lower.contains("open") || lower.contains("go to")

        val settingKeywords: List<Pair<List<String>, String>> = listOf(
            listOf("bluetooth") to "bluetooth",
            listOf("wi-fi", "wifi") to "wifi",
            listOf("hotspot", "tethering") to "hotspot",
            listOf("data mudah alih", "data selular", "mobile data", "internet mudah alih") to "mobile_data",
            listOf("mod pesawat", "airplane", "flight mode") to "airplane",
            listOf("lokasi", "gps") to "location",
            listOf("bateri", "battery", "jimat bateri") to "battery",
            listOf("storan", "storage", "memori telefon") to "storage",
            listOf("kecerahan", "paparan", "display", "skrin") to "display",
            listOf("notifikasi", "notification", "pemberitahuan") to "notifications",
            listOf("jangan ganggu", "do not disturb", "dnd") to "dnd",
            listOf("keselamatan", "security", "kunci skrin", "biometrik", "cap jari") to "security",
            listOf("kebolehcapaian", "accessibility") to "accessibility",
            listOf("nfc") to "nfc",
            listOf("cast", "siar skrin", "mirror skrin") to "cast",
            listOf("tarikh", "masa", "date settings") to "date",
            listOf("bahasa", "language") to "language",
            listOf("pembangun", "developer option") to "developer",
            listOf("tentang telefon", "about phone", "device info") to "device_info",
            listOf("pembantu lalai", "pembantu digital", "default assistant") to "assistant",
            listOf("aplikasi lalai", "default apps") to "default_apps",
            listOf("pengurus aplikasi", "senarai aplikasi", "apps setting", "tetapan aplikasi") to "apps",
            listOf("tetapan bunyi", "sound setting", "bunyi dan getaran", "getaran") to "sound"
        )

        for ((phrases, key) in settingKeywords) {
            if (phrases.any { lower.contains(it) }) {
                val isShortDirect = lower.split(" ").size <= 2
                if (hasActionOrSettingWord || isShortDirect) {
                    return openSettingByKey(context, key, launcher)
                }
            }
        }

        if (lower in listOf("tetapan", "setting", "settings", "buka tetapan", "buka setting", "open settings", "pergi ke tetapan", "pergi setting")) {
            return openSettingByKey(context, "general", launcher)
        }

        // 4. Fungsi sistem pantas (kamera, penggera, telefon, SMS)
        when {
            lower.contains("kamera") || lower.contains("camera") ->
                return openSystemSetting(context, MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA, "Kamera", launcher)
            lower.contains("rakam video") || lower.contains("video camera") ->
                return openSystemSetting(context, MediaStore.INTENT_ACTION_VIDEO_CAMERA, "Kamera Video", launcher)
            lower.contains("penggera") || lower.contains("alarm") ->
                return openSystemSetting(context, AlarmClock.ACTION_SHOW_ALARMS, "Penggera", launcher)
            lower.contains("pemasa") || lower.contains("timer") ->
                return openSystemSetting(context, AlarmClock.ACTION_SHOW_TIMERS, "Pemasa", launcher)
            lower.contains("papan kekunci telefon") || lower.contains("dialer") || (lower.contains("buka telefon") && !lower.contains("tetapan")) ->
                return openSystemSetting(context, Intent.ACTION_DIAL, "Telefon", launcher)
        }

        // 5. Ekstrak nama aplikasi jika pengguna menyebut "buka <app>", "open <app>", "lancarkan <app>"
        val openAppRegex = Regex("(?:buka|open|lancarkan|launch|masuk|pergi ke)\\s+(?:aplikasi\\s+|app\\s+|apps\\s+)?(.+)")
        val match = openAppRegex.find(lower)
        if (match != null) {
            val appQuery = match.groupValues[1]
                .replace(Regex("\\b(sekarang|tolong|sila|jap|kejap|please|now)\\b"), "")
                .trim()
            if (appQuery.isNotEmpty()) {
                launchAppByName(context, appQuery, launcher)?.let { return it }
            }
        }

        // 6. Jika frasa sangat pendek (1-2 patah perkataan), cuba padan terus sebagai nama aplikasi
        if (lower.split(" ").size <= 2) {
            launchAppByName(context, lower, launcher)?.let { return it }
        }

        return null
    }

    /**
     * Laksanakan tindakan berstruktur ```imran-device-action``` yang dijana oleh AI.
     */
    fun executeAiAction(
        context: Context,
        json: JSONObject,
        launcher: ((Intent) -> Unit)? = null
    ): ActionOutcome {
        val action = json.optString("action").lowercase(Locale.ROOT)
        val label = json.optString("label").ifBlank { "tindakan" }
        val appName = json.optString("appName")
        val settingKey = json.optString("settingKey").ifBlank { "general" }
        val target = json.optString("target").trim()

        return when (action) {
            "flashlight_on" -> ActionOutcome(setFlashlight(context, true), shouldHideOverlay = false)
            "flashlight_off" -> ActionOutcome(setFlashlight(context, false), shouldHideOverlay = false)
            "bluetooth" -> openSettingByKey(context, "bluetooth", launcher)
            "open_settings" -> openSettingByKey(context, settingKey, launcher)
            "open_app" -> {
                val query = appName.ifBlank { label }
                launchAppByName(context, query, launcher)
                    ?: ActionOutcome("Maaf, aplikasi $query tidak dijumpai pada telefon anda.", shouldHideOverlay = false)
            }
            "dial" -> {
                val uri = if (target.isNotEmpty()) Uri.parse("tel:${Uri.encode(target)}") else Uri.parse("tel:")
                val ok = startIntentSafe(context, Intent(Intent.ACTION_DIAL, uri), launcher)
                if (ok) ActionOutcome("Membuka pendail telefon...", shouldHideOverlay = true)
                else ActionOutcome("Gagal membuka pendail telefon.", shouldHideOverlay = false)
            }
            "sms" -> {
                val uri = Uri.parse("sms:${Uri.encode(target)}")
                val ok = startIntentSafe(context, Intent(Intent.ACTION_VIEW, uri), launcher)
                if (ok) ActionOutcome("Membuka aplikasi SMS...", shouldHideOverlay = true)
                else ActionOutcome("Gagal membuka aplikasi SMS.", shouldHideOverlay = false)
            }
            "email" -> {
                val uri = Uri.parse("mailto:${Uri.encode(target)}")
                val ok = startIntentSafe(context, Intent(Intent.ACTION_SENDTO, uri), launcher)
                if (ok) ActionOutcome("Membuka aplikasi emel...", shouldHideOverlay = true)
                else ActionOutcome("Gagal membuka aplikasi emel.", shouldHideOverlay = false)
            }
            "maps" -> {
                val geoUri = Uri.parse("geo:0,0?q=${Uri.encode(target.ifBlank { appName })}")
                val ok = startIntentSafe(context, Intent(Intent.ACTION_VIEW, geoUri), launcher)
                if (ok) ActionOutcome("Membuka peta ke ${target.ifBlank { "lokasi" }}...", shouldHideOverlay = true)
                else ActionOutcome("Gagal membuka peta.", shouldHideOverlay = false)
            }
            "open_url" -> {
                if (target.startsWith("https://") || target.startsWith("http://")) {
                    val ok = startIntentSafe(context, Intent(Intent.ACTION_VIEW, Uri.parse(target)), launcher)
                    if (ok) ActionOutcome("Membuka pautan...", shouldHideOverlay = true)
                    else ActionOutcome("Gagal membuka pautan.", shouldHideOverlay = false)
                } else {
                    ActionOutcome("Pautan tidak sah.", shouldHideOverlay = false)
                }
            }
            else -> ActionOutcome("Menjalankan $label...", shouldHideOverlay = false)
        }
    }
}
