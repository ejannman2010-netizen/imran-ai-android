package com.imranai.assistant

import android.app.PendingIntent
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/**
 * TOGOL 2: IMRAN AI Assistant
 * TileService rasmi Android Quick Settings untuk mengaktifkan pengalaman pembantu digital suara
 * melalui VoiceInteractionService (jika telah ditetapkan sebagai Pembantu Digital Lalai),
 * atau melancarkan tetingkap Voice Assistant pantas beserta pilihan tetapan rasmi Android.
 */
class ImranAssistantTileService : TileService() {

    companion object {
        private const val REQ_OPEN_ASSISTANT_TILE = 5201
    }

    override fun onTileAdded() {
        super.onTileAdded()
        syncTileUi()
    }

    override fun onStartListening() {
        super.onStartListening()
        syncTileUi()
    }

    override fun onClick() {
        super.onClick()
        syncTileUi()

        val launchAction = {
            openDigitalAssistantAndCollapse()
        }

        if (isLocked) {
            unlockAndRun(launchAction)
        } else {
            launchAction()
        }
    }

    private fun openDigitalAssistantAndCollapse() {
        val intent = Intent(this, ImranAssistantTriggerActivity::class.java).apply {
            action = ImranAssistantTriggerActivity.ACTION_TRIGGER_FROM_QS
            putExtra(AssistantLauncher.EXTRA_FROM_ASSISTANT_TILE, true)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val pendingIntent = PendingIntent.getActivity(
                this,
                REQ_OPEN_ASSISTANT_TILE,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            startActivityAndCollapse(pendingIntent)
        } else {
            @Suppress("DEPRECATION")
            startActivityAndCollapse(intent)
        }
    }

    private fun syncTileUi() {
        val tile = qsTile ?: return
        val isDefault = AssistantLauncher.isImranDefaultAssistant(this)
        tile.label = getString(R.string.qs_tile_assistant_label)
        tile.icon = Icon.createWithResource(this, R.drawable.ic_qs_imran_assistant)
        tile.state = if (isDefault) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.subtitle = if (isDefault) {
                getString(R.string.qs_tile_assistant_active)
            } else {
                getString(R.string.qs_tile_assistant_setup)
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            tile.contentDescription = if (isDefault) {
                getString(R.string.qs_tile_assistant_desc_active)
            } else {
                getString(R.string.qs_tile_assistant_desc_setup)
            }
        }
        tile.updateTile()
    }
}
