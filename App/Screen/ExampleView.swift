import UIKit

/// 지금 구도의 예시 그림. 왼쪽 위에 작게 보이고, 누르면 커지고, 다시 누르면 작아진다
final class ExampleView: UIControl {
    private let picture = UIImageView()
    private let title = UILabel()
    private let detail = UILabel()
    private var example: Brain.Example?
    private var large = false

    init() {
        super.init(frame: .zero)
        isHidden = true
        backgroundColor = UIColor.black.withAlphaComponent(0.8)
        layer.cornerRadius = 10
        clipsToBounds = true
        picture.contentMode = .scaleAspectFill
        picture.clipsToBounds = true
        picture.layer.cornerRadius = 8
        title.textColor = .white
        title.textAlignment = .center
        title.adjustsFontSizeToFitWidth = true
        title.minimumScaleFactor = 0.7
        detail.font = .systemFont(ofSize: 14, weight: .medium)
        detail.textColor = UIColor(white: 0.85, alpha: 1)
        detail.textAlignment = .center
        detail.numberOfLines = 2
        for item in [picture, title, detail] as [UIView] {
            item.isUserInteractionEnabled = false
            addSubview(item)
        }
        accessibilityTraits = .button
        addAction(UIAction { [weak self] _ in self?.toggle() }, for: .touchUpInside)
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    func update(_ next: Brain.Example, visible: Bool) {
        if isHidden == visible { isHidden = !visible }
        guard next != example else { return }
        example = next
        picture.image = UIImage(named: next.key)
        title.text = next.title
        detail.text = next.text
        accessibilityLabel = "예시 그림: " + next.title
    }

    private func toggle() {
        large.toggle()
        guard let area = superview?.bounds else { return }
        UIView.animate(withDuration: 0.25) { self.place(in: area) }
    }

    func place(in area: CGRect) {
        let next: CGRect
        if large {
            let height = min(area.height - 40, 430), width = (height - 78) * 0.75 + 16
            next = CGRect(x: area.midX - width / 2, y: area.midY - height / 2, width: width, height: height)
        } else {
            next = CGRect(x: 10, y: 10, width: 66, height: 104)
        }
        guard next != frame else { return }
        frame = next
        let edge: CGFloat = large ? 8 : 3
        let wide = next.width - edge * 2
        picture.frame = CGRect(x: edge, y: edge, width: wide, height: wide * 4 / 3)
        title.font = .systemFont(ofSize: large ? 17 : 11, weight: .bold)
        title.frame = CGRect(x: edge, y: picture.frame.maxY + (large ? 8 : 2), width: wide, height: large ? 22 : 16)
        detail.isHidden = !large
        detail.frame = CGRect(x: edge, y: title.frame.maxY, width: wide, height: 38)
        if large { superview?.bringSubviewToFront(self) }
    }
}
