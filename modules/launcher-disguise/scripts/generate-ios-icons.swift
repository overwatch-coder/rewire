import AppKit
import CoreGraphics
import Foundation

private struct DisguiseIcon {
  let name: String
  let color: (CGFloat, CGFloat, CGFloat)
}

private let icons = [
  DisguiseIcon(name: "CloudSun", color: (0.27, 0.49, 0.72)),
  DisguiseIcon(name: "Calculator", color: (0.31, 0.33, 0.39)),
  DisguiseIcon(name: "FileText", color: (0.38, 0.39, 0.45)),
  DisguiseIcon(name: "Calendar", color: (0.30, 0.43, 0.50)),
  DisguiseIcon(name: "BookOpen", color: (0.39, 0.32, 0.57)),
  DisguiseIcon(name: "Briefcase", color: (0.31, 0.40, 0.47)),
  DisguiseIcon(name: "Compass", color: (0.46, 0.40, 0.31)),
  DisguiseIcon(name: "Coffee", color: (0.49, 0.39, 0.31)),
  DisguiseIcon(name: "Music", color: (0.29, 0.36, 0.52)),
  DisguiseIcon(name: "Heart", color: (0.53, 0.34, 0.40)),
  DisguiseIcon(name: "Folder", color: (0.40, 0.41, 0.43)),
  DisguiseIcon(name: "ShieldCheck", color: (0.27, 0.43, 0.39)),
]

private func line(_ context: CGContext, _ points: [CGPoint]) {
  guard let first = points.first else { return }
  context.beginPath()
  context.move(to: first)
  for point in points.dropFirst() { context.addLine(to: point) }
  context.strokePath()
}

private func roundedRect(_ context: CGContext, x: CGFloat, y: CGFloat, width: CGFloat, height: CGFloat, radius: CGFloat) {
  let rect = CGRect(x: x, y: y, width: width, height: height)
  context.addPath(CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil))
  context.strokePath()
}

private func circle(_ context: CGContext, x: CGFloat, y: CGFloat, radius: CGFloat, fill: Bool = false) {
  let rect = CGRect(x: x - radius, y: y - radius, width: radius * 2, height: radius * 2)
  if fill { context.fillEllipse(in: rect) } else { context.strokeEllipse(in: rect) }
}

