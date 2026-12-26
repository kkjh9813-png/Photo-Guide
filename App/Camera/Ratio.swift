import CoreGraphics

/// 사진 비율. 카메라는 늘 4:3으로 찍고, 다른 비율은 가운데를 잘라 만든다
enum Ratio: String, CaseIterable {
    case normal = "4:3", wide = "16:9", square = "1:1"

    /// 긴 쪽 ÷ 짧은 쪽
    var long: CGFloat {
        switch self {
        case .normal: return 4 / 3
        case .wide: return 16 / 9
        case .square: return 1
        }
    }

    /// 주어진 크기 안에서 가운데에 놓이는 가장 큰 네모. 가로 사진이면 가로로 눕힌다
    func box(in size: CGSize) -> CGRect {
        let shape = size.width > size.height ? long : 1 / long // 가로 ÷ 세로
        let width = min(size.width, size.height * shape), height = min(size.height, size.width / shape)
        let w = width.rounded(.down), h = height.rounded(.down)
        return CGRect(x: ((size.width - w) / 2).rounded(.down), y: ((size.height - h) / 2).rounded(.down), width: w, height: h)
    }
}
