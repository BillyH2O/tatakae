package expo.modules.tatakaeblocking

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.os.Build
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.animation.AccelerateDecelerateInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat

/**
 * Full-screen "sealed" cover drawn over a restricted app (SYSTEM_ALERT_WINDOW), painted like the
 * game: the training-camp art under a night veil, the crystal, the app's faces and the active
 * theme's colors (sent by JS with the texts). "Return" sends the user to the home screen.
 * Must be used on the main thread.
 */
class OverlayController(private val context: Context) {
  private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private var root: View? = null
  private var remaining: TextView? = null
  private var drift: ObjectAnimator? = null

  fun canDraw(): Boolean = Settings.canDrawOverlays(context)

  val isShowing: Boolean
    get() = root != null

  fun show(until: Long?, now: Long) {
    if (!canDraw()) return
    if (root == null) attach()
    val text = remainingText(until, now)
    remaining?.text = text
    remaining?.visibility = if (text.isEmpty()) View.GONE else View.VISIBLE
  }

  fun hide() {
    drift?.cancel()
    drift = null
    val view = root ?: return
    try {
      windowManager.removeView(view)
    } catch (error: Exception) {
      // Already detached.
    }
    root = null
    remaining = null
  }

  private fun remainingText(until: Long?, now: Long): String {
    if (until == null) return ""
    if (until <= now) return ""
    val time = java.text.DateFormat.getTimeInstance(java.text.DateFormat.SHORT).format(java.util.Date(until))
    return BlockerStore.string(context, "shieldRemaining", "The seal lifts at {time}.").replace("{time}", time)
  }

  /** Active theme colors; the fallbacks are the default (Kingdom) palette. */
  private inner class Paint {
    val bg = color("shieldBg", "#061722")
    val surface = color("shieldSurface", "#102633")
    val border = color("shieldBorder", "#304654")
    val text = color("shieldText", "#F5F1E8")
    val muted = color("shieldMuted", "#B7C4CF")
    val accent = color("shieldAccent", "#31B7EF")
    val accentBright = color("shieldAccentBright", "#83DCFF")
    val trim = color("shieldTrim", "#EFD5A1")
    val detail = color("shieldDetail", "#EAB65F")

    private fun color(key: String, fallback: String): Int =
      try {
        Color.parseColor(BlockerStore.string(context, key, fallback))
      } catch (error: Exception) {
        Color.parseColor(fallback)
      }
  }

  private fun face(id: Int, fallback: Typeface): Typeface =
    try {
      ResourcesCompat.getFont(context, id) ?: fallback
    } catch (error: Exception) {
      fallback
    }

  private fun attach() {
    val dp = context.resources.displayMetrics.density
    fun px(value: Float) = (value * dp).toInt()
    val paint = Paint()
    val title = face(R.font.tatakae_cormorant, Typeface.SERIF)
    val body = face(R.font.tatakae_source_sans, Typeface.SANS_SERIF)
    val button = face(R.font.tatakae_cinzel, Typeface.SERIF)

    val frame = FrameLayout(context).apply {
      setBackgroundColor(paint.bg)
      isClickable = true // swallow touches meant for the app underneath
    }
    val match = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)

    // The training camp, readable at the top and sinking into the night where the copy sits.
    frame.addView(
      ImageView(context).apply {
        setImageResource(R.drawable.tatakae_shield_art)
        scaleType = ImageView.ScaleType.CENTER_CROP
      },
      match,
    )
    frame.addView(
      View(context).apply {
        background = GradientDrawable(
          GradientDrawable.Orientation.TOP_BOTTOM,
          intArrayOf(alpha(paint.bg, 0.2f), alpha(paint.bg, 0.45f), alpha(paint.bg, 0.9f), paint.bg, paint.bg),
        )
      },
      match,
    )

