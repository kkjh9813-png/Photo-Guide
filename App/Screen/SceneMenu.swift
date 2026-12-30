import UIKit

/// 위쪽 가운데의 장면·구도 메뉴. 지금 구도의 이름이 보이고, 누르면 장면마다 구도가 펼쳐진다
final class SceneMenu: UIButton {
    var onPick: ((_ scene: String, _ mode: String) -> Void)?
    private var scenes: [Brain.Scene] = []
    private(set) var scene = ""
    private var mode = "auto" // scene이 비어 있으면 자동 인식
    private var title = "" // 지금 안내하는 구도의 이름. 살펴보는 중이면 빈 글자

    private static let icons = ["now": "viewfinder", "selfie": "face.smiling", "person": "person.fill", "wild": "figure.hiking", "urban": "figure.walk", "view": "building.columns.fill", "mix": "tree.fill", "room": "sofa.fill", "land": "mountain.2.fill", "city": "building.2.fill", "cafe": "cup.and.saucer.fill", "free": "camera.fill"]

    init() {
        super.init(frame: .zero)
        var look = UIButton.Configuration.filled()
        look.baseBackgroundColor = UIColor(white: 0.17, alpha: 1)
        look.cornerStyle = .capsule
        look.contentInsets = NSDirectionalEdgeInsets(top: 9, leading: 16, bottom: 9, trailing: 14)
        look.image = UIImage(systemName: "chevron.down", withConfiguration: UIImage.SymbolConfiguration(pointSize: 11, weight: .bold))
        look.imagePlacement = .trailing
        look.imagePadding = 6
        look.titleLineBreakMode = .byTruncatingTail
        configuration = look
        showsMenuAsPrimaryAction = true
        redraw()
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    func fill(_ list: [Brain.Scene]) {
        scenes = list
        redraw()
    }

    func update(scene: String, mode: String, title: String = "") {
        let moved = scene != self.scene || mode != self.mode
        guard moved || title != self.title else { return }
        self.scene = scene
        self.mode = mode
        self.title = title
        if moved { redraw() } else { rename() } // 이름만 바뀔 때는 펼쳐 둔 메뉴를 건드리지 않는다
    }

    private func rename() {
        let now = scenes.first { $0.key == scene }
        let style = mode == "auto" ? title : now?.modes.first { $0.key == mode }?.name ?? ""
        let name = now.map { style.isEmpty ? $0.name : $0.name + " · " + style } ?? (style.isEmpty ? "장면 자동" : "자동 · " + style)
        var words = AttributedString(name)
        words.font = .systemFont(ofSize: 15, weight: .semibold)
        configuration?.attributedTitle = words
        configuration?.baseForegroundColor = now == nil ? .white : .guideYellow
        accessibilityLabel = "장면과 구도 고르기: " + name
        superview?.setNeedsLayout()
    }

    private func redraw() {
        rename()
        let auto = UIAction(title: "장면 자동", subtitle: "앱이 알아서 알아봐요", image: UIImage(systemName: "wand.and.stars"), state: scene.isEmpty ? .on : .off) { [weak self] _ in
            self?.onPick?("", "auto")
        }
        menu = UIMenu(children: [auto] + scenes.map { item in
            UIMenu(title: item.name, image: UIImage(systemName: Self.icons[item.key] ?? "camera"), children: item.modes.map { choice in
                UIAction(title: choice.key == "auto" ? "자동 추천" : choice.name, state: item.key == scene && choice.key == mode ? .on : .off) { [weak self] _ in
                    self?.onPick?(item.key, choice.key)
                }
            })
        })
    }
}
