import AppKit
import Vision
let ids = try VNClassifyImageRequest().supportedIdentifiers()
print("IDS", ids.joined(separator: " "))
for path in CommandLine.arguments.dropFirst().sorted() {
    guard let full = NSImage(contentsOfFile: path)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("X", path); continue }
    let w = full.width, h = full.height, cw = min(w, h * 3 / 4), ch = min(h, cw * 4 / 3)
    for (k, f) in [0.1, 0.5, 0.9].enumerated() {
        guard let c = full.cropping(to: CGRect(x: Int(Double(w - cw) * f), y: (h - ch) / 2, width: cw, height: ch)) else { continue }
        let r = VNClassifyImageRequest()
        let t = Date()
        try VNImageRequestHandler(cgImage: c, options: [:]).perform([r])
        print("P", (path as NSString).lastPathComponent, k, Int(Date().timeIntervalSince(t) * 1000), (r.results ?? []).filter { $0.confidence > 0.08 }.prefix(16).map { "\($0.identifier):\(String(format: "%.2f", $0.confidence))" }.joined(separator: " "))
    }
}
