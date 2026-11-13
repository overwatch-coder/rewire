import ExpoModulesCore
import UIKit

public final class LauncherDisguiseModule: Module {
  private static let supportedIconNames: Set<String> = [
    "CloudSun", "Calculator", "FileText", "Calendar", "BookOpen", "Briefcase",
    "Compass", "Coffee", "Music", "Heart", "Folder", "ShieldCheck",
  ]

  public func definition() -> ModuleDefinition {
    Name("LauncherDisguise")

    AsyncFunction("setAppIcon") { (iconName: String) async throws -> Bool in
      try await Self.setAlternateIcon(iconName)
    }
  }

  @MainActor
  private static func setAlternateIcon(_ iconName: String) async throws -> Bool {
    guard iconName == "Rewire" || supportedIconNames.contains(iconName) else { return false }
    guard UIApplication.shared.supportsAlternateIcons else { return false }
    let alternateName = iconName == "Rewire" ? nil : "AppIcon-\(iconName)"

    return try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Bool, Error>) in
      UIApplication.shared.setAlternateIconName(alternateName) { error in
        if let error {
          continuation.resume(throwing: error)
        } else {
          continuation.resume(returning: true)
        }
      }
    }
  }
}