    val content = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL or Gravity.BOTTOM
      setPadding(px(28f), px(48f), px(28f), px(56f))
      clipChildren = false
      clipToPadding = false
    }
    frame.addView(content, match)

    // Crystal on a soft halo of the theme accent, gently floating.
    val emblem = FrameLayout(context).apply { clipChildren = false }
    emblem.addView(
      View(context).apply {
        background = GradientDrawable().apply {
          gradientType = GradientDrawable.RADIAL_GRADIENT
          gradientRadius = 80f * dp
          colors = intArrayOf(alpha(paint.accentBright, 0.42f), alpha(paint.accent, 0.14f), Color.TRANSPARENT)
        }
      },
      FrameLayout.LayoutParams(px(170f), px(170f), Gravity.CENTER),
    )
    val crystal = ImageView(context).apply {
      setImageResource(R.drawable.tatakae_shield_crystal)
      scaleType = ImageView.ScaleType.FIT_CENTER
    }
    emblem.addView(crystal, FrameLayout.LayoutParams(px(96f), px(96f), Gravity.CENTER))
    content.addView(emblem, LinearLayout.LayoutParams(px(170f), px(150f)))

    content.addView(ornament(paint.trim, dp), LinearLayout.LayoutParams(px(120f), px(12f)).apply { bottomMargin = px(10f) })

    content.addView(
      label(BlockerStore.string(context, "shieldTitle", "The gate is sealed"), 34f, paint.text, title).apply {
        setShadowLayer(14f * dp, 0f, 0f, alpha(paint.accent, 0.55f))
        setLineSpacing(0f, 1.05f)
      },
    )
    content.addView(
      label(BlockerStore.string(context, "shieldBody", "Hold the line, hero. Your trial is not over."), 16f, paint.muted, body).apply {
        setLineSpacing(0f, 1.2f)
        setPadding(0, px(6f), 0, 0)
      },
    )

    // When the gate opens: a small plate trimmed in the theme's detail color.
    val remainingView = label("", 15f, paint.detail, body).apply {
      background = GradientDrawable().apply {
        cornerRadius = 999f
        setColor(alpha(paint.surface, 0.82f))
        setStroke(px(1f), alpha(paint.detail, 0.55f))
      }
      setPadding(px(16f), px(7f), px(16f), px(7f))
      visibility = View.GONE
    }
    content.addView(
      remainingView,
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = px(18f) },
    )

    val footer = BlockerStore.string(context, "shieldFooter", "")
    if (footer.isNotEmpty()) {
      content.addView(label(footer, 14f, alpha(paint.muted, 0.8f), body).apply { setPadding(0, px(14f), 0, 0) })
    }

    content.addView(
      gameButton(BlockerStore.string(context, "shieldReturn", "Back to my quest"), paint, button, dp),
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, px(56f)).apply { topMargin = px(32f) },
    )

    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
      type,
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT,
    )
    try {
      windowManager.addView(frame, params)
      root = frame
      remaining = remainingView
      content.alpha = 0f
      content.animate().alpha(1f).setDuration(260).start()
      drift = ObjectAnimator.ofFloat(crystal, View.TRANSLATION_Y, -4f * dp, 4f * dp).apply {
        duration = 2200
        repeatMode = ValueAnimator.REVERSE
        repeatCount = ValueAnimator.INFINITE
        interpolator = AccelerateDecelerateInterpolator()
        start()
      }
    } catch (error: Exception) {
      BlockerStore.appendError(context, null, "overlay: ${error.message}")
    }
  }

  private fun label(value: String, size: Float, color: Int, face: Typeface) = TextView(context).apply {
    text = value
    setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
    setTextColor(color)
    typeface = face
    gravity = Gravity.CENTER
  }

  /** Line — gem — line, the trim the game puts on its buttons and headings. */
  private fun ornament(color: Int, dp: Float): View {
    val row = FrameLayout(context)
    val line = { side: Int ->
      View(context).apply { setBackgroundColor(alpha(color, 0.7f)) }.also {
        row.addView(it, FrameLayout.LayoutParams((48 * dp).toInt(), (1 * dp).coerceAtLeast(1f).toInt(), Gravity.CENTER_VERTICAL or side))
      }
    }
    line(Gravity.START)
    line(Gravity.END)
    row.addView(gem(color, dp), FrameLayout.LayoutParams((7 * dp).toInt(), (7 * dp).toInt(), Gravity.CENTER))
    return row
  }

  private fun gem(color: Int, dp: Float) = View(context).apply {
    background = GradientDrawable().apply {
      setColor(color)
      setStroke((1 * dp).toInt().coerceAtLeast(1), Color.argb(150, 255, 255, 255))
    }
    rotation = 45f
    elevation = 2 * dp
  }

  /** The app's game button: vivid accent fill lit from above, trim frame, inner line, gems on the edges. */
  private fun gameButton(value: String, paint: Paint, face: Typeface, dp: Float): View {
    val radius = 6 * dp
    val fill = GradientDrawable(
      GradientDrawable.Orientation.TOP_BOTTOM,
      intArrayOf(mix(paint.accent, Color.WHITE, 0.42f), paint.accent, mix(paint.accent, Color.BLACK, 0.32f)),
    ).apply {
      cornerRadius = radius
      setStroke((1 * dp).toInt().coerceAtLeast(1), paint.trim)
    }
    val inner = GradientDrawable().apply {
      cornerRadius = radius - 2 * dp
      setColor(Color.TRANSPARENT)
      setStroke((1 * dp).toInt().coerceAtLeast(1), Color.argb(90, 255, 255, 255))
    }
    val inset = (3 * dp).toInt()
    val frame = FrameLayout(context).apply {
      background = LayerDrawable(arrayOf<Drawable>(fill, inner)).apply { setLayerInset(1, inset, inset, inset, inset) }
      clipChildren = false
      isClickable = true
      elevation = 6 * dp
      outlineSpotShadowColorCompat(paint.accent)
      setOnClickListener { goHome() }
      setOnTouchListener { view, event ->
        when (event.action) {
          MotionEvent.ACTION_DOWN -> view.animate().scaleX(0.985f).scaleY(0.985f).alpha(0.88f).setDuration(90).start()
          MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> view.animate().scaleX(1f).scaleY(1f).alpha(1f).setDuration(120).start()
        }
        false
      }
    }
    frame.addView(
      label(value.uppercase(), 16f, Color.WHITE, face).apply {
        letterSpacing = 0.08f
        setShadowLayer(6 * dp, 0f, 1 * dp, alpha(mix(paint.accent, Color.BLACK, 0.6f), 0.9f))
      },
      FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER),
    )
    val gemSize = (8 * dp).toInt()
    frame.addView(gem(paint.trim, dp).apply { translationY = -gemSize / 2f }, FrameLayout.LayoutParams(gemSize, gemSize, Gravity.TOP or Gravity.CENTER_HORIZONTAL))
    frame.addView(gem(paint.trim, dp).apply { translationY = gemSize / 2f }, FrameLayout.LayoutParams(gemSize, gemSize, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL))
    return frame
  }

  private fun View.outlineSpotShadowColorCompat(color: Int) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      outlineSpotShadowColor = color
      outlineAmbientShadowColor = color
    }
  }

  private fun alpha(color: Int, amount: Float): Int =
    Color.argb((amount * 255).toInt().coerceIn(0, 255), Color.red(color), Color.green(color), Color.blue(color))

  private fun mix(from: Int, to: Int, amount: Float): Int {
    fun channel(a: Int, b: Int) = (a + (b - a) * amount).toInt().coerceIn(0, 255)
    return Color.rgb(channel(Color.red(from), Color.red(to)), channel(Color.green(from), Color.green(to)), channel(Color.blue(from), Color.blue(to)))
  }

  private fun goHome() {
    val home = Intent(Intent.ACTION_MAIN).apply {
      addCategory(Intent.CATEGORY_HOME)
      flags = Intent.FLAG_ACTIVITY_NEW_TASK
    }
    try {
      context.startActivity(home)
    } catch (error: Exception) {
      BlockerStore.appendError(context, null, "home: ${error.message}")
    }
    hide()
  }
}
