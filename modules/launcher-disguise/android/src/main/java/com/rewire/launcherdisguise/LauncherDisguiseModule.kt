package com.rewire.launcherdisguise

import android.content.ComponentName
import android.content.pm.PackageManager
import android.os.Build
import android.view.WindowManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LauncherDisguiseModule : Module() {
  companion object {
    private val ALIAS_NAMES = listOf(
      "Rewire", "CloudSun", "Calculator", "FileText", "Calendar", "BookOpen",
      "Briefcase", "Compass", "Coffee", "Music", "Heart", "Folder", "ShieldCheck"
    )
  }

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

    AsyncFunction("setAppIcon") { iconName: String ->
      setLauncherAlias(iconName)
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

  private fun setLauncherAlias(iconName: String): Boolean {
    if (!ALIAS_NAMES.contains(iconName)) return false
    val context = appContext.reactContext?.applicationContext ?: return false
    val pm = context.packageManager
    val packageName = context.packageName
    val targetComponent = ComponentName(packageName, "$packageName.Launcher$iconName")

    // Confirm the alias exists in this APK before disabling any active entry.
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.getActivityInfo(
          targetComponent,
          PackageManager.ComponentInfoFlags.of(PackageManager.MATCH_DISABLED_COMPONENTS.toLong())
        )
      } else {
        @Suppress("DEPRECATION")
        pm.getActivityInfo(targetComponent, PackageManager.MATCH_DISABLED_COMPONENTS)
      }
    } catch (_: Exception) {
      return false
    }

    val isAlreadyTarget = isAliasActive(pm, targetComponent, iconName == "Rewire")
    val othersActive = ALIAS_NAMES.filter { it != iconName }.filter { name ->
      isAliasActive(pm, ComponentName(packageName, "$packageName.Launcher$name"), name == "Rewire")
    }
    if (isAlreadyTarget && othersActive.isEmpty()) return true

    // Enable the new alias first so the app always has at least one launcher entry.
    if (!isAlreadyTarget) {
      pm.setComponentEnabledSetting(
        targetComponent,
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
        PackageManager.DONT_KILL_APP
      )
    }
    for (name in othersActive) {
      pm.setComponentEnabledSetting(
        ComponentName(packageName, "$packageName.Launcher$name"),
        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
        PackageManager.DONT_KILL_APP
      )
    }
    return true
  }

  private fun isAliasActive(pm: PackageManager, component: ComponentName, enabledByDefault: Boolean): Boolean {
    val state = pm.getComponentEnabledSetting(component)
    return state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED ||
      (enabledByDefault && state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT)
  }
}