private func drawGlyph(_ name: String, in context: CGContext) {
  context.saveGState()
  context.translateBy(x: 512, y: 512)
  context.scaleBy(x: 5.6, y: 5.6)
  context.translateBy(x: -50, y: -50)
  context.setStrokeColor(NSColor.white.cgColor)
  context.setFillColor(NSColor.white.cgColor)
  context.setLineWidth(3.4)
  context.setLineCap(.round)
  context.setLineJoin(.round)

  switch name {
  case "CloudSun":
    circle(context, x: 43, y: 61, radius: 10)
    line(context, [CGPoint(x: 43, y: 77), CGPoint(x: 43, y: 73)])
    line(context, [CGPoint(x: 43, y: 49), CGPoint(x: 43, y: 45)])
    line(context, [CGPoint(x: 27, y: 61), CGPoint(x: 23, y: 61)])
    line(context, [CGPoint(x: 59, y: 61), CGPoint(x: 63, y: 61)])
    let cloud = CGMutablePath()
    cloud.move(to: CGPoint(x: 26, y: 35)); cloud.addCurve(to: CGPoint(x: 34, y: 25), control1: CGPoint(x: 25, y: 26), control2: CGPoint(x: 28, y: 25))
    cloud.addCurve(to: CGPoint(x: 51, y: 29), control1: CGPoint(x: 39, y: 18), control2: CGPoint(x: 49, y: 20))
    cloud.addCurve(to: CGPoint(x: 62, y: 36), control1: CGPoint(x: 62, y: 27), control2: CGPoint(x: 63, y: 31))
    cloud.addCurve(to: CGPoint(x: 57, y: 45), control1: CGPoint(x: 68, y: 44), control2: CGPoint(x: 63, y: 46))
    cloud.addLine(to: CGPoint(x: 31, y: 45)); cloud.addCurve(to: CGPoint(x: 26, y: 35), control1: CGPoint(x: 24, y: 44), control2: CGPoint(x: 23, y: 37))
    context.addPath(cloud); context.strokePath()
  case "Calculator":
    roundedRect(context, x: 30, y: 20, width: 40, height: 60, radius: 6)
    roundedRect(context, x: 37, y: 28, width: 26, height: 11, radius: 2)
    for (x, y) in [(39, 48), (50, 48), (61, 48), (39, 60), (50, 60), (61, 60), (39, 71), (50, 71)] { circle(context, x: CGFloat(x), y: CGFloat(y), radius: 1.4, fill: true) }
  case "FileText":
    let page = CGMutablePath()
    page.move(to: CGPoint(x: 32, y: 20)); page.addLine(to: CGPoint(x: 56, y: 20)); page.addLine(to: CGPoint(x: 68, y: 32)); page.addLine(to: CGPoint(x: 68, y: 80)); page.addLine(to: CGPoint(x: 32, y: 80)); page.closeSubpath()
    page.move(to: CGPoint(x: 56, y: 20)); page.addLine(to: CGPoint(x: 56, y: 32)); page.addLine(to: CGPoint(x: 68, y: 32))
    context.addPath(page); context.strokePath()
    line(context, [CGPoint(x: 39, y: 47), CGPoint(x: 61, y: 47)])
    line(context, [CGPoint(x: 39, y: 57), CGPoint(x: 61, y: 57)])
    line(context, [CGPoint(x: 39, y: 67), CGPoint(x: 57, y: 67)])
  case "Calendar":
    roundedRect(context, x: 24, y: 27, width: 52, height: 48, radius: 6)
    line(context, [CGPoint(x: 24, y: 60), CGPoint(x: 76, y: 60)])
    line(context, [CGPoint(x: 37, y: 81), CGPoint(x: 37, y: 69)])
    line(context, [CGPoint(x: 63, y: 81), CGPoint(x: 63, y: 69)])
    for x in [39, 51, 63] { circle(context, x: CGFloat(x), y: 48, radius: 1.7, fill: true) }
  case "BookOpen":
    let book = CGMutablePath()
    book.move(to: CGPoint(x: 50, y: 22)); book.addCurve(to: CGPoint(x: 22, y: 27), control1: CGPoint(x: 39, y: 19), control2: CGPoint(x: 29, y: 22)); book.addLine(to: CGPoint(x: 22, y: 76)); book.addCurve(to: CGPoint(x: 50, y: 80), control1: CGPoint(x: 31, y: 74), control2: CGPoint(x: 42, y: 77)); book.closeSubpath()
    book.move(to: CGPoint(x: 50, y: 22)); book.addCurve(to: CGPoint(x: 78, y: 27), control1: CGPoint(x: 61, y: 19), control2: CGPoint(x: 71, y: 22)); book.addLine(to: CGPoint(x: 78, y: 76)); book.addCurve(to: CGPoint(x: 50, y: 80), control1: CGPoint(x: 69, y: 74), control2: CGPoint(x: 58, y: 77)); book.closeSubpath()
    book.move(to: CGPoint(x: 50, y: 22)); book.addLine(to: CGPoint(x: 50, y: 80))
    context.addPath(book); context.strokePath()
  case "Briefcase":
    roundedRect(context, x: 22, y: 30, width: 56, height: 43, radius: 6)
    roundedRect(context, x: 38, y: 20, width: 24, height: 15, radius: 4)
    line(context, [CGPoint(x: 22, y: 57), CGPoint(x: 78, y: 57)])
    line(context, [CGPoint(x: 45, y: 57), CGPoint(x: 55, y: 57)])
  case "Compass":
    circle(context, x: 50, y: 50, radius: 28)
    let needle = CGMutablePath()
    needle.move(to: CGPoint(x: 62, y: 36)); needle.addLine(to: CGPoint(x: 55, y: 54)); needle.addLine(to: CGPoint(x: 38, y: 64)); needle.addLine(to: CGPoint(x: 45, y: 46)); needle.closeSubpath()
    context.addPath(needle); context.strokePath()
  case "Coffee":
    roundedRect(context, x: 25, y: 32, width: 42, height: 39, radius: 6)
    context.addPath(CGPath(ellipseIn: CGRect(x: 61, y: 41, width: 18, height: 21), transform: nil)); context.strokePath()
    line(context, [CGPoint(x: 30, y: 23), CGPoint(x: 70, y: 23)])
    let steam = CGMutablePath()
    steam.move(to: CGPoint(x: 39, y: 77)); steam.addCurve(to: CGPoint(x: 39, y: 88), control1: CGPoint(x: 32, y: 81), control2: CGPoint(x: 45, y: 83))
    steam.move(to: CGPoint(x: 54, y: 77)); steam.addCurve(to: CGPoint(x: 54, y: 88), control1: CGPoint(x: 47, y: 81), control2: CGPoint(x: 60, y: 83))
    context.addPath(steam); context.strokePath()
  case "Music":
    line(context, [CGPoint(x: 57, y: 34), CGPoint(x: 57, y: 73), CGPoint(x: 72, y: 69), CGPoint(x: 72, y: 29), CGPoint(x: 57, y: 34)])
    line(context, [CGPoint(x: 57, y: 42), CGPoint(x: 72, y: 38)])
    circle(context, x: 46, y: 75, radius: 8, fill: true)
    circle(context, x: 62, y: 71, radius: 8, fill: true)
  case "Heart":
    let heart = CGMutablePath()
    heart.move(to: CGPoint(x: 50, y: 25)); heart.addCurve(to: CGPoint(x: 20, y: 43), control1: CGPoint(x: 34, y: 12), control2: CGPoint(x: 16, y: 20)); heart.addCurve(to: CGPoint(x: 50, y: 78), control1: CGPoint(x: 19, y: 60), control2: CGPoint(x: 39, y: 74)); heart.addCurve(to: CGPoint(x: 80, y: 43), control1: CGPoint(x: 61, y: 74), control2: CGPoint(x: 81, y: 60)); heart.addCurve(to: CGPoint(x: 50, y: 25), control1: CGPoint(x: 84, y: 20), control2: CGPoint(x: 66, y: 12))
    context.addPath(heart); context.strokePath()
  case "Folder":
    let folder = CGMutablePath()
    folder.move(to: CGPoint(x: 19, y: 69)); folder.addLine(to: CGPoint(x: 19, y: 32)); folder.addLine(to: CGPoint(x: 41, y: 32)); folder.addLine(to: CGPoint(x: 49, y: 41)); folder.addLine(to: CGPoint(x: 81, y: 41)); folder.addLine(to: CGPoint(x: 75, y: 69)); folder.closeSubpath()
    context.addPath(folder); context.strokePath()
  case "ShieldCheck":
    let shield = CGMutablePath()
    shield.move(to: CGPoint(x: 50, y: 82)); shield.addCurve(to: CGPoint(x: 26, y: 66), control1: CGPoint(x: 38, y: 78), control2: CGPoint(x: 27, y: 72)); shield.addLine(to: CGPoint(x: 24, y: 33)); shield.addLine(to: CGPoint(x: 50, y: 21)); shield.addLine(to: CGPoint(x: 76, y: 33)); shield.addLine(to: CGPoint(x: 74, y: 66)); shield.addCurve(to: CGPoint(x: 50, y: 82), control1: CGPoint(x: 73, y: 72), control2: CGPoint(x: 62, y: 78)); shield.closeSubpath()
    context.addPath(shield); context.strokePath()
    line(context, [CGPoint(x: 38, y: 51), CGPoint(x: 47, y: 60), CGPoint(x: 64, y: 42)])
  default:
    break
  }
  context.restoreGState()
}

