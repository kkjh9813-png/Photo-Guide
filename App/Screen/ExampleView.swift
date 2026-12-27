import UIKit

/// 왼쪽 위의 예시. 지금 구도의 작은 그림과 이름을 보인다
/// 누르면 설명 카드(ExampleCard)가 열리고, 카드에서 제안을 고르면 onPick으로 알린다
final class ExampleView: UIView {
    var onPick: ((_ scene: String, _ mode: String) -> Void)?
    var onPose: ((_ key: String) -> Void)?
    private let small = UIControl()
    private let picture = UIImageView()
    private let title = UILabel()
    private let card = ExampleCard()
    private var example: Brain.Example?
    private var open = false

    init() {
        super.init(frame: .zero)
        isHidden = true
        small.backgroundColor = UIColor.black.withAlphaComponent(0.8)
        small.layer.cornerRadius = 10
        small.clipsToBounds = true
        small.accessibilityTraits = .button
        small.isAccessibilityElement = true
        picture.contentMode = .scaleAspectFill
        picture.clipsToBounds = true
        picture.layer.cornerRadius = 8
        title.font = .systemFont(ofSize: 11, weight: .bold)
        title.textColor = .white
        title.textAlignment = .center
        title.adjustsFontSizeToFitWidth = true
        title.minimumScaleFactor = 0.7
        for item in [picture, title] as [UIView] {
            item.isUserInteractionEnabled = false
            small.addSubview(item)
        }

        card.isHidden = true
        for item in [small, card] as [UIView] { addSubview(item) }
        small.addAction(UIAction { [weak self] _ in self?.show(true) }, for: .touchUpInside)
        card.onClose = { [weak self] in self?.show(false) }
        card.onPose = { [weak self] key in
            self?.show(false)
            self?.onPose?(key)
        }
        card.onPick = { [weak self] scene, mode in
            self?.show(false)
            self?.onPick?(scene, mode)
        }
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    /// 카드를 읽는 동안에는 내용을 바꾸지 않는다
    func update(_ next: Brain.Example, visible: Bool) {
        guard !open else { return }
        if isHidden == visible { isHidden = !visible }
        guard next != example else { return }
        if next.key != example?.key {
            picture.image = UIImage(named: next.key)
        }
        if next.title != example?.title { // 즉석 구도는 그림이 같아도 이름이 바뀐다
            title.text = next.title
            small.accessibilityLabel = "예시 그림: " + next.title + ". 누르면 설명과 제안"
        }
        example = next
        layout()
    }

    func close() { if open { show(false) } }

    private func show(_ on: Bool) {
        guard let example, on != open else { return }
        open = on
        if on {
            card.fill(example)
            superview?.bringSubviewToFront(self)
        }
        small.isHidden = on
        layout()
        card.alpha = on ? 0 : 1
        card.isHidden = false
        UIView.animate(withDuration: 0.2) {
            self.card.alpha = on ? 1 : 0
        } completion: { _ in
            self.card.isHidden = !self.open
        }
    }

    func place(in area: CGRect) {
        guard area != frame else { return }
        frame = area
        layout()
    }

    private func layout() {
        small.frame = CGRect(x: 10, y: 10, width: 66, height: 104)
        picture.frame = CGRect(x: 3, y: 3, width: 60, height: 80)
        title.frame = CGRect(x: 3, y: 85, width: 60, height: 16)
        card.frame = bounds.insetBy(dx: 10, dy: 10)
    }

    /// 그림과 카드가 아닌 곳을 누르면 뒤의 카메라 화면이 받는다
    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        subviews.contains { !$0.isHidden && $0.frame.contains(point) }
    }
}
