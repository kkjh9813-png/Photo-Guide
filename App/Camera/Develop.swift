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
        let soft = depth.flatMap { soften(sharp, $0, info[kCGImagePropertyOrientation] as? Int ?? 1) }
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
