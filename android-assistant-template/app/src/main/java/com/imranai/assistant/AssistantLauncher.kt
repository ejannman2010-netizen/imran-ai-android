package com.imranai.assistant

import android.app.Activity
import android.app.role.RoleManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import android.service.quicksettings.TileService

/**
 * Utiliti kongsi untuk integrasi Quick Settings, semakan status Default Digital Assistant
 * (serasi Android 10–15, Xiaomi MIUI / HyperOS, dan Google Pixel), serta intent sistem.
 */
object AssistantLauncher {

    const val REQ_ROLE_ASSISTANT = 4101
    const val EXTRA_FROM_APP_TILE = "from_qs_app_tile"
    const val EXTRA_FROM_ASSISTANT_TILE = "from_qs_assistant_tile"

    /**
     * Semak sama ada IMRAN AI sedang ditetapkan sebagai Pembantu Digital Lalai Android.
     * Menyemak RoleManager dan Settings.Secure secara bersama supaya tepat pada ROM MIUI / HyperOS.
     */
    fun isImranDefaultAssistant(context: Context): Boolean {
        val packageName = context.packageName
        val roleHeld = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                val roleManager = context.getSystemService(RoleManager::class.java)
                roleManager?.isRoleHeld(RoleManager.ROLE_ASSISTANT) == true
            } catch (_: Exception) {
                false
            }
        } else {
            false
        }
        if (roleHeld) return true

        return try {
            val activeVis = Settings.Secure.getString(
                context.contentResolver,
                "voice_interaction_service"
            ) ?: ""
            activeVis.startsWith("$packageName/") &&
                activeVis.contains(ImranVoiceInteractionService::class.java.simpleName)
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Bina intent untuk membuka aplikasi utama IMRAN AI atau membawanya ke hadapan tanpa
     * menukar mod kepada pembantu suara.
     */
    fun buildMainAppIntent(context: Context): Intent {
        return Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_MAIN
            addCategory(Intent.CATEGORY_LAUNCHER)
            putExtra(MainActivity.EXTRA_OPEN_ASSISTANT, false)
            putExtra(EXTRA_FROM_APP_TILE, true)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_SINGLE_TOP or
                Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
        }
    }

    /**
     * Buka dialog rasmi Android Default Digital Assistant (RoleManager) dengan sandaran selamat
     * ke halaman Tetapan Input Suara / Default Apps bagi Xiaomi MIUI / HyperOS.
     */
    fun launchDefaultAssistantSettings(activity: Activity) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                val roleManager = activity.getSystemService(RoleManager::class.java)
                if (roleManager != null && roleManager.isRoleAvailable(RoleManager.ROLE_ASSISTANT)) {
                    @Suppress("DEPRECATION")
                    activity.startActivityForResult(
                        roleManager.createRequestRoleIntent(RoleManager.ROLE_ASSISTANT),
                        REQ_ROLE_ASSISTANT
                    )
                    return
                }
            } catch (_: Exception) {
                // Teruskan ke tetapan sistem jika ROM menyekat dialog RoleManager
            }
        }

        try {
            activity.startActivity(Intent(Settings.ACTION_VOICE_INPUT_SETTINGS))
        } catch (_: Exception) {
            try {
                activity.startActivity(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS))
            } catch (_: Exception) {
                try {
                    activity.startActivity(Intent(Settings.ACTION_SETTINGS))
                } catch (_: Exception) {
                    // tiada pengendali tetapan tersedia
                }
            }
        }
    }

    /**
     * Minta SystemUI mengemas kini paparan kedua-dua togol Quick Settings dengan segera.
     */
    fun refreshQuickSettingsTiles(context: Context) {
        try {
            TileService.requestListeningState(
                context,
                ComponentName(context, ImranAppTileService::class.java)
            )
            TileService.requestListeningState(
                context,
                ComponentName(context, ImranAssistantTileService::class.java)
            )
        } catch (_: Exception) {
            // abaikan jika SystemUI belum mengikat perkhidmatan tile
        }
    }
}
