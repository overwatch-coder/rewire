import ExpoModulesCore
import UIKit

public final class LauncherDisguiseModule: Module {
  private static let supportedIconNames: Set<String> = [
    "CloudSun", "Calculator", "FileText", "Calendar", "BookOpen", "Briefcase",
    "Compass", "Coffee", "Music", "Heart", "Folder", "ShieldCheck",
  ]

  private var observers: [NSObjectProtocol] = []
  private weak var cover: UIView?

  public func definition() -> ModuleDefinition {
    Name("LauncherDisguise")

    // Covers the window while the app is inactive so the app switcher snapshot
    // never shows private content.
    AsyncFunction("enablePrivacyShield") {
      guard self.observers.isEmpty else { return }
      let center = NotificationCenter.default
      self.observers = [
        center.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { [weak self] _ in
          MainActor.assumeIsolated { self?.showCover() }
        },
        center.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
          MainActor.assumeIsolated { self?.hideCover() }
        },
      ]
    }.runOnQueue(.main)

    OnDestroy {
      self.observers.forEach { NotificationCenter.default.removeObserver($0) }
      self.observers = []
    }

    AsyncFunction("setAppIcon") { (iconName: String) async throws -> Bool in
      try await Self.setAlternateIcon(iconName)
    }
  }

  @MainActor
  private func showCover() {
    guard cover == nil else { return }
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    guard let window = scenes.flatMap(\.windows).first(where: \.isKeyWindow) else { return }
    let view = UIView(frame: window.bounds)
    view.backgroundColor = .systemBackground
    view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    window.addSubview(view)
    cover = view
  }

  @MainActor
  private func hideCover() {
    cover?.removeFromSuperview()
    cover = nil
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
