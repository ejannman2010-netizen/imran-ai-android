package com.imranai.assistant

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.util.DisplayMetrics
import android.view.WindowManager

/**
 * Perkhidmatan latar depan rasmi Android 10-14 (foregroundServiceType="mediaProjection")
 * untuk Kongsi Skrin masa nyata bersama tetingkap terapung IMRAN AI.
 */
class ScreenShareService : Service() {

    companion object {
        const val ACTION_START = "com.imranai.assistant.action.START_SCREEN_SHARE"
        const val ACTION_STOP = "com.imranai.assistant.action.STOP_SCREEN_SHARE"
        const val EXTRA_RESULT_CODE = "extra_result_code"
        const val EXTRA_RESULT_DATA = "extra_result_data"

        private const val CHANNEL_ID = "imran_screen_share_channel"
        private const val NOTIF_ID = 4107
    }

    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var captureThread: HandlerThread? = null
    private var captureHandler: Handler? = null
    private var lastFrameEmitMs = 0L
    private var announcedFirstFrame = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopProjectionAndSelf()
                return START_NOT_STICKY
            }
            ACTION_START -> {
                val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, -999)
                val resultData: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(EXTRA_RESULT_DATA)
                }

                if (resultCode == -999 || resultData == null) {
                    LiveVisualHub.updateScreenShareState(false, null, "Kebenaran kongsi skrin tidak lengkap.")
                    stopSelf()
                    return START_NOT_STICKY
                }

                startForegroundSafe()
                beginMediaProjection(resultCode, resultData)
            }
        }
        return START_NOT_STICKY
    }

    private fun startForegroundSafe() {
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIF_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            )
        } else {
            startForeground(NOTIF_ID, notification)
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java) ?: return
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Kongsi Skrin IMRAN AI",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Aktif semasa IMRAN AI berkongsi dan menerangkan skrin anda."
                setShowBadge(false)
            }
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        val stopIntent = Intent(this, ScreenShareService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPending = PendingIntent.getService(
            this,
            101,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val openIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val openPending = PendingIntent.getActivity(
            this,
            102,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("IMRAN AI · Kongsi Skrin Aktif")
            .setContentText("Ketik 'Henti' untuk tamatkan kongsi skrin.")
            .setContentIntent(openPending)
            .addAction(Notification.Action.Builder(null, "Henti", stopPending).build())
            .setOngoing(true)
            .build()
    }

    private fun beginMediaProjection(resultCode: Int, resultData: Intent) {
        releaseProjectionResources()
        announcedFirstFrame = false

        val thread = HandlerThread("ImranScreenShareThread").apply { start() }
        captureThread = thread
        val handler = Handler(thread.looper)
        captureHandler = handler

        val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val projection = try {
            mgr.getMediaProjection(resultCode, resultData)
        } catch (e: Exception) {
            LiveVisualHub.updateScreenShareState(
                false,
                null,
                "Gagal mulakan kongsi skrin: ${e.message ?: "akses disekat sistem"}"
            )
            stopSelf()
            return
        }

        if (projection == null) {
            LiveVisualHub.updateScreenShareState(false, null, "Kongsi skrin dibatalkan oleh sistem.")
            stopSelf()
            return
        }

        mediaProjection = projection
        projection.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() {
                stopProjectionAndSelf()
            }
        }, handler)

        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION")
        val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val bounds = wm.maximumWindowMetrics.bounds
            metrics.widthPixels = bounds.width()
            metrics.heightPixels = bounds.height()
            metrics.densityDpi = resources.displayMetrics.densityDpi
        } else {
            @Suppress("DEPRECATION")
            wm.defaultDisplay.getRealMetrics(metrics)
        }

        val srcW = metrics.widthPixels.coerceAtLeast(720)
        val srcH = metrics.heightPixels.coerceAtLeast(1280)
        val targetW = 720
        val targetH = ((srcH.toFloat() / srcW.toFloat()) * targetW).toInt().coerceAtLeast(720)
        val densityDpi = metrics.densityDpi.coerceAtLeast(160)

        val reader = ImageReader.newInstance(targetW, targetH, PixelFormat.RGBA_8888, 2)
        imageReader = reader

        reader.setOnImageAvailableListener({ ir ->
            val now = System.currentTimeMillis()
            if (announcedFirstFrame && now - lastFrameEmitMs < 850L) {
                val skip = ir.acquireLatestImage()
                skip?.close()
                return@setOnImageAvailableListener
            }
            val bitmap = extractBitmap(ir, targetW, targetH) ?: return@setOnImageAvailableListener
            lastFrameEmitMs = now
            if (!announcedFirstFrame) {
                announcedFirstFrame = true
                LiveVisualHub.updateScreenShareState(true, bitmap, "Kongsi skrin aktif")
            } else {
                LiveVisualHub.publishScreenFrame(bitmap)
            }
        }, handler)

        virtualDisplay = projection.createVirtualDisplay(
            "ImranAiScreenShare",
            targetW,
            targetH,
            densityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            reader.surface,
            null,
            handler
        )

        LiveVisualHub.screenCaptureProvider = {
            LiveVisualHub.latestScreenFrame
        }
        LiveVisualHub.stopScreenShareCallback = {
            stopProjectionAndSelf()
        }
        LiveVisualHub.updateScreenShareState(true, LiveVisualHub.latestScreenFrame, "Kongsi skrin aktif · Mengambil paparan...")
    }

    private fun extractBitmap(reader: ImageReader, width: Int, height: Int): Bitmap? {
        val image = try {
            reader.acquireLatestImage()
        } catch (_: Exception) {
            null
        } ?: return null

        return try {
            val plane = image.planes[0]
            val buffer = plane.buffer
            val pixelStride = plane.pixelStride
            val rowStride = plane.rowStride
            val rowPadding = rowStride - pixelStride * width
            val fullWidth = width + (rowPadding / pixelStride)
            val fullBmp = Bitmap.createBitmap(fullWidth, height, Bitmap.Config.ARGB_8888)
            fullBmp.copyPixelsFromBuffer(buffer)
            if (fullWidth == width) {
                fullBmp
            } else {
                val cropped = Bitmap.createBitmap(fullBmp, 0, 0, width, height)
                fullBmp.recycle()
                cropped
            }
        } catch (_: Exception) {
            null
        } finally {
            image.close()
        }
    }

    private fun releaseProjectionResources() {
        LiveVisualHub.screenCaptureProvider = null
        LiveVisualHub.stopScreenShareCallback = null
        try {
            virtualDisplay?.release()
        } catch (_: Exception) {
        }
        virtualDisplay = null
        try {
            imageReader?.close()
        } catch (_: Exception) {
        }
        imageReader = null
        try {
            mediaProjection?.stop()
        } catch (_: Exception) {
        }
        mediaProjection = null
        try {
            captureThread?.quitSafely()
        } catch (_: Exception) {
        }
        captureThread = null
        captureHandler = null
    }

    private fun stopProjectionAndSelf() {
        releaseProjectionResources()
        LiveVisualHub.updateScreenShareState(false, null, "Kongsi skrin dihentikan")
        try {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } catch (_: Exception) {
        }
        stopSelf()
    }

    override fun onDestroy() {
        releaseProjectionResources()
        LiveVisualHub.updateScreenShareState(false, null, null)
        super.onDestroy()
    }
}
