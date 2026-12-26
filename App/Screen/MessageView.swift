import UIKit

/// 안내 문구와 작은 도움말
final class MessageView: UIStackView {
    private let light = PillLabel(), main = PillLabel(), tip = PillLabel()
    private var holdUntil = Date.distantPast
    private var latest: (text: String, detail: String, light: String, ok: Bool)? // 알림이 끝나면 되돌릴 안내
    var onChange: (() -> Void)? // 문구가 바뀌어 크기를 다시 재야 할 때

    init() {
        super.init(frame: .zero)
        axis = .vertical
        alignment = .center
        spacing = 6
        isUserInteractionEnabled = false
        main.font = .systemFont(ofSize: 17, weight: .bold)
        tip.font = .systemFont(ofSize: 13, weight: .medium)
        light.font = .systemFont(ofSize: 13, weight: .semibold)
        light.textColor = .guideYellow
        light.backgroundColor = UIColor.black.withAlphaComponent(0.6)
        for label in [light, main, tip] {
            label.isHidden = true
            addArrangedSubview(label)
        }
    }
    required init(coder: NSCoder) { fatalError("코드로만 만든다") }

    /// 계속 바뀌는 안내. 빛 안내가 있으면 도움말 대신 보여 준다
    func show(_ text: String, _ detail: String, light: String = "", ok: Bool = false) {
        latest = (text, detail, light, ok)
        guard Date() >= holdUntil else { return }
        set(text, light.isEmpty ? detail : "", ok, light)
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

    private func set(_ text: String, _ detail: String, _ ok: Bool, _ note: String = "") {
        if light.text != note { light.text = note }
        if light.isHidden != note.isEmpty { light.isHidden = note.isEmpty }
        if main.text != text {
            main.text = text
            if ok { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
        }
        if tip.text != detail { tip.text = detail }
        main.backgroundColor = ok ? .guideGreen : UIColor.black.withAlphaComponent(0.6)
        main.textColor = ok ? .black : .white
        if main.isHidden != text.isEmpty { main.isHidden = text.isEmpty }
        if tip.isHidden != detail.isEmpty { tip.isHidden = detail.isEmpty }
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