private func writeIcon(_ icon: DisguiseIcon, into root: URL) throws {
  let directory = root.appendingPathComponent("AppIcon-\(icon.name).appiconset", isDirectory: true)
  try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
  let colorSpace = CGColorSpaceCreateDeviceRGB()
  guard let context = CGContext(
    data: nil,
    width: 1024,
    height: 1024,
    bitsPerComponent: 8,
    bytesPerRow: 0,
    space: colorSpace,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
  ) else { throw NSError(domain: "IconGeneration", code: 1) }

  context.setFillColor(CGColor(red: icon.color.0, green: icon.color.1, blue: icon.color.2, alpha: 1))
  context.fill(CGRect(x: 0, y: 0, width: 1024, height: 1024))
  drawGlyph(icon.name, in: context)
  guard let image = context.makeImage() else { throw NSError(domain: "IconGeneration", code: 2) }
  let bitmap = NSBitmapImageRep(cgImage: image)
  guard let png = bitmap.representation(using: .png, properties: [:]) else { throw NSError(domain: "IconGeneration", code: 3) }
  try png.write(to: directory.appendingPathComponent("AppIcon-\(icon.name).png"))

  let contents: [String: Any] = [
    "images": [[
      "filename": "AppIcon-\(icon.name).png",
      "idiom": "universal",
      "platform": "ios",
      "size": "1024x1024",
    ]],
    "info": ["author": "xcode", "version": 1],
  ]
  let json = try JSONSerialization.data(withJSONObject: contents, options: [.prettyPrinted, .sortedKeys])
  try json.write(to: directory.appendingPathComponent("Contents.json"))
}

let outputPath = CommandLine.arguments.dropFirst().first ?? "modules/launcher-disguise/ios/AppIcons.xcassets"
let output = URL(fileURLWithPath: outputPath, isDirectory: true)
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
for icon in icons { try writeIcon(icon, into: output) }
print("Generated \(icons.count) iOS disguise icon sets at \(output.path)")
