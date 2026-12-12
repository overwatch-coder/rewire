package com.rewire.ondeviceai

import android.app.ActivityManager
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.StatFs
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.GenerativeModel
import com.google.mlkit.genai.prompt.TextPart
import com.google.mlkit.genai.prompt.generateContentRequest
import kotlin.coroutines.coroutineContext
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.withContext
import java.util.concurrent.ConcurrentHashMap
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest

class OnDeviceAIModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
  private val replies = ConcurrentHashMap<String, Job>()
  private var nano: GenerativeModel? = null

  /** What Gemini Nano is doing on this phone. Looked up by prepareSystemModel. */
  @Volatile private var nanoStatus = "unsupported"

  private fun setNanoStatus(status: String) {
    if (status == nanoStatus) return
    nanoStatus = status
    sendEvent("onSystemModel", mapOf("status" to status))
  }

  private fun nanoModel(): GenerativeModel {
    return nano ?: Generation.getClient().also { nano = it }
  }

  private suspend fun lookUpNano() {
    if (Build.VERSION.SDK_INT < 26) return setNanoStatus("unsupported")
    try {
      when (nanoModel().checkStatus()) {
        FeatureStatus.AVAILABLE -> setNanoStatus("available")
        FeatureStatus.DOWNLOADABLE, FeatureStatus.DOWNLOADING -> {
          setNanoStatus("preparing")
          nanoModel().download().collect { status ->
            when (status) {
              is DownloadStatus.DownloadCompleted -> setNanoStatus("available")
              is DownloadStatus.DownloadFailed -> setNanoStatus("unsupported")
              else -> {}
            }
          }
        }
        else -> setNanoStatus("unsupported")
      }
    } catch (error: Throwable) {
      setNanoStatus("unsupported")
    }
  }

  override fun definition() = ModuleDefinition {
    Name("OnDeviceAI")
    Events("onText", "onSystemModel")

    Function("systemModelStatus") { nanoStatus }

    AsyncFunction("prepareSystemModel") Coroutine { ->
      withContext(Dispatchers.Default) { lookUpNano() }
      nanoStatus
    }

    AsyncFunction("reply") Coroutine { id: String, system: String, user: String, maxTokens: Int, temperature: Double ->
      if (nanoStatus != "available") throw UnavailableException()
      replies[id] = coroutineContext[Job]!!
      try {
        var text = ""
        // Gemini Nano has no separate instructions, so they go first.
        val request = generateContentRequest(TextPart("$system\n\n$user")) {
          this.temperature = temperature.toFloat()
          this.maxOutputTokens = maxTokens
        }
        nanoModel().generateContentStream(request).collect { chunk ->
          text += chunk.candidates.firstOrNull()?.text ?: ""
          sendEvent("onText", mapOf("id" to id, "text" to text))
        }
        if (text.isBlank()) throw UnavailableException()
        text
      } finally {
        replies.remove(id)
      }
    }

    Function("cancel") { id: String -> replies[id]?.cancel() }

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
