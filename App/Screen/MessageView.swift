import UIKit

/// 안내 문구 두 줄. 첫 줄은 안내, 둘째 줄은 도움말이고 빛 안내(노란 글씨)가 있으면 둘째 줄에 보인다.
/// 둘째 줄이 비어도 자리를 비워 두어 첫 줄이 위아래로 움직이지 않는다
final class MessageView: UIView {
    private let main = PillLabel(), tip = PillLabel()
    private var holdUntil = Date.distantPast
    private var latest: (text: String, detail: String, light: String, ok: Bool)? // 알림이 끝나면 되돌릴 안내
    var onChange: (() -> Void)? // 문구가 바뀌어 크기를 다시 재야 할 때

    init() {
        super.init(frame: .zero)
        isUserInteractionEnabled = false
        main.font = .systemFont(ofSize: 15, weight: .bold)
        for label in [main, tip] {
            label.adjustsFontSizeToFitWidth = true // 긴 문구는 줄을 늘리지 않고 조금 줄인다
            label.minimumScaleFactor = 0.7
            label.isHidden = true
            addSubview(label)
        }
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    // 사진 보기의 빛 안내는 여러 줄일 수 있다. 줄 수는 문구에 적힌 줄바꿈으로만 정한다
    private static func lines(_ label: UILabel) -> Int { max(1, (label.text ?? "").split(separator: "\n").count) }
    private static func height(_ label: UILabel) -> CGFloat { ceil(label.font.lineHeight * CGFloat(lines(label))) + 11 }
    var height: CGFloat { Self.height(main) + 5 + Self.height(tip) }

    override func layoutSubviews() {
        super.layoutSubviews()
        var y: CGFloat = 0
        for label in [main, tip] {
            let tall = Self.height(label), want = label.sizeThatFits(CGSize(width: CGFloat.greatestFiniteMagnitude, height: tall)).width
            let wide = min(bounds.width, ceil(want))
            label.frame = CGRect(x: ((bounds.width - wide) / 2).rounded(), y: y, width: wide, height: tall)
            y += tall + 5
        }
    }

    /// 계속 바뀌는 안내. 빛 안내가 있으면 둘째 줄에 도움말 대신 보여 준다
    func show(_ text: String, _ detail: String, light: String = "", ok: Bool = false) {
        latest = (text, detail, light, ok)
        guard Date() >= holdUntil else { return }
        set(text, detail, ok, light)
    }

    /// 잠깐 보여 주는 알림
    func brief(_ text: String, _ detail: String = "", seconds: TimeInterval = 2) {
        holdUntil = Date().addingTimeInterval(seconds)
        set(text, detail, false)
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { [weak self] in
            guard let self, Date() >= self.holdUntil, self.main.text == text else { return }
            // 사진 보기에서는 안내가 한 번만 오므로 알림이 가린 안내를 다시 보여 준다
            if let now = self.latest { self.show(now.text, now.detail, light: now.light, ok: now.ok) } else { self.set("", "", false) }
        }
    }

    /// 안내와 알림을 모두 지운다
    func clear() {
        latest = nil
        holdUntil = .distantPast
        set("", "", false)
    }

    private func set(_ text: String, _ detail: String, _ ok: Bool, _ note: String = "") {
        if main.text != text {
            main.text = text
            if ok { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
        }
        main.backgroundColor = ok ? .guideGreen : UIColor.black.withAlphaComponent(0.6)
        main.textColor = ok ? .black : .white
        main.isHidden = text.isEmpty
        let second = note.isEmpty ? detail : note
        if tip.text != second { tip.text = second }
        tip.font = .systemFont(ofSize: 12, weight: note.isEmpty ? .medium : .semibold)
        tip.textColor = note.isEmpty ? .white : .guideYellow
        tip.backgroundColor = UIColor.black.withAlphaComponent(note.isEmpty ? 0.45 : 0.6)
        tip.isHidden = second.isEmpty
        for label in [main, tip] { label.numberOfLines = Self.lines(label) }
        setNeedsLayout()
        onChange?()
    }
}

/// 둥근 바탕이 있는 글자
final class PillLabel: UILabel {
    private let inset = UIEdgeInsets(top: 6, left: 14, bottom: 6, right: 14)

    init() {
        super.init(frame: .zero)
        numberOfLines = 0
        textAlignment = .center
        textColor = .white
        backgroundColor = UIColor.black.withAlphaComponent(0.45)
        layer.masksToBounds = true
        layer.cornerRadius = 15
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    override func textRect(forBounds bounds: CGRect, limitedToNumberOfLines lines: Int) -> CGRect {
        let text = super.textRect(forBounds: bounds.inset(by: inset), limitedToNumberOfLines: lines)
        return text.inset(by: UIEdgeInsets(top: -inset.top, left: -inset.left, bottom: -inset.bottom, right: -inset.right))
    }
    override func drawText(in rect: CGRect) { super.drawText(in: rect.inset(by: inset)) }
}
