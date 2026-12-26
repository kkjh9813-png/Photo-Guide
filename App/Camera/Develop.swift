import CoreImage
import ImageIO
import UniformTypeIdentifiers

/// 찍은 사진 마무리: 인물사진의 배경 흐림과 비율 자르기. 둘 다 필요 없으면 카메라가 준 사진을 그대로 둔다
enum Develop {
    /// 사진과 함께 잰 것. map은 가까울수록 큰 값, person은 사람이 있는 곳(사람이 없으면 nil)
    struct Depth { let map: CVPixelBuffer, person: CVPixelBuffer? }

    private static let context = CIContext()

    /// 돌려주는 blurred는 배경을 실제로 흐렸는지
    static func finish(_ data: Data, ratio: Ratio, depth: Depth?) -> (data: Data, blurred: Bool) {
        guard depth != nil || ratio != .normal, let source = CGImageSourceCreateWithData(data as CFData, nil),
              var info = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
              let sharp = CGImageSourceCreateImageAtIndex(source, 0, nil) else { return (data, false) }
        let soft = depth.flatMap { soften(sharp, $0, info[kCGImagePropertyOrientation] as? Int ?? 1, focus: subject($0)) }
        guard soft != nil || ratio != .normal else { return (data, false) }
        var image = soft ?? sharp
        // 이미 똑바로 돌려서 준 그림이면 방향 표시를 지워 두 번 돌지 않게 한다
        if (image.width > image.height) != (sharp.width > sharp.height) { info[kCGImagePropertyOrientation] = 1 }
        if ratio != .normal, let cut = image.cropping(to: ratio.box(in: CGSize(width: image.width, height: image.height))) { image = cut }
        for key in [kCGImagePropertyPixelWidth, kCGImagePropertyPixelHeight] { info[key] = nil }
        info[kCGImageDestinationLossyCompressionQuality] = 0.93
        let out = NSMutableData()
        guard let target = CGImageDestinationCreateWithData(out, UTType.jpeg.identifier as CFString, 1, nil) else { return (data, false) }
        CGImageDestinationAddImage(target, image, info as CFDictionary)
        return CGImageDestinationFinalize(target) ? (out as Data, soft != nil) : (data, false)
    }

    /// 초점을 맞출 곳(0~1, 왼쪽 아래부터). 사람이 있으면 사람이 가장 많이 담긴 칸, 없으면 가장 가까운 칸.
    /// 알려 주지 않으면 주인공이 가운데에 없을 때 배경이 흐려지지 않는다
    static func subject(_ depth: Depth) -> CGRect? {
        let across = 12, down = 9
        guard let near = cells(depth.map, across, down) else { return nil }
        let person = depth.person.flatMap { cells($0, across, down) }
        let found = person.map { ($0.max() ?? 0) > 0.5 } ?? false
        var best = -Float.infinity, spot = (across / 2, down / 2)
        for y in 1..<(down - 1) { for x in 1..<(across - 1) { // 가장자리의 바닥이나 손가락에 맞지 않게 한다
            let i = y * across + x
            let score = found ? (person?[i] ?? 0) * 10 + near[i] * 0.01 : near[i]
            if score > best { (best, spot) = (score, (x, y)) }
        } }
        guard best.isFinite else { return nil }
        return CGRect(x: CGFloat(spot.0) / CGFloat(across), y: 1 - CGFloat(spot.1 + 1) / CGFloat(down), width: 1 / CGFloat(across), height: 1 / CGFloat(down))
    }

    /// 화면을 칸으로 나눈 평균값. 깊이는 Float16, 사람 자리는 0~255로 들어 있다
    private static func cells(_ map: CVPixelBuffer, _ across: Int, _ down: Int) -> [Float]? {
        let kind = CVPixelBufferGetPixelFormatType(map), half = kind == kCVPixelFormatType_DisparityFloat16
        guard half || kind == kCVPixelFormatType_OneComponent8 else { return nil }
        CVPixelBufferLockBaseAddress(map, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(map, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(map) else { return nil }
        let w = CVPixelBufferGetWidth(map), h = CVPixelBufferGetHeight(map), row = CVPixelBufferGetBytesPerRow(map)
        var sum = [Float](repeating: 0, count: across * down), count = sum
        for y in stride(from: 0, to: h, by: max(1, h / 144)) {
            let line = base + y * row
            for x in stride(from: 0, to: w, by: max(1, w / 192)) {
                let value = half ? Float(line.assumingMemoryBound(to: Float16.self)[x]) : Float(line.assumingMemoryBound(to: UInt8.self)[x]) / 255
                guard value.isFinite else { continue } // 재지 못한 곳
                let i = y * down / h * across + x * across / w
                sum[i] += value
                count[i] += 1
            }
        }
        return zip(sum, count).map { $1 > 0 ? $0 / $1 : 0 }
    }

    /// 카메라가 함께 잰 깊이로 배경을 흐린다. 흐리는 일은 아이폰이 갖고 있는 기능이 한다
    static func soften(_ sharp: CGImage, _ depth: Depth, _ turn: Int, focus: CGRect? = nil) -> CGImage? {
        let raw: [CIImageOption: Any] = [.colorSpace: NSNull()] // 깊이는 색이 아니므로 값을 그대로 쓴다
        guard let filter = context.depthBlurEffectFilter(
            for: CIImage(cgImage: sharp), disparityImage: CIImage(cvPixelBuffer: depth.map, options: raw),
            portraitEffectsMatte: depth.person.map { CIImage(cvPixelBuffer: $0, options: raw) },
            orientation: CGImagePropertyOrientation(rawValue: UInt32(turn)) ?? .up, options: nil) else { return nil }
        if let focus { filter.setValue(CIVector(cgRect: focus), forKey: "inputFocusRect") }
        guard let image = filter.outputImage, !image.extent.isInfinite, image.extent.width > 1 else { return nil }
        let color = sharp.colorSpace ?? CGColorSpace(name: CGColorSpace.displayP3) ?? CGColorSpaceCreateDeviceRGB()
        return context.createCGImage(image, from: image.extent.integral, format: .RGBA8, colorSpace: color)
    }
}
