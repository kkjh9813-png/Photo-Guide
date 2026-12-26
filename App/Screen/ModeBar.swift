import UIKit

/// 구도 고르는 줄 (자동, 삼분할, 중앙 …). 고른 구도가 늘 한가운데에 오고, 밀어서 가운데에 놓은 것이 선택된다
final class ModeBar: UIScrollView, UIScrollViewDelegate {
    var onPick: ((String) -> Void)?
    private var modes: [Brain.Mode] = []
    private var buttons: [UIButton] = []
    private var chosen = 0
    private var hold = Date.distantPast // 막 골랐을 때 앞 화면의 늦은 답이 되돌리지 않게 한다
    private let tick = UISelectionFeedbackGenerator()

    init() {
        super.init(frame: .zero)
        showsHorizontalScrollIndicator = false
        alwaysBounceHorizontal = true
        decelerationRate = .fast
        delegate = self
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    func update(_ next: [Brain.Mode]) {
        guard next != modes, !isDragging, !isDecelerating, Date() >= hold else { return }
        let same = next.map(\.name) == modes.map(\.name) && next.map(\.key) == modes.map(\.key)
        modes = next
        let now = next.firstIndex(where: \.on) ?? 0
        if same {
            mark(now)
            center(animated: true)
        } else {
            build()
            mark(now)
            arrange()
        }
    }

    private func build() {
        buttons.forEach { $0.removeFromSuperview() }
        buttons = modes.enumerated().map { i, mode in
            let button = UIButton(type: .custom)
            button.setTitle(mode.name, for: .normal)
            button.titleLabel?.font = .systemFont(ofSize: 14, weight: .semibold)
            button.addAction(UIAction { [weak self] _ in
                self?.pick(i)
                self?.center(animated: true)
            }, for: .touchUpInside)
            addSubview(button)
            return button
        }
    }

    private func mark(_ i: Int) {
        chosen = i
        for (k, button) in buttons.enumerated() {
            button.setTitleColor(k == i ? .guideYellow : .white, for: .normal)
            button.accessibilityTraits = k == i ? [.button, .selected] : .button
        }
    }

    /// 가운데에 온 구도를 고른다
    private func pick(_ i: Int) {
        guard modes.indices.contains(i) else { return }
        mark(i)
        hold = Date().addingTimeInterval(0.6)
        guard !modes[i].on else { return }
        modes = modes.enumerated().map { Brain.Mode(key: $1.key, name: $1.name, on: $0 == i) }
        onPick?(modes[i].key)
    }

    override var frame: CGRect {
        didSet { if frame.size != oldValue.size { arrange() } }
    }

    /// 첫 구도와 마지막 구도도 가운데까지 올 수 있게 양쪽에 빈자리를 둔다
    private func arrange() {
        guard bounds.width > 0, !buttons.isEmpty else { return }
        let widths = buttons.map { $0.intrinsicContentSize.width + 26 }
        var x = (bounds.width - widths[0]) / 2
        for (button, width) in zip(buttons, widths) {
            button.frame = CGRect(x: x, y: 0, width: width, height: bounds.height)
            x += width
        }
        contentSize = CGSize(width: x + (bounds.width - widths[widths.count - 1]) / 2, height: bounds.height)
        center(animated: false)
    }

    private func center(animated: Bool) {
        guard buttons.indices.contains(chosen) else { return }
        setContentOffset(CGPoint(x: buttons[chosen].center.x - bounds.width / 2, y: 0), animated: animated)
    }

    private func nearest(_ offset: CGFloat) -> Int {
        let middle = offset + bounds.width / 2
        return buttons.indices.min { abs(buttons[$0].center.x - middle) < abs(buttons[$1].center.x - middle) } ?? 0
    }

    // MARK: 손으로 밀기

    /// 버튼 위에서 밀어도 줄이 움직이게 한다
    override func touchesShouldCancel(in view: UIView) -> Bool { true }

    func scrollViewDidScroll(_ scrollView: UIScrollView) {
        guard isDragging || isDecelerating, !buttons.isEmpty else { return } // 손으로 밀 때만
        let i = nearest(contentOffset.x)
        guard i != chosen else { return }
        mark(i)
        tick.selectionChanged()
    }
    func scrollViewWillEndDragging(_ scrollView: UIScrollView, withVelocity velocity: CGPoint, targetContentOffset: UnsafeMutablePointer<CGPoint>) {
        guard !buttons.isEmpty else { return }
        targetContentOffset.pointee.x = buttons[nearest(targetContentOffset.pointee.x)].center.x - bounds.width / 2
    }
    func scrollViewDidEndDragging(_ scrollView: UIScrollView, willDecelerate decelerate: Bool) { if !decelerate { settle() } }
    func scrollViewDidEndDecelerating(_ scrollView: UIScrollView) { settle() }

    private func settle() {
        pick(nearest(contentOffset.x))
        center(animated: true)
    }
}
