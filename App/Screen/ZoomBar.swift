import UIKit

/// 줌 버튼 줄. 누르면 바로 가고, 옆으로 밀면 조금씩 바뀐다
final class ZoomBar: UIView {
    var onPick: ((CGFloat) -> Void)?
    var onSlide: ((_ zoom: CGFloat, _ ended: Bool) -> Void)?
    private let row = UIStackView()
    private var zoom: CGFloat = 1
    private var low: CGFloat = 1
    private var high: CGFloat = Config.zoomLimit
    private var suggestion: CGFloat = 0
    private var start: CGFloat = 1
    private var drawn = ""
    private var sliding = false
    private var now: UIButton? // 지금 배율을 보여 주는 버튼

    init() {
        super.init(frame: .zero)
        row.spacing = 6
        row.alignment = .center
        row.translatesAutoresizingMaskIntoConstraints = false
        addSubview(row)
        backgroundColor = UIColor.black.withAlphaComponent(0.3)
        layer.cornerRadius = 23
        NSLayoutConstraint.activate([
            row.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 4),
            row.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -4),
            row.topAnchor.constraint(equalTo: topAnchor, constant: 3),
            row.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -3),
        ])
        addGestureRecognizer(UIPanGestureRecognizer(target: self, action: #selector(slide)))
        redraw()
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    func update(zoom: CGFloat, range: ClosedRange<CGFloat>) {
        self.zoom = zoom
        low = range.lowerBound
        high = range.upperBound
        redraw()
    }
    func suggest(_ value: CGFloat) {
        suggestion = value
        redraw()
    }

    private func name(_ value: CGFloat) -> String {
        let text = String(format: "%.1f", Double(value))
        let short = text.hasSuffix(".0") ? String(text.dropLast(2)) : text
        return short.hasPrefix("0") ? String(short.dropFirst()) : short
    }

    private func redraw() {
        if sliding { // 미는 동안에는 숫자만 바꿔 손가락을 놓치지 않는다
            now?.setTitle(name(zoom) + "×", for: .normal)
            return
        }
        let list = (low < 0.95 ? [low] : []) + Config.zooms.filter { $0 == 1 || $0 <= high + 0.05 }
        let current = list.last { zoom >= $0 - 0.05 } ?? list[0]
        let extra = suggestion > 0 && abs(suggestion - zoom) > 0.05 ? suggestion : 0
        let key = "\(list)\(name(zoom))\(current)\(extra)"
        guard key != drawn else { return } // 바뀐 것이 없으면 버튼을 그대로 둔다
        drawn = key
        row.arrangedSubviews.forEach { $0.removeFromSuperview() }
        for value in list {
            let on = value == current
            let item = button(on ? name(zoom) + "×" : name(value), value, on: on)
            if on { now = item }
            row.addArrangedSubview(item)
        }
        if extra > 0 {
            let hint = button("추천 " + name(extra) + "×", extra, on: true)
            hint.backgroundColor = .guideYellow
            hint.setTitleColor(.black, for: .normal)
            row.addArrangedSubview(hint)
        }
    }

    private func button(_ title: String, _ value: CGFloat, on: Bool) -> UIButton {
        let button = UIButton(type: .custom)
        let size: CGFloat = on ? 40 : 32
        button.setTitle(title, for: .normal)
        button.titleLabel?.font = .monospacedDigitSystemFont(ofSize: on ? 14 : 12, weight: .bold)
        button.setTitleColor(on ? .guideYellow : .white, for: .normal)
        button.backgroundColor = UIColor.black.withAlphaComponent(0.45)
        button.layer.cornerRadius = size / 2
        button.accessibilityLabel = title + " 줌"
        let wide = (title as NSString).size(withAttributes: [.font: UIFont.systemFont(ofSize: 14, weight: .bold)]).width + 16
        NSLayoutConstraint.activate([
            button.heightAnchor.constraint(equalToConstant: size),
            button.widthAnchor.constraint(equalToConstant: max(size, title.count > 4 ? wide : 0)),
        ])
        button.addAction(UIAction { [weak self] _ in self?.onPick?(value) }, for: .touchUpInside)
        return button
    }

    // 100pt를 밀면 두 배
    @objc private func slide(_ pan: UIPanGestureRecognizer) {
        if pan.state == .began {
            start = zoom
            sliding = true
        }
        let ended = pan.state == .ended || pan.state == .cancelled
        if pan.state == .changed || ended { onSlide?(start * pow(2, pan.translation(in: self).x / 100), ended) }
        if ended {
            sliding = false
            drawn = ""
            redraw()
        }
    }
}
