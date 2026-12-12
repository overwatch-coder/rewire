import CryptoKit
import ExpoModulesCore

public final class OnDeviceAIModule: Module {
  private let lock = NSLock()
  private var replies: [String: Task<String, Error>] = [:]

  public func definition() -> ModuleDefinition {
    Name("OnDeviceAI")
    Events("onText", "onSystemModel")

    Function("systemModelStatus") { () -> String in
      guard #available(iOS 26, *) else { return "unsupported" }
      return AppleModel.status
    }

    AsyncFunction("prepareSystemModel") { () -> String in
      guard #available(iOS 26, *) else { return "unsupported" }
      return AppleModel.status
    }

    AsyncFunction("reply") { (id: String, system: String, user: String, maxTokens: Int, temperature: Double) async throws -> String in
      guard #available(iOS 26, *) else { throw UnavailableException() }
      let task = Task {
        try await AppleModel.reply(system: system, user: user, maxTokens: maxTokens, temperature: temperature) { [weak self] text in
          self?.sendEvent("onText", ["id": id, "text": text])
        }
      }
      self.lock.withLock { self.replies[id] = task }
      defer { self.lock.withLock { _ = self.replies.removeValue(forKey: id) } }
      return try await task.value
    }

    Function("cancel") { (id: String) in
      self.lock.withLock { self.replies[id] }?.cancel()
    }

    Function("modelDirectory") { () throws -> String in
      let manager = FileManager.default
      var directory = try manager.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        .appendingPathComponent("models", isDirectory: true)
      try manager.createDirectory(at: directory, withIntermediateDirectories: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try directory.setResourceValues(values)
      return directory.absoluteString
    }

    Function("totalMemory") { () -> Double in
      Double(ProcessInfo.processInfo.physicalMemory)
    }

    Function("freeSpace") { () throws -> Double in
      let values = try URL(fileURLWithPath: NSHomeDirectory()).resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
      return Double(values.volumeAvailableCapacityForImportantUsage ?? 0)
    }

    AsyncFunction("append") { (from: URL, to: URL) async throws in
      let handle = try FileHandle(forWritingTo: to)
      defer { try? handle.close() }
      try handle.seekToEnd()
      try handle.write(contentsOf: Data(contentsOf: from))
    }

    AsyncFunction("sha256") { (url: URL) async throws -> String in
      let handle = try FileHandle(forReadingFrom: url)
      defer { try? handle.close() }
      var hasher = SHA256()
      while try autoreleasepool(invoking: {
        guard let data = try handle.read(upToCount: 4 << 20), !data.isEmpty else { return false }
        hasher.update(data: data)
        return true
      }) {}
      return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }
  }
}

private final class UnavailableException: Exception, @unchecked Sendable {
  override var reason: String { "There is no on-device model on this phone." }
}
