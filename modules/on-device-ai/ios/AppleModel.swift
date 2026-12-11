import FoundationModels

/// Apple's language model, which runs entirely on the phone.
@available(iOS 26, *)
enum AppleModel {
  // The default guardrails refuse many people who are only asking for help.
  // Rewire checks for people in danger before the model is ever asked.
  private static var model: SystemLanguageModel {
    SystemLanguageModel(guardrails: .permissiveContentTransformations)
  }

  static var status: String {
    switch model.availability {
    case .available: return "available"
    case .unavailable(.appleIntelligenceNotEnabled): return "off"
    case .unavailable(.modelNotReady): return "preparing"
    default: return "unsupported"
    }
  }

  static func reply(system: String, user: String, maxTokens: Int, temperature: Double, onText: (String) -> Void) async throws -> String {
    let session = LanguageModelSession(model: model, instructions: system)
    let options = GenerationOptions(
      sampling: temperature == 0 ? .greedy : nil,
      temperature: temperature,
      maximumResponseTokens: maxTokens
    )
    var text = ""
    for try await snapshot in session.streamResponse(to: user, options: options) {
      text = snapshot.content
      onText(text)
    }
    try Task.checkCancellation()
    return text
  }
}
