import UIKit

/// 가운데가 흰 둥근 셔터
final class ShutterButton: UIButton {
    private let disc = UIView()

    init() {
        super.init(frame: CGRect(x: 0, y: 0, width: 74, height: 74))
        layer.borderColor = UIColor.white.cgColor
        layer.borderWidth = 4
        layer.cornerRadius = 37
        disc.frame = bounds.insetBy(dx: 7, dy: 7)
        disc.backgroundColor = .white
        disc.layer.cornerRadius = 30
        disc.isUserInteractionEnabled = false
        addSubview(disc)
        accessibilityLabel = "촬영"
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    /// 구도가 맞으면 초록색
    var good = false {
        didSet { if good != oldValue { layer.borderColor = (good ? UIColor.guideGreen : .white).cgColor } }
    }
    override var isHighlighted: Bool {
        didSet { UIView.animate(withDuration: 0.1) { self.disc.transform = self.isHighlighted ? CGAffineTransform(scaleX: 0.88, y: 0.88) : .identity } }
    }
}

extension UIButton {
    /// 둥근 바탕의 그림 버튼
    static func round(_ symbol: String, _ name: String, size: CGFloat = 44) -> UIButton {
        let button = UIButton(type: .custom)
        button.frame = CGRect(x: 0, y: 0, width: size, height: size)
        button.setImage(UIImage(systemName: symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: size * 0.42, weight: .medium)), for: .normal)
        button.tintColor = .white
        button.backgroundColor = UIColor(white: 0.17, alpha: 1)
        button.layer.cornerRadius = size / 2
        button.accessibilityLabel = name
        return button
    }
}
