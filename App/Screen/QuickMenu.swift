import AVFoundation
import UIKit

/// 왼쪽 위의 설정 메뉴: 격자, 구도 안내, 인물사진, 플래시, 화면 비율
final class QuickMenu: UIButton {
    struct Choice: Equatable {
        var grid = true, guide = true, portrait = false
        var flash = AVCaptureDevice.FlashMode.off
        var ratio = Ratio.normal
    }
    private(set) var choice = Choice()
    var onChange: ((_ now: Choice, _ before: Choice) -> Void)?

    // 격자, 플래시, 비율은 앱을 다시 켜도 그대로 둔다
    private static let store = UserDefaults.standard
    static let flashes: [(mode: AVCaptureDevice.FlashMode, name: String, icon: String)] = [
        (.auto, "자동", "bolt.badge.automatic"), (.off, "끄기", "bolt.slash"), (.on, "켜기", "bolt.fill"),
    ]

    init() {
        super.init(frame: CGRect(x: 0, y: 0, width: 40, height: 40))
        choice.grid = Self.store.object(forKey: "grid") as? Bool ?? true
        choice.flash = (Self.store.object(forKey: "flash") as? Int).flatMap(AVCaptureDevice.FlashMode.init(rawValue:)) ?? .off
        choice.ratio = Self.store.string(forKey: "ratio").flatMap(Ratio.init(rawValue:)) ?? .normal
        backgroundColor = UIColor(white: 0.17, alpha: 1)
        layer.cornerRadius = 20
        showsMenuAsPrimaryAction = true
        redraw()
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    /// 메뉴에서 고르거나 화면이 되돌릴 때
    func set(_ change: (inout Choice) -> Void) {
        let before = choice
        change(&choice)
        guard choice != before else { return }
        Self.store.set(choice.grid, forKey: "grid")
        Self.store.set(choice.flash.rawValue, forKey: "flash")
        Self.store.set(choice.ratio.rawValue, forKey: "ratio")
        redraw()
        onChange?(choice, before)
    }

    private func item(_ title: String, _ icon: String, _ on: Bool, _ change: @escaping (inout Choice) -> Void) -> UIAction {
        UIAction(title: title, image: UIImage(systemName: icon), state: on ? .on : .off) { [weak self] _ in self?.set(change) }
    }

    private func redraw() {
        let look = UIImage.SymbolConfiguration(pointSize: 17, weight: .medium)
        setImage(UIImage(systemName: choice.portrait ? "person.fill" : "slider.horizontal.3", withConfiguration: look), for: .normal)
        tintColor = choice.guide || choice.portrait ? .guideYellow : .white
        accessibilityLabel = "촬영 설정" + (choice.portrait ? ", 인물사진 켜짐" : "")
        let top = UIMenu(options: .displayInline, children: [
            item("격자", "grid", choice.grid) { $0.grid.toggle() },
            item("구도 안내", "viewfinder", choice.guide) { $0.guide.toggle() },
            item("인물사진 (배경 흐림)", "person.fill", choice.portrait) { $0.portrait.toggle() },
        ])
        let flash = UIMenu(title: "플래시", options: [.displayInline, .singleSelection], children: Self.flashes.map { kind in
            item("플래시 " + kind.name, kind.icon, choice.flash == kind.mode) { $0.flash = kind.mode }
        })
        let ratio = UIMenu(title: "화면 비율", options: [.displayInline, .singleSelection], children: Ratio.allCases.map { kind in
            item(kind.rawValue, ["4:3": "rectangle.portrait", "16:9": "iphone", "1:1": "square"][kind.rawValue] ?? "square", choice.ratio == kind) { $0.ratio = kind }
        })
        menu = UIMenu(children: [top, flash, ratio])
    }
}
