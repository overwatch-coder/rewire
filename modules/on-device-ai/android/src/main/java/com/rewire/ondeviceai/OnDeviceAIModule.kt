package com.rewire.ondeviceai

import android.app.ActivityManager
import android.content.Context
import android.net.Uri
import android.os.StatFs
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest

class OnDeviceAIModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun noModel(): String = throw UnavailableException()

  override fun definition() = ModuleDefinition {
    Name("OnDeviceAI")
    Events("onText")

    Function("appleModelStatus") { "unsupported" }

    AsyncFunction("reply") { _: String, _: String, _: String, _: Int, _: Double ->
      noModel()
    }

    Function("cancel") { _: String -> }

    Function("modelDirectory") {
      // expo-file-system can only write here or to the cache. Neither is backed up.
      val directory = File(context.filesDir, "models")
      directory.mkdirs()
      Uri.fromFile(directory).toString()
    }

    Function("totalMemory") {
      val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
      val memory = ActivityManager.MemoryInfo().also(manager::getMemoryInfo)
      memory.totalMem.toDouble()
    }

    Function("freeSpace") {
      StatFs(context.filesDir.path).availableBytes.toDouble()
    }

    AsyncFunction("append") Coroutine { from: String, to: String ->
      withContext(Dispatchers.IO) {
        FileOutputStream(fileAt(to), true).use { output ->
          fileAt(from).inputStream().use { it.copyTo(output) }
        }
        Unit
      }
    }

    AsyncFunction("sha256") Coroutine { uri: String ->
      withContext(Dispatchers.IO) {
        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(1 shl 20)
        fileAt(uri).inputStream().use { input ->
          while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            digest.update(buffer, 0, count)
          }
        }
        digest.digest().joinToString("") { "%02x".format(it) }
      }
    }
  }
}

private fun fileAt(uri: String) = File(requireNotNull(Uri.parse(uri).path))

private class UnavailableException : CodedException("There is no on-device model on this phone.")
