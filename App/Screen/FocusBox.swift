import UIKit

/// 누른 곳을 알려 주는 노란 네모와, 밝기에 따라 오르내리는 해
final class FocusBox: UIView {
    private let square = UIView()
    private let sun = UIImageView(image: UIImage(systemName: "sun.max.fill"))
    private(set) var active = false
    private(set) var locked = false
    private(set) var bias: Float = 0

    init() {
        super.init(frame: CGRect(x: 0, y: 0, width: 78, height: 78))
        isUserInteractionEnabled = false
        alpha = 0
        square.frame = bounds
        square.layer.borderColor = UIColor.guideYellow.cgColor
        square.layer.borderWidth = 1.5
        sun.tintColor = .guideYellow
        sun.contentMode = .center
        addSubview(square)
        addSubview(sun)
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    func show(at point: CGPoint, locked: Bool) {
        active = true
        self.locked = locked
        center = point
        set(bias: 0)
        layer.removeAllAnimations()
        alpha = 1
        transform = CGAffineTransform(scaleX: 1.5, y: 1.5)
        UIView.animate(withDuration: 0.2) { self.transform = .identity }
        dimLater()
    }

    func set(bias: Float) {
        self.bias = bias
        let right = center.x < (superview?.bounds.width ?? 400) - 80
        let y = 39 - CGFloat(bias / Config.brightnessRange.upperBound) * 44
        sun.frame = CGRect(x: right ? 84 : -34, y: y - 14, width: 28, height: 28)
    }

    /// 조절하는 동안 다시 또렷하게
    func wake() {
        alpha = 1
        dimLater()
    }

    private func dimLater() {
        NSObject.cancelPreviousPerformRequests(withTarget: self, selector: #selector(dim), object: nil)
        perform(#selector(dim), with: nil, afterDelay: 3)
    }
    @objc private func dim() {
        guard active else { return }
        UIView.animate(withDuration: 0.3) { self.alpha = 0.45 }
    }

    func hide() {
        active = false
        locked = false
        NSObject.cancelPreviousPerformRequests(withTarget: self, selector: #selector(dim), object: nil)
        UIView.animate(withDuration: 0.2) { self.alpha = 0 }
    }
}
