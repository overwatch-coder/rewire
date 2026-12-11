package com.rewire.launcherdisguise

import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Color
import android.graphics.drawable.Icon
import android.os.Build
import android.view.WindowManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LauncherDisguiseModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LauncherDisguise")

    // Hides app content in the recents screen without blocking the user's own
    // screenshots where the platform allows it (Android 13+).
    Function("enablePrivacyShield") {
      shieldEnabled = true
      applyPrivacyShield()
    }

    OnActivityEntersForeground {
      if (shieldEnabled) applyPrivacyShield()
    }

    Function("requestPinShortcut") { label: String, iconName: String ->
      val context = appContext.reactContext?.applicationContext ?: return@Function false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false

      val manager = context.getSystemService(ShortcutManager::class.java)
        ?: return@Function false
      if (!manager.isRequestPinShortcutSupported) return@Function false
      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
        ?: return@Function false
      launchIntent.action = Intent.ACTION_MAIN
      launchIntent.addCategory(Intent.CATEGORY_LAUNCHER)

      val safeLabel = label.trim().take(25).ifEmpty { "Weather" }
      val shortcut = ShortcutInfo.Builder(context, "rewire-disguise")
        .setShortLabel(safeLabel)
        .setLongLabel(safeLabel)
        .setIcon(Icon.createWithBitmap(createIcon(iconName)))
        .setIntent(launchIntent)
        .build()
      manager.requestPinShortcut(shortcut, null)
    }
  }

  private var shieldEnabled = false

  private fun applyPrivacyShield() {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        activity.setRecentsScreenshotEnabled(false)
      } else {
        activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      }
    }
  }

  private fun createIcon(name: String): Bitmap {
    val size = 192
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      style = Paint.Style.STROKE
      strokeWidth = 7f
      strokeCap = Paint.Cap.ROUND
      strokeJoin = Paint.Join.ROUND
    }
    val factor = size / 96f
    canvas.save()
    canvas.scale(factor, factor)
    paint.style = Paint.Style.FILL
    paint.color = Color.rgb(124, 77, 255)
    canvas.drawRoundRect(RectF(2f, 2f, 94f, 94f), 25f, 25f, paint)
    paint.color = Color.WHITE
    paint.style = Paint.Style.STROKE

    when (name) {
      "CloudSun" -> {
        canvas.drawCircle(38f, 37f, 11f, paint)
        canvas.drawLine(38f, 18f, 38f, 21f, paint)
        canvas.drawLine(21f, 29f, 24f, 31f, paint)
        canvas.drawLine(52f, 29f, 55f, 27f, paint)
        canvas.drawLine(21f, 46f, 24f, 44f, paint)
        val cloud = Path().apply { moveTo(28f, 69f); cubicTo(19f, 69f, 17f, 57f, 24f, 52f); cubicTo(27f, 46f, 36f, 47f, 40f, 52f); cubicTo(47f, 47f, 58f, 51f, 58f, 60f); cubicTo(69f, 62f, 68f, 71f, 58f, 71f); close() }
        canvas.drawPath(cloud, paint)
      }
      "Calculator" -> {
        canvas.drawRoundRect(RectF(30f, 18f, 66f, 78f), 5f, 5f, paint)
        canvas.drawLine(38f, 32f, 58f, 32f, paint)
        listOf(40f, 50f, 60f).forEach { y -> listOf(40f, 56f).forEach { x -> canvas.drawCircle(x, y, 2f, paint) } }
      }
      "FileText" -> {
        canvas.drawRoundRect(RectF(28f, 18f, 68f, 78f), 5f, 5f, paint)
        canvas.drawLine(38f, 38f, 58f, 38f, paint)
        canvas.drawLine(38f, 50f, 58f, 50f, paint)
        canvas.drawLine(38f, 62f, 54f, 62f, paint)
      }
      "Calendar" -> {
        canvas.drawRoundRect(RectF(24f, 28f, 72f, 72f), 6f, 6f, paint)
        canvas.drawLine(24f, 42f, 72f, 42f, paint)
        canvas.drawLine(37f, 22f, 37f, 34f, paint)
        canvas.drawLine(59f, 22f, 59f, 34f, paint)
        canvas.drawCircle(38f, 54f, 2f, paint)
        canvas.drawCircle(51f, 54f, 2f, paint)
      }
      "BookOpen" -> {
        val path = Path().apply { moveTo(48f, 76f); cubicTo(40f, 69f, 29f, 69f, 22f, 72f); lineTo(22f, 28f); cubicTo(34f, 24f, 42f, 28f, 48f, 35f); lineTo(48f, 76f); moveTo(48f, 76f); cubicTo(56f, 69f, 67f, 69f, 74f, 72f); lineTo(74f, 28f); cubicTo(62f, 24f, 54f, 28f, 48f, 35f) }
        canvas.drawPath(path, paint)
      }
      "Briefcase" -> {
        canvas.drawRoundRect(RectF(22f, 34f, 74f, 72f), 6f, 6f, paint)
        canvas.drawRoundRect(RectF(38f, 24f, 58f, 37f), 4f, 4f, paint)
        canvas.drawLine(22f, 48f, 74f, 48f, paint)
        canvas.drawLine(44f, 47f, 52f, 47f, paint)
      }
      "Compass" -> {
        canvas.drawCircle(48f, 48f, 27f, paint)
        val needle = Path().apply { moveTo(59f, 34f); lineTo(52f, 54f); lineTo(37f, 62f); lineTo(44f, 42f); close() }
        paint.style = Paint.Style.FILL
        canvas.drawPath(needle, paint)
      }
      "Coffee" -> {
        canvas.drawRoundRect(RectF(25f, 37f, 64f, 70f), 6f, 6f, paint)
        canvas.drawArc(RectF(58f, 42f, 76f, 64f), -90f, 180f, false, paint)
        canvas.drawLine(31f, 77f, 67f, 77f, paint)
        canvas.drawArc(RectF(35f, 18f, 45f, 32f), 180f, 170f, false, paint)
        canvas.drawArc(RectF(51f, 18f, 61f, 32f), 180f, 170f, false, paint)
      }
      "Music" -> {
        canvas.drawLine(59f, 24f, 59f, 62f, paint)
        canvas.drawLine(59f, 24f, 73f, 20f, paint)
        canvas.drawLine(73f, 20f, 73f, 56f, paint)
        canvas.drawCircle(51f, 66f, 9f, paint)
        canvas.drawCircle(65f, 60f, 9f, paint)
      }
      "Heart" -> {
        val heart = Path().apply { moveTo(48f, 72f); cubicTo(40f, 65f, 22f, 51f, 22f, 38f); cubicTo(22f, 23f, 42f, 20f, 48f, 34f); cubicTo(55f, 20f, 74f, 23f, 74f, 38f); cubicTo(74f, 51f, 56f, 65f, 48f, 72f) }
        canvas.drawPath(heart, paint)
      }
      "Folder" -> {
        val folder = Path().apply { moveTo(18f, 30f); lineTo(41f, 30f); lineTo(48f, 38f); lineTo(77f, 38f); lineTo(73f, 70f); lineTo(22f, 70f); close() }
        canvas.drawPath(folder, paint)
        canvas.drawLine(21f, 38f, 77f, 38f, paint)
      }
      "ShieldCheck" -> {
        val shield = Path().apply { moveTo(48f, 17f); lineTo(72f, 27f); lineTo(70f, 50f); cubicTo(68f, 63f, 58f, 72f, 48f, 79f); cubicTo(38f, 72f, 28f, 63f, 26f, 50f); lineTo(24f, 27f); close() }
        canvas.drawPath(shield, paint)
        canvas.drawLine(37f, 48f, 45f, 56f, paint)
        canvas.drawLine(45f, 56f, 60f, 39f, paint)
      }
      else -> canvas.drawCircle(48f, 48f, 24f, paint)
    }
    canvas.restore()
    return bitmap
  }
}
