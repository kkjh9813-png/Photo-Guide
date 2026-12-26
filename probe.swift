import AppKit
import Vision
func f(_ r: CGRect) -> String { String(format: "%.3f,%.3f,%.3f,%.3f", r.minX, 1 - r.maxY, r.width, r.height) }
for path in CommandLine.arguments.dropFirst().sorted() {
    guard let full = NSImage(contentsOfFile: path)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { continue }
    let w = full.width, h = full.height, cw = min(w, h * 3 / 4), ch = min(h, cw * 4 / 3)
    for (k, q) in [0.1, 0.5, 0.9].enumerated() {
        guard let c = full.cropping(to: CGRect(x: Int(Double(w - cw) * q), y: (h - ch) / 2, width: cw, height: ch)) else { continue }
        let t = Date(), a = VNGenerateAttentionBasedSaliencyImageRequest(), o = VNGenerateObjectnessBasedSaliencyImageRequest()
        try VNImageRequestHandler(cgImage: c, options: [:]).perform([a, o])
        let A = a.results?.first?.salientObjects ?? [], O = o.results?.first?.salientObjects ?? []
        let ms = Int(Date().timeIntervalSince(t) * 1000)
        var tags = ""
        for b in (O + A).prefix(4) {
            let r = VNClassifyImageRequest(); r.regionOfInterest = b.boundingBox
            try? VNImageRequestHandler(cgImage: c, options: [:]).perform([r])
            tags += " [" + (r.results ?? []).filter { $0.confidence > 0.25 }.prefix(7).map { "\($0.identifier):\(String(format: "%.2f", $0.confidence))" }.joined(separator: " ") + "]"
        }
        print("Q", (path as NSString).lastPathComponent, k, ms, "O", O.map { f($0.boundingBox) + "@" + String(format: "%.2f", $0.confidence) }.joined(separator: ";"), "A", A.map { f($0.boundingBox) + "@" + String(format: "%.2f", $0.confidence) }.joined(separator: ";"), "T", tags)
    }
}
