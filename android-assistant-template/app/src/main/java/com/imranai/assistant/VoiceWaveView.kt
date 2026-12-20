package com.imranai.assistant

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.view.View
import android.view.animation.LinearInterpolator
import kotlin.math.abs
import kotlin.math.sin

/**
 * Penunjuk gelombang suara berwarna-warni di dalam tetingkap pembantu terapung.
 */
class VoiceWaveView(context: Context) : View(context) {

    private val barColors = intArrayOf(
        Color.parseColor("#00E5FF"),
        Color.parseColor("#10B981"),
        Color.parseColor("#3B82F6"),
        Color.parseColor("#8B5CF6"),
        Color.parseColor("#EC4899"),
        Color.parseColor("#F59E0B"),
        Color.parseColor("#10B981")
    )

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }
    private val rect = RectF()

    private var phase = 0f
    private var level = 0.15f
    private var targetLevel = 0.15f
    private var state: EdgeGlowView.GlowState = EdgeGlowView.GlowState.IDLE

    private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
        duration = 1200L
        repeatCount = ValueAnimator.INFINITE
        interpolator = LinearInterpolator()
        addUpdateListener {
            phase += when (state) {
                EdgeGlowView.GlowState.IDLE -> 0.08f
                EdgeGlowView.GlowState.LISTENING -> 0.22f
                EdgeGlowView.GlowState.THINKING -> 0.28f
                EdgeGlowView.GlowState.SPEAKING -> 0.26f
            }
            level += (targetLevel - level) * 0.3f
            if (state == EdgeGlowView.GlowState.LISTENING) {
                targetLevel = (targetLevel * 0.90f).coerceAtLeast(0.22f)
            }
            invalidate()
        }
    }

    fun setState(newState: EdgeGlowView.GlowState) {
        state = newState
        targetLevel = when (newState) {
            EdgeGlowView.GlowState.IDLE -> 0.16f
            EdgeGlowView.GlowState.LISTENING -> 0.42f
            EdgeGlowView.GlowState.THINKING -> 0.55f
            EdgeGlowView.GlowState.SPEAKING -> 0.85f
        }
    }

    fun setAudioLevel(normalized: Float) {
        targetLevel = normalized.coerceIn(0.18f, 1f)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        if (!animator.isStarted) animator.start()
    }

    override fun onDetachedFromWindow() {
        animator.cancel()
        super.onDetachedFromWindow()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val count = barColors.size
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        val slotW = w / count
        val barW = slotW * 0.46f
        val cy = h / 2f

        for (i in 0 until count) {
            val offset = i * 0.75f
            val wave = abs(sin((phase + offset).toDouble())).toFloat()
            val dynamicHeight = when (state) {
                EdgeGlowView.GlowState.IDLE -> h * (0.20f + wave * 0.18f)
                EdgeGlowView.GlowState.LISTENING -> h * (0.24f + wave * level * 0.74f)
                EdgeGlowView.GlowState.THINKING -> h * (0.22f + wave * 0.56f)
                EdgeGlowView.GlowState.SPEAKING -> h * (0.28f + wave * 0.68f)
            }.coerceIn(h * 0.16f, h * 0.94f)

            val cx = slotW * i + slotW / 2f
            paint.color = barColors[i]
            rect.set(cx - barW / 2f, cy - dynamicHeight / 2f, cx + barW / 2f, cy + dynamicHeight / 2f)
            canvas.drawRoundRect(rect, barW / 2f, barW / 2f, paint)
        }
    }
}
