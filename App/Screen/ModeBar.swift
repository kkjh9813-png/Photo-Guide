import UIKit

/// 구도 고르는 줄 (자동, 삼분할, 중앙 …)
final class ModeBar: UIScrollView {
    var onPick: ((String) -> Void)?
    private var modes: [Brain.Mode] = []
    private var buttons: [UIButton] = []

    init() {
        super.init(frame: .zero)
        showsHorizontalScrollIndicator = false
        alwaysBounceHorizontal = true
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    func update(_ next: [Brain.Mode]) {
        guard next != modes else { return }
        modes = next
        buttons.forEach { $0.removeFromSuperview() }
        buttons = next.map { mode in
            let button = UIButton(type: .custom)
            button.setTitle(mode.name, for: .normal)
            button.titleLabel?.font = .systemFont(ofSize: 14, weight: .semibold)
            button.setTitleColor(mode.on ? .guideYellow : .white, for: .normal)
            button.accessibilityTraits = mode.on ? [.button, .selected] : .button
            button.addAction(UIAction { [weak self] _ in self?.onPick?(mode.key) }, for: .touchUpInside)
            addSubview(button)
            return button
        }
        arrange(center: true)
    }

    override var frame: CGRect {
        didSet { if frame.size != oldValue.size { arrange(center: true) } }
    }

    private func arrange(center: Bool) {
        guard bounds.width > 0, !buttons.isEmpty else { return }
        let widths = buttons.map { $0.intrinsicContentSize.width + 26 }
        let total = widths.reduce(0, +)
        var x = max(8, (bounds.width - total) / 2)
        for (button, width) in zip(buttons, widths) {
            button.frame = CGRect(x: x, y: 0, width: width, height: bounds.height)
            x += width
        }
        contentSize = CGSize(width: x + 8, height: bounds.height)
        guard center, let i = modes.firstIndex(where: \.on) else { return }
        let most = max(0, contentSize.width - bounds.width)
        contentOffset.x = min(max(0, buttons[i].center.x - bounds.width / 2), most)
    }
}
