import UIKit

/// 왼쪽 위 그림을 누르면 열리는 설명 카드. 지금 구도의 설명과 "무엇이 있으면 이렇게 바꿀 수 있다"는 제안 세 가지.
/// 카메라에 사람이 보이면 포즈 추천이, 지금 화면에서 만든 구도가 있으면 그 구도가 위쪽에 보인다
final class ExampleCard: UIView {
    var onPick: ((_ scene: String, _ mode: String) -> Void)?
    var onPose: ((_ key: String) -> Void)?
    var onClose: (() -> Void)?
    private let scroll = UIScrollView()
    private let list = UIStackView()
    private let poseBox = UIStackView()
    private var poses: [Brain.Pose] = []
    private var firstPose = 0
    private let close = UIButton.round("xmark", "설명 닫기", size: 44)

    init() {
        super.init(frame: .zero)
        backgroundColor = UIColor(white: 0.07, alpha: 0.96)
        layer.cornerRadius = 16
        clipsToBounds = true
        accessibilityViewIsModal = true
        list.axis = .vertical
        list.spacing = 8
        poseBox.axis = .vertical
        poseBox.spacing = 10
        for item in [scroll, list] as [UIView] { item.translatesAutoresizingMaskIntoConstraints = false }
        scroll.addSubview(list)
        addSubview(scroll)
        addSubview(close)
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: topAnchor), scroll.bottomAnchor.constraint(equalTo: bottomAnchor),
            scroll.leadingAnchor.constraint(equalTo: leadingAnchor), scroll.trailingAnchor.constraint(equalTo: trailingAnchor),
            list.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 14),
            list.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -14),
            list.leadingAnchor.constraint(equalTo: scroll.frameLayoutGuide.leadingAnchor, constant: 14),
            list.trailingAnchor.constraint(equalTo: scroll.frameLayoutGuide.trailingAnchor, constant: -14),
        ])
        close.addAction(UIAction { [weak self] _ in self?.onClose?() }, for: .touchUpInside)
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    override func layoutSubviews() {
        super.layoutSubviews()
        close.center = CGPoint(x: bounds.width - 30, y: 30)
    }

    func fill(_ example: Brain.Example) {
        list.arrangedSubviews.forEach { $0.removeFromSuperview() }
        scroll.contentOffset = .zero

        let picture = UIImageView(image: UIImage(named: example.key))
        picture.contentMode = .scaleAspectFill
        picture.clipsToBounds = true
        picture.layer.cornerRadius = 10
        picture.widthAnchor.constraint(equalToConstant: 108).isActive = true
        picture.heightAnchor.constraint(equalToConstant: 144).isActive = true
        var words = [label("지금 구도", 11, .bold, .guideYellow), label(example.title, 17, .bold, .white), label(example.text, 13, .regular, Self.soft)]
        if !example.need.isEmpty { words.append(label("필요한 것: " + example.need, 12, .semibold, .white)) }
        let side = UIStackView(arrangedSubviews: words)
        side.axis = .vertical
        side.spacing = 4
        side.isLayoutMarginsRelativeArrangement = true
        side.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 40) // 닫기 버튼 자리
        let head = UIStackView(arrangedSubviews: [picture, side])
        head.spacing = 12
        head.alignment = .center
        list.addArrangedSubview(head)

        poses = example.poses
        firstPose = 0
        if !poses.isEmpty {
            add(title: "이런 포즈 어때요")
            if !example.around.isEmpty { list.addArrangedSubview(label("지금 화면: " + example.around, 12, .semibold, .guideGreen)) }
            list.addArrangedSubview(label("누르면 카메라 화면에 자세와 자리를 표시해요", 12, .regular, Self.soft))
            list.addArrangedSubview(poseBox)
            showPoses()
        }

        if !example.made.isEmpty {
            add(title: "지금 화면에서 만든 구도")
            for idea in example.made { list.addArrangedSubview(row(idea)) }
        }

        add(title: "이렇게 찍어보세요")
        for tip in example.tips { list.addArrangedSubview(label("• " + tip, 13, .regular, Self.soft)) }

        add(title: "이런 게 있으면 바꿀 수 있어요")
        for idea in example.ideas { list.addArrangedSubview(row(idea)) }
    }

    private static let soft = UIColor(white: 0.85, alpha: 1)

    private func add(title: String) {
        if let last = list.arrangedSubviews.last { list.setCustomSpacing(16, after: last) }
        list.addArrangedSubview(label(title, 13, .bold, .guideYellow))
    }

    /// 포즈 세 가지와, 더 있으면 다음 세 가지로 넘기는 버튼
    private func showPoses() {
        poseBox.arrangedSubviews.forEach { $0.removeFromSuperview() }
        for pose in poses.dropFirst(firstPose).prefix(3) {
            let picture = UIImageView(image: UIImage(named: pose.key))
            picture.contentMode = .scaleAspectFill
            picture.clipsToBounds = true
            picture.layer.cornerRadius = 8
            picture.widthAnchor.constraint(equalToConstant: 72).isActive = true
            picture.heightAnchor.constraint(equalToConstant: 96).isActive = true
            var lines = [label(pose.title, 15, .semibold, .white), label(pose.text, 13, .regular, Self.soft)]
            if pose.on {
                lines.insert(label("화면에 표시 중 · 누르면 꺼요", 12, .semibold, .guideYellow), at: 0)
            } else if !pose.why.isEmpty {
                lines.insert(label(pose.why, 12, .semibold, .guideGreen), at: 0)
            }
            lines += pose.how.map(part)
            let words = UIStackView(arrangedSubviews: lines)
            words.axis = .vertical
            words.spacing = 4
            let line = UIStackView(arrangedSubviews: [picture, words])
            line.spacing = 12
            line.alignment = .top
            line.isUserInteractionEnabled = false
            line.translatesAutoresizingMaskIntoConstraints = false
            let press = UIButton(configuration: Self.plate)
            press.addSubview(line)
            NSLayoutConstraint.activate([
                line.topAnchor.constraint(equalTo: press.topAnchor, constant: 10), line.bottomAnchor.constraint(equalTo: press.bottomAnchor, constant: -10),
                line.leadingAnchor.constraint(equalTo: press.leadingAnchor, constant: 10), line.trailingAnchor.constraint(equalTo: press.trailingAnchor, constant: -10),
            ])
            press.accessibilityLabel = ([pose.title, pose.text] + pose.how.map { "\($0.name) \($0.text)" }).joined(separator: ". ")
            press.accessibilityHint = pose.on ? "누르면 화면에서 지웁니다" : "누르면 카메라 화면에 표시합니다"
            press.addAction(UIAction { [weak self] _ in self?.onPose?(pose.key) }, for: .touchUpInside)
            poseBox.addArrangedSubview(press)
        }
        guard poses.count > 3 else { return }
        var look = Self.plate
        var name = AttributedString("다른 포즈 보기")
        name.font = .systemFont(ofSize: 14, weight: .semibold)
        name.foregroundColor = .white
        look.attributedTitle = name
        let more = UIButton(configuration: look)
        more.heightAnchor.constraint(equalToConstant: 44).isActive = true
        more.accessibilityLabel = "다른 포즈 보기"
        more.addAction(UIAction { [weak self] _ in
            guard let self else { return }
            firstPose = firstPose + 3 < poses.count ? firstPose + 3 : 0
            showPoses()
        }, for: .touchUpInside)
        poseBox.addArrangedSubview(more)
    }

    /// 버튼 바탕
    private static var plate: UIButton.Configuration {
        var look = UIButton.Configuration.filled()
        look.baseBackgroundColor = UIColor(white: 0.17, alpha: 1)
        look.background.cornerRadius = 12
        return look
    }

    /// "팔  한 손은 주머니에" 한 줄. 앞의 이름만 노란색
    private func part(_ part: Brain.Pose.Part) -> UILabel {
        let line = label("", 13, .regular, .white)
        let text = NSMutableAttributedString(string: part.name + "  ", attributes: [.font: UIFont.systemFont(ofSize: 13, weight: .bold), .foregroundColor: UIColor.guideYellow])
        text.append(NSAttributedString(string: part.text, attributes: [.font: UIFont.systemFont(ofSize: 13), .foregroundColor: UIColor.white]))
        let shape = NSMutableParagraphStyle()
        shape.lineBreakStrategy = .hangulWordPriority
        shape.headIndent = 30 // 둘째 줄은 이름 뒤에 맞춘다
        text.addAttribute(.paragraphStyle, value: shape, range: NSRange(location: 0, length: text.length))
        line.attributedText = text
        return line
    }

    private func label(_ text: String, _ size: CGFloat, _ weight: UIFont.Weight, _ color: UIColor) -> UILabel {
        let label = UILabel()
        label.text = text
        label.font = .systemFont(ofSize: size, weight: weight)
        label.textColor = color
        label.numberOfLines = 0
        label.lineBreakStrategy = .hangulWordPriority
        return label
    }

    /// 제안 한 줄. 누르면 그 구도로 바뀐다
    private func row(_ idea: Brain.Idea) -> UIButton {
        var look = UIButton.Configuration.filled()
        look.baseBackgroundColor = UIColor(white: 0.17, alpha: 1)
        look.background.cornerRadius = 12
        look.contentInsets = NSDirectionalEdgeInsets(top: 8, leading: 8, bottom: 8, trailing: 12)
        look.image = UIGraphicsImageRenderer(size: CGSize(width: 42, height: 56)).image { _ in
            let area = CGRect(x: 0, y: 0, width: 42, height: 56)
            UIBezierPath(roundedRect: area, cornerRadius: 6).addClip()
            if let shapes = idea.draw {
                UIColor(white: 0.3, alpha: 1).setFill()
                UIRectFill(area)
                let plan = GuideView(frame: area)
                plan.shapes = shapes
                plan.draw(area)
            } else {
                UIImage(named: idea.key)?.draw(in: area)
            }
        }.withRenderingMode(.alwaysOriginal)
        look.imagePadding = 12
        look.titleAlignment = .leading
        look.titlePadding = 3
        var when = AttributedString(idea.when + (idea.seen && idea.draw == nil ? " · 지금 보여요" : ""))
        when.font = .systemFont(ofSize: 12, weight: .regular)
        when.foregroundColor = idea.seen ? .guideGreen : Self.soft
        var name = AttributedString(idea.title)
        name.font = .systemFont(ofSize: 15, weight: .semibold)
        name.foregroundColor = .white
        look.attributedTitle = when
        look.attributedSubtitle = name
        let button = UIButton(configuration: look)
        button.contentHorizontalAlignment = .leading
        button.accessibilityLabel = "\(idea.when) \(idea.title). 누르면 이 구도로 바꿉니다"
        button.addAction(UIAction { [weak self] _ in self?.onPick?(idea.scene, idea.mode) }, for: .touchUpInside)
        return button
    }
}
