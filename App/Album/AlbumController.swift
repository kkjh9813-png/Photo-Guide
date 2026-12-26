import UIKit

/// 찍은 사진 보기, 여러 장 고르기, 저장, 삭제, 구도 살펴보기
final class AlbumController: UIViewController {
    var onClose: (() -> Void)?
    private let album: AlbumStore
    private let guide: Guide
    private let outside: UIImage? // 사진 앱에서 고른 사진. 이 앱에 보관하지 않는다
    private var shot: AlbumStore.Shot?
    private var found = ""  // 빛, 흔들림, 눈 감음 확인 결과
    private var advice: Brain.Advice?

    private let picture = UIImageView()
    private let drawing = GuideView()
    private let message = MessageView()
    private let film = UIScrollView()
    private let tools = UIStackView()
    private let grid = PhotoGrid()          // '선택'을 누르면 열리는 사진 모음
    private let choose = UIButton(type: .custom)
    private let tally = UILabel()
    private var choosing = false
    private let back = UIButton.round("chevron.left", "카메라로 돌아가기", size: 40)

    init(album: AlbumStore, guide: Guide, outside: UIImage?) {
        self.album = album
        self.guide = guide
        self.outside = outside
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .allButUpsideDown }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        overrideUserInterfaceStyle = .dark
        picture.isUserInteractionEnabled = true
        picture.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(tapped)))
        film.showsHorizontalScrollIndicator = false
        tools.distribution = .fillProportionally
        tools.spacing = 8
        for item in [picture, drawing, message, film, grid, tools, back, tally, choose] as [UIView] { view.addSubview(item) }
        back.addAction(UIAction { [weak self] _ in self?.close() }, for: .touchUpInside)
        choose.setTitle("선택", for: .normal)
        choose.titleLabel?.font = .systemFont(ofSize: 14, weight: .semibold)
        choose.backgroundColor = UIColor(white: 0.17, alpha: 1)
        choose.layer.cornerRadius = 18
        choose.isHidden = outside != nil
        choose.addAction(UIAction { [weak self] _ in if let self { self.pickMany(!self.choosing) } }, for: .touchUpInside)
        tally.font = .systemFont(ofSize: 16, weight: .semibold)
        tally.textColor = .white
        tally.textAlignment = .center
        tally.isHidden = true
        grid.isHidden = true
        grid.load = { [weak self] shot, done in self?.album.load(shot, side: 400, done: done) }
        grid.onChange = { [weak self] in self?.buildTools() }
        message.onChange = { [weak self] in self?.view.setNeedsLayout() }
        guide.onStill = { [weak self] advice in
            self?.advice = advice
            self?.refresh()
        }
        guide.onStillChecked = { [weak self] notes in
            self?.found = notes.map(\.text).joined(separator: "\n")
            self?.refresh()
        }
        if let outside { open(outside, scene: "") } else if let first = album.shots.first { open(first) }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        let safe = view.safeAreaInsets, size = view.bounds.size
        let left = safe.left + 12, width = size.width - safe.left - safe.right - 24
        back.center = CGPoint(x: left + 20, y: safe.top + 28)
        choose.frame = CGRect(x: left + width - 52, y: safe.top + 10, width: 52, height: 36)
        tally.frame = CGRect(x: left + 60, y: safe.top + 10, width: width - 120, height: 36)
        let bottom = size.height - max(safe.bottom, 12)
        tools.frame = CGRect(x: left, y: bottom - 44, width: width, height: 44)
        grid.frame = CGRect(x: safe.left, y: safe.top + 56, width: size.width - safe.left - safe.right, height: tools.frame.minY - safe.top - 64)
        let strip: CGFloat = outside == nil ? 60 : 0
        film.frame = CGRect(x: 0, y: tools.frame.minY - 8 - strip, width: size.width, height: strip)
        let wide = size.width > size.height
        let room = CGRect(x: wide ? left + 52 : 0, y: wide ? safe.top + 8 : safe.top + 56,
                          width: wide ? width - 104 : size.width, height: 0)
        let height = film.frame.minY - 8 - room.minY
        let photo = picture.image?.size ?? CGSize(width: 3, height: 4)
        let k = min(room.width / photo.width, height / photo.height)
        let fit = CGSize(width: photo.width * k, height: photo.height * k)
        let next = CGRect(x: room.midX - fit.width / 2, y: room.minY + (height - fit.height) / 2, width: fit.width, height: fit.height)
        if next.size != picture.frame.size {
            drawing.shapes = []
            pending = true
        }
        picture.frame = next
        drawing.frame = next
        message.frame = CGRect(x: next.minX + 12, y: next.maxY - 12 - message.height, width: next.width - 24, height: message.height)
        if pending, let image = picture.image, fit.width > 0 {
            pending = false
            guide.beginStill(image, scene: shot?.scene ?? "", size: fit)
        }
    }
    private var pending = false

    private func refresh() {
        guard let advice else { return }
        drawing.shapes = advice.draw
        message.show(advice.text, advice.tip, light: found, ok: advice.ok)
        view.setNeedsLayout()
    }

    // MARK: 사진 열기

    private func open(_ next: AlbumStore.Shot) {
        guard let image = album.picture(next, side: 1600) else {
            message.brief("이 사진은 열 수 없어요")
            return
        }
        shot = next
        open(image, scene: next.scene)
    }

    private func open(_ image: UIImage, scene: String) {
        picture.image = image
        found = ""
        advice = nil
        drawing.shapes = []
        message.show("사진 살펴보는 중", "")
        pending = true
        buildFilm()
        buildTools()
        view.setNeedsLayout()
    }

    @objc private func tapped(_ gesture: UITapGestureRecognizer) {
        let point = gesture.location(in: picture), size = picture.bounds.size
        guard size.width > 0, size.height > 0 else { return }
        guide.tap(CGPoint(x: point.x / size.width, y: point.y / size.height))
    }

    private var thumbs: [Int: UIImage] = [:]
    private func buildFilm() {
        guard outside == nil else { return }
        film.subviews.forEach { $0.removeFromSuperview() }
        var x: CGFloat = 12
        for item in album.shots {
            let button = UIButton(type: .custom)
            button.frame = CGRect(x: x, y: 2, width: 56, height: 56)
            if thumbs[item.id] == nil { thumbs[item.id] = album.picture(item, side: 170) }
            button.setImage(thumbs[item.id], for: .normal)
            button.imageView?.contentMode = .scaleAspectFill
            button.layer.cornerRadius = 6
            button.clipsToBounds = true
            button.layer.borderWidth = item.id == shot?.id ? 2.5 : 0
            button.layer.borderColor = UIColor.guideYellow.cgColor
            button.accessibilityLabel = "사진"
            button.addAction(UIAction { [weak self] _ in
                if self?.shot?.id != item.id { self?.open(item) }
            }, for: .touchUpInside)
            film.addSubview(button)
            x += 62
        }
        film.contentSize = CGSize(width: x + 6, height: 60)
    }

    // MARK: 여러 장 고르기

    /// 사진 모음을 열거나 닫는다. 톡 누르거나 옆으로 밀어 여러 장을 고른다
    private func pickMany(_ on: Bool) {
        guard on != choosing else { return }
        choosing = on
        if on { grid.fill(album.shots) }
        grid.isHidden = !on
        tally.isHidden = !on
        back.isHidden = on
        for item in [picture, drawing, message, film] as [UIView] { item.isHidden = on }
        choose.setTitle(on ? "취소" : "선택", for: .normal)
        buildTools()
    }

    private func buildPicked() {
        let list = grid.picked, all = list.count == album.shots.count
        tally.text = list.isEmpty ? "사진을 고르세요" : "\(list.count)장 선택"
        add(all ? "모두 해제" : "모두 선택") { $0.grid.pickAll(!all) }
        add("저장", main: true, on: !list.isEmpty) {
            $0.pickMany(false)
            $0.save(list.filter { !$0.saved })
        }
        add("Claude에 묻기", on: !list.isEmpty) { $0.ask(list) }
        add("삭제", on: !list.isEmpty) { $0.confirm("고른 사진 \(list.count)장을 지울까요?", "삭제", list) }
    }

    private func buildTools() {
        tools.arrangedSubviews.forEach { $0.removeFromSuperview() }
        if choosing { return buildPicked() }
        let many = outside == nil && album.shots.count > 1
        if let shot { add("저장", main: true) { $0.album.now(shot).saved ? $0.saveAgain(shot) : $0.save([shot]) } }
        if many { add("모두 저장") { $0.save($0.album.shots.filter { !$0.saved }) } }
        add("Claude에 묻기", main: shot == nil) { $0.ask() }
        if let shot { add("삭제") { $0.confirm("이 사진을 지울까요?", "삭제", [shot]) } }
        if many { add("모두 삭제") { $0.confirm("앱에 있는 사진을 모두 지울까요?", "모두 삭제", $0.album.shots) } }
    }

    private func add(_ title: String, main: Bool = false, on: Bool = true, _ run: @escaping (AlbumController) -> Void) {
        let button = UIButton(type: .custom)
        button.setTitle(title, for: .normal)
        button.titleLabel?.font = .systemFont(ofSize: 14, weight: .semibold)
        button.titleLabel?.adjustsFontSizeToFitWidth = true
        button.setTitleColor(main ? .black : .white, for: .normal)
        button.backgroundColor = main ? .guideYellow : UIColor(white: 0.17, alpha: 1)
        button.layer.cornerRadius = 12
        button.isEnabled = on
        button.alpha = on ? 1 : 0.4
        button.addAction(UIAction { [weak self] _ in if let self { run(self) } }, for: .touchUpInside)
        tools.addArrangedSubview(button)
    }

    // MARK: 저장, 공유, 삭제

    private func save(_ all: [AlbumStore.Shot]) {
        let list = all.filter { !album.saving.contains($0.id) } // 저장하는 중인 사진은 겹쳐 저장하지 않는다
        guard !list.isEmpty else { return message.brief(all.isEmpty ? "이미 모두 저장했어요" : "저장하는 중이에요") }
        album.save(list) { [weak self] ok in
            guard let self else { return }
            if ok {
                if let id = self.shot?.id { self.shot = self.album.shots.first { $0.id == id } }
                self.buildFilm() // 저장하면 파일 이름이 바뀌므로 사진 줄도 새로 만든다
                self.buildTools()
                self.message.brief("사진 앱에 \(list.count)장 저장했어요")
            } else {
                self.message.brief("저장하지 못했어요", "설정 > 앱 > Photo Guide > 사진에서 접근을 허용해주세요", seconds: 4)
            }
        }
    }

    /// 이미 저장한 사진은 물어보고 저장한다. 사진 앱에서 지운 뒤 다시 저장할 수도 있어 막지는 않는다
    private func saveAgain(_ shot: AlbumStore.Shot) {
        let box = UIAlertController(title: "이미 저장한 사진이에요", message: "사진 앱에 한 번 더 저장할까요?", preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "취소", style: .cancel))
        box.addAction(UIAlertAction(title: "저장", style: .default) { [weak self] _ in self?.save([shot]) })
        present(box, animated: true)
    }

    /// 공유 창에서 Claude 앱을 고르면 사진과 질문이 함께 간다. 촬영 시각과 기기 이름은 빼고 보낸다
    private func ask() {
        guard let image = picture.image else { return }
        let what = ["person": "인물 사진", "selfie": "셀카", "cafe": "카페의 음료와 디저트 사진", "wild": "자연 속 인물 사진", "urban": "도시 속 인물 사진", "view": "도시 풍경 사진", "mix": "도시와 자연이 함께 있는 사진", "room": "실내 공간 사진", "land": "풍경 사진", "city": "건물과 도시 사진"][shot?.scene ?? ""] ?? "제가 찍은 사진"
        share([{ image }], what + "이에요. 폰으로 다시 찍는다면 무엇을 바꾸면 좋을지, " + Self.wish)
    }
    private func ask(_ list: [AlbumStore.Shot]) {
        let what = list.count == 1 ? "제가 찍은 사진이에요. " : "제가 찍은 사진 \(list.count)장이에요. 가장 잘 나온 사진을 고르고, "
        share(list.map { shot in { self.album.picture(shot, side: 1600) } }, what + "폰으로 다시 찍는다면 무엇을 바꾸면 좋을지, " + Self.wish)
    }
    private static let wish = "지금 바로 할 수 있는 행동 3가지를 효과가 큰 순서로 짧게 알려주세요. 서는 위치, 폰 높이와 각도, 빛, 배경 정리를 봐주세요."

    private func share(_ images: [() -> UIImage?], _ text: String) {
        var files: [URL] = []
        for (i, read) in images.enumerated() {
            let made: Bool = autoreleasepool { // 여러 장이어도 한 장씩만 메모리에 올린다
                guard let image = read() else { return false }
                let clean = UIGraphicsImageRenderer(size: image.size, format: .init(for: UITraitCollection(displayScale: 1)))
                    .jpegData(withCompressionQuality: 0.9) { _ in image.draw(at: .zero) }
                let file = FileManager.default.temporaryDirectory.appending(path: images.count == 1 ? "photo-guide.jpg" : "photo-guide-\(i + 1).jpg")
                guard (try? clean.write(to: file, options: .atomic)) != nil else { return false }
                files.append(file)
                return true
            }
            if !made {
                files.forEach { try? FileManager.default.removeItem(at: $0) }
                return tell("공유할 사진을 만들지 못했어요")
            }
        }
        UIPasteboard.general.string = text
        let sheet = UIActivityViewController(activityItems: files as [Any] + [text], applicationActivities: nil)
        sheet.completionWithItemsHandler = { _, _, _, _ in files.forEach { try? FileManager.default.removeItem(at: $0) } }
        present(sheet, animated: true)
    }

    /// 알림은 사진 위에 보이므로 여러 장 고르기를 닫고 알린다
    private func tell(_ text: String, _ detail: String = "", seconds: TimeInterval = 2) {
        pickMany(false)
        message.brief(text, detail, seconds: seconds)
    }

    private func confirm(_ question: String, _ action: String, _ list: [AlbumStore.Shot]) {
        guard !list.contains(where: { album.saving.contains($0.id) }) else { return tell("저장하는 중이에요", "잠시 뒤에 다시 눌러주세요") }
        var words: [String] = []
        if list.contains(where: album.linked) { words.append("갤러리(사진 앱)에서도 함께 지워요. 아이폰이 한 번 더 물어봐요.") }
        let old = list.filter(album.unlinked).count
        if old > 0 { words.append("이전 버전에서 저장한 \(old)장은 갤러리에 남아요.") }
        if list.contains(where: { !album.now($0).saved }) { words.append("사진 앱에 저장하지 않은 사진은 되돌릴 수 없어요.") }
        let box = UIAlertController(title: question, message: words.joined(separator: "\n"), preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "취소", style: .cancel))
        box.addAction(UIAlertAction(title: action, style: .destructive) { [weak self] _ in self?.remove(list) })
        present(box, animated: true)
    }

    private func remove(_ list: [AlbumStore.Shot]) {
        let place = album.shots.firstIndex { $0.id == shot?.id } ?? 0
        album.delete(list) { [weak self] answer in
            guard let self else { return }
            switch answer {
            case .done: self.removed(place)
            case .cancelled: if !self.choosing { self.message.brief("지우지 않았어요", "앱과 갤러리에 그대로 있어요") } // 고르던 중이면 고른 것을 그대로 둔다
            case .failed: self.tell("지우지 못했어요", "앱과 갤러리에 그대로 있어요. 잠시 뒤에 다시 해주세요", seconds: 4)
            case .denied: self.askAccess(list, place)
            }
        }
    }

    private func removed(_ place: Int) {
        pickMany(false)
        guard !album.shots.isEmpty else { return close() }
        open(album.shots.first { $0.id == shot?.id } ?? album.shots[min(place, album.shots.count - 1)]) // 보던 사진이 남아 있으면 그대로 본다
    }

    /// 갤러리 권한이 없으면 앱에서만 지울지 물어본다
    private func askAccess(_ list: [AlbumStore.Shot], _ place: Int) {
        let box = UIAlertController(title: "갤러리에서는 지울 수 없어요", message: "함께 지우려면 설정 > 앱 > Photo Guide > 사진에서 '전체 접근'을 허용해주세요", preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "설정 열기", style: .default) { _ in
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        })
        box.addAction(UIAlertAction(title: "앱에서만 지우기", style: .destructive) { [weak self] _ in
            guard let self else { return }
            list.forEach(self.album.remove)
            self.removed(place)
        })
        box.addAction(UIAlertAction(title: "취소", style: .cancel))
        present(box, animated: true)
    }

    private func close() {
        guide.onStill = nil
        guide.onStillChecked = nil
        dismiss(animated: true)
        onClose?()
    }
}
