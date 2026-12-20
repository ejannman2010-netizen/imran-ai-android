package com.imranai.assistant

import android.app.PendingIntent
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/**
 * TOGOL 1: IMRAN AI
 * TileService rasmi Android Quick Settings untuk membuka aplikasi utama IMRAN AI
 * atau membawanya ke hadapan jika sudah terbuka. Berasingan sepenuhnya daripada
 * togol Pembantu Digital.
 */
class ImranAppTileService : TileService() {

    companion object {
        private const val REQ_OPEN_APP_TILE = 5101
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
            openMainAppAndCollapse()
        }

        if (isLocked) {
            unlockAndRun(launchAction)
        } else {
            launchAction()
        }
    }

    private fun openMainAppAndCollapse() {
        val intent = AssistantLauncher.buildMainAppIntent(this)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val pendingIntent = PendingIntent.getActivity(
                this,
                REQ_OPEN_APP_TILE,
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
        tile.label = getString(R.string.qs_tile_app_label)
        tile.icon = Icon.createWithResource(this, R.drawable.ic_qs_imran_app)
        tile.state = Tile.STATE_INACTIVE
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.subtitle = getString(R.string.qs_tile_app_subtitle)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            tile.contentDescription = getString(R.string.qs_tile_app_content_desc)
        }
        tile.updateTile()
    }
}
