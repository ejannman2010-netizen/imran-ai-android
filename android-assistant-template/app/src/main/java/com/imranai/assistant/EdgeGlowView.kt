package com.imranai.assistant

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.SweepGradient
import android.os.Build
import android.view.RoundedCorner
import android.view.View
import android.view.animation.LinearInterpolator
import kotlin.math.sin

/**
 * Animasi cahaya neon warna-warni di sekeliling hujung skrin telefon
 * apabila tetingkap IMRAN AI muncul sebagai Default Digital Assistant.
 *
 * Menggunakan SweepGradient & lapisan stroke berakselerasi perkakasan (GPU)
 * supaya lancar 60-120fps pada Xiaomi 11T Android 14 tanpa membebankan bateri.
 */
class EdgeGlowView(context: Context) : View(context) {

    enum class GlowState {
        IDLE,
        LISTENING,
        THINKING,
        SPEAKING
    }

    private val glowColors = intArrayOf(
        Color.parseColor("#00E5FF"), // Cyan neon
        Color.parseColor("#10B981"), // Zamrud IMRAN
        Color.parseColor("#3B82F6"), // Biru terang
        Color.parseColor("#8B5CF6"), // Ungu elektrik
        Color.parseColor("#EC4899"), // Merah jambu neon
        Color.parseColor("#F59E0B"), // Ambar hangat
        Color.parseColor("#00E5FF")  // Tutup pusingan lancar
    )

    private val glowPositions = floatArrayOf(
        0.0f, 0.16f, 0.34f, 0.52f, 0.70f, 0.86f, 1.0f
    )

    private var shader: SweepGradient? = null
    private val shaderMatrix = Matrix()
    private val rect = RectF()
    private val glowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    private var rotationAngle = 0f
    private var pulsePhase = 0f
    private var audioLevel = 0f
    private var targetAudioLevel = 0f
    private var cornerRadiusPx = dp(34f)
    private var glowState: GlowState = GlowState.IDLE

    private val density = context.resources.displayMetrics.density
    private fun dp(v: Float): Float = v * density

    private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
        duration = 1600L
        repeatCount = ValueAnimator.INFINITE
        interpolator = LinearInterpolator()
        addUpdateListener {
            val speed = when (glowState) {
                GlowState.IDLE -> 1.8f
                GlowState.LISTENING -> 3.8f + audioLevel * 3.0f
                GlowState.THINKING -> 5.8f
                GlowState.SPEAKING -> 4.6f
            }
            rotationAngle = (rotationAngle + speed) % 360f
            pulsePhase += when (glowState) {
                GlowState.IDLE -> 0.045f
                GlowState.LISTENING -> 0.11f
                GlowState.THINKING -> 0.16f
                GlowState.SPEAKING -> 0.19f
            }
            // Melicinkan tindak balas aras suara mikrofon
            audioLevel += (targetAudioLevel - audioLevel) * 0.25f
            targetAudioLevel *= 0.90f
            invalidate()
        }
    }

    init {
        isClickable = false
        isFocusable = false
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
        setLayerType(LAYER_TYPE_HARDWARE, null)
    }

    fun setGlowState(state: GlowState) {
        glowState = state
        invalidate()
    }

    fun setAudioLevel(normalizedLevel: Float) {
        targetAudioLevel = normalizedLevel.coerceIn(0f, 1f)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            post {
                val insets = rootWindowInsets
                val topLeft = insets?.getRoundedCorner(RoundedCorner.POSITION_TOP_LEFT)?.radius
                if (topLeft != null && topLeft > 0) {
                    cornerRadiusPx = topLeft.toFloat()
                    invalidate()
                }
            }
        }
        if (!animator.isStarted) {
            animator.start()
        }
    }

    override fun onDetachedFromWindow() {
        animator.cancel()
        super.onDetachedFromWindow()
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w > 0 && h > 0) {
            shader = SweepGradient(w / 2f, h / 2f, glowColors, glowPositions)
        }
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        val currentShader = shader ?: return

        shaderMatrix.setRotate(rotationAngle, w / 2f, h / 2f)
        currentShader.setLocalMatrix(shaderMatrix)
        glowPaint.shader = currentShader

        val wave = (sin(pulsePhase.toDouble()).toFloat() + 1f) * 0.5f
        val intensityBoost = when (glowState) {
            GlowState.IDLE -> 0.65f + wave * 0.20f
            GlowState.LISTENING -> 0.85f + audioLevel * 0.65f + wave * 0.15f
            GlowState.THINKING -> 0.90f + wave * 0.35f
            GlowState.SPEAKING -> 0.88f + wave * 0.48f
        }

        // 5 lapisan cahaya konsentrik dari aura lembut luar hingga garisan neon tajam di tepi
        val widths = floatArrayOf(46f, 28f, 16f, 9f, 4f)
        val alphas = floatArrayOf(0.14f, 0.24f, 0.38f, 0.62f, 0.96f)

        for (i in widths.indices) {
            val stroke = dp(widths[i] * (0.85f + intensityBoost * 0.25f))
            val alphaInt = (alphas[i] * intensityBoost.coerceAtMost(1.25f) * 255f)
                .toInt()
                .coerceIn(0, 255)
            glowPaint.strokeWidth = stroke
            glowPaint.alpha = alphaInt

            val inset = dp(2f)
            rect.set(inset, inset, w - inset, h - inset)
            canvas.drawRoundRect(rect, cornerRadiusPx, cornerRadiusPx, glowPaint)
        }
    }
}
