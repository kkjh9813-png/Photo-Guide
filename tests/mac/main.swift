import AppKit
import CoreVideo
import Vision
// 앱의 Eyes.swift를 맥에서 그대로 돌려 관절과 눈 좌표를 확인한다
enum Pixels { static func square(_ b: CVPixelBuffer, side: Int) -> CVPixelBuffer? { nil } }
struct Brain { struct Subject { let boxes: [[Double]], tags: [String: Double] } }
func load(_ path: String) -> CVPixelBuffer? {
    guard let image = NSImage(contentsOfFile: path)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { return nil }
    var out: CVPixelBuffer?
    CVPixelBufferCreate(nil, image.width, image.height, kCVPixelFormatType_32BGRA, [kCVPixelBufferIOSurfacePropertiesKey: [:] as CFDictionary] as CFDictionary, &out)
    guard let out else { return nil }
    CVPixelBufferLockBaseAddress(out, [])
    let context = CGContext(data: CVPixelBufferGetBaseAddress(out), width: image.width, height: image.height, bitsPerComponent: 8,
                            bytesPerRow: CVPixelBufferGetBytesPerRow(out), space: CGColorSpaceCreateDeviceRGB(),
                            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
    context?.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
    CVPixelBufferUnlockBaseAddress(out, [])
    return out
}
let eyes = Eyes()
for path in CommandLine.arguments.dropFirst() {
    guard let photo = load(path) else { continue }
    let raw = VNDetectHumanBodyPoseRequest()
    do { try VNImageRequestHandler(cvPixelBuffer: photo, orientation: .up, options: [:]).perform([raw]) } catch { print("MAC 오류", error) }
    print("MAC", path, "찾은 사람", raw.results?.count ?? -1)
    let names = ["코", "왼눈", "오른눈", "왼귀", "오른귀", "왼어깨", "오른어깨", "왼팔꿈치", "오른팔꿈치", "왼손목", "오른손목", "왼엉덩이", "오른엉덩이", "왼무릎", "오른무릎", "왼발목", "오른발목", "목"]
    if let body = eyes.body(photo) { for (n, p) in zip(names, body) where p[2] > 0 { print("MAC", n, String(format: "%.2f %.2f %.2f", p[0], p[1], p[2])) } } else { print("MAC 관절 없음") }
    if let s = eyes.subject(photo) { print("MAC 주제", s.boxes, s.tags.filter { $0.value > 0.3 }.keys.sorted()) }
    print("MAC 분류", (eyes.place(photo) ?? [:]).sorted { $0.value > $1.value }.prefix(6).map { "\($0.key) \(String(format: "%.2f", $0.value))" })
    print("MAC 얼굴", eyes.faces(photo, blink: true).map { $0.map { String(format: "%.2f", $0) } }, eyes.eyePoints(photo))
}
