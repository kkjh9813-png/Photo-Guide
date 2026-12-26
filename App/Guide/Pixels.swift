import Accelerate
import CoreVideo
import UIKit

/// 카메라 화면을 작게 줄이는 도구
enum Pixels {
    /// 전체 화소 수가 area쯤 되게 줄인 RGBA 화소
    static func small(_ buffer: CVPixelBuffer, area: Int) -> (data: [UInt8], width: Int, height: Int)? {
        let ratio = Double(CVPixelBufferGetWidth(buffer)) / Double(CVPixelBufferGetHeight(buffer))
        let width = Int((Double(area) * ratio).squareRoot().rounded())
        let height = Int((Double(area) / Double(width)).rounded())
        var out = [UInt8](repeating: 0, count: width * height * 4)
        let done = out.withUnsafeMutableBytes { raw -> Bool in
            guard let start = raw.baseAddress else { return false }
            var target = vImage_Buffer(data: start, height: vImagePixelCount(height),
                                       width: vImagePixelCount(width), rowBytes: width * 4)
            guard scale(buffer, into: &target) else { return false }
            let order: [UInt8] = [2, 1, 0, 3] // BGRA -> RGBA
            var same = target // 같은 메모리를 제자리에서 바꾼다
            return vImagePermuteChannels_ARGB8888(&target, &same, order, vImage_Flags(kvImageNoFlags)) == kvImageNoError
        }
        return done ? (out, width, height) : nil
    }

    /// 화면에 보이는 비율대로 가운데만 잘라 낸다
    static func crop(_ buffer: CVPixelBuffer, _ ratio: Ratio) -> CVPixelBuffer? {
        let box = ratio.box(in: CGSize(width: CVPixelBufferGetWidth(buffer), height: CVPixelBufferGetHeight(buffer)))
        guard let out = make(Int(box.width), Int(box.height)) else { return nil }
        CVPixelBufferLockBaseAddress(buffer, .readOnly)
        CVPixelBufferLockBaseAddress(out, [])
        defer {
            CVPixelBufferUnlockBaseAddress(out, [])
            CVPixelBufferUnlockBaseAddress(buffer, .readOnly)
        }
        guard let from = CVPixelBufferGetBaseAddress(buffer), let to = CVPixelBufferGetBaseAddress(out) else { return nil }
        let step = CVPixelBufferGetBytesPerRow(buffer), next = CVPixelBufferGetBytesPerRow(out)
        for y in 0..<Int(box.height) {
            memcpy(to + y * next, from + (y + Int(box.minY)) * step + Int(box.minX) * 4, Int(box.width) * 4)
        }
        return out
    }

    /// 물건 인식 모델에 넣을 정사각형 그림
    static func square(_ buffer: CVPixelBuffer, side: Int) -> CVPixelBuffer? {
        guard let out = make(side, side) else { return nil }
        CVPixelBufferLockBaseAddress(out, [])
        defer { CVPixelBufferUnlockBaseAddress(out, []) }
        var target = vImage_Buffer(data: CVPixelBufferGetBaseAddress(out), height: vImagePixelCount(side),
                                   width: vImagePixelCount(side), rowBytes: CVPixelBufferGetBytesPerRow(out))
        return scale(buffer, into: &target) ? out : nil
    }

    /// 고른 사진을 카메라 화면과 같은 형식으로
    static func buffer(from image: UIImage, longest: CGFloat = 1280) -> CVPixelBuffer? {
        let k = min(1, longest / max(image.size.width, image.size.height, 1))
        let width = max(1, Int(image.size.width * k)), height = max(1, Int(image.size.height * k))
        guard let out = make(width, height) else { return nil }
        CVPixelBufferLockBaseAddress(out, [])
        defer { CVPixelBufferUnlockBaseAddress(out, []) }
        let info = CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
        guard let context = CGContext(data: CVPixelBufferGetBaseAddress(out), width: width, height: height,
                                      bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(out),
                                      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: info) else { return nil }
        context.translateBy(x: 0, y: CGFloat(height))
        context.scaleBy(x: 1, y: -1)
        UIGraphicsPushContext(context)
        image.draw(in: CGRect(x: 0, y: 0, width: width, height: height))
        UIGraphicsPopContext()
        return out
    }

    private static func make(_ width: Int, _ height: Int) -> CVPixelBuffer? {
        var out: CVPixelBuffer?
        let options = [kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()] as CFDictionary
        CVPixelBufferCreate(kCFAllocatorDefault, width, height, kCVPixelFormatType_32BGRA, options, &out)
        return out
    }

    private static func scale(_ buffer: CVPixelBuffer, into target: inout vImage_Buffer) -> Bool {
        CVPixelBufferLockBaseAddress(buffer, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
        guard let start = CVPixelBufferGetBaseAddress(buffer) else { return false }
        var source = vImage_Buffer(data: start, height: vImagePixelCount(CVPixelBufferGetHeight(buffer)),
                                   width: vImagePixelCount(CVPixelBufferGetWidth(buffer)),
                                   rowBytes: CVPixelBufferGetBytesPerRow(buffer))
        return vImageScale_ARGB8888(&source, &target, nil, vImage_Flags(kvImageHighQualityResampling)) == kvImageNoError
    }
}
