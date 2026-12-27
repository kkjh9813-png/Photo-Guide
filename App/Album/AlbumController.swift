import PhotosUI
import UIKit

/// 찍은 사진 화면. 처음에는 사진 모음이 바둑판으로 보이고, 하나를 누르면 그 사진만 크게 보인다.
/// 구도 제안은 위쪽 가운데 버튼을 눌렀을 때만 보인다
final class AlbumController: UIViewController {
    var onClose: (() -> Void)?
    private let album: AlbumStore
    private let guide: Guide
    private var outside: UIImage? // 갤러리에서 고른 사진. 이 앱에 보관하지 않는다
    private var shot: AlbumStore.Shot? // 크게 보고 있는 사진. outside도 없으면 사진 모음이 보인다
    private var found = ""  // 빛, 흔들림, 눈 감음 확인 결과
    private var advice: Brain.Advice?

    private let picture = UIImageView()
    private let drawing = GuideView()
    private let message = MessageView()
    private let film = UIScrollView()
    private let tools = UIStackView()
    private let grid = PhotoGrid()
    private let empty = UILabel()
    private let choose = AlbumController.pill("선택")
    private let suggest = AlbumController.pill("구도 제안")
    private let gallery = UIButton.round("photo.on.rectangle", "갤러리에서 사진 고르기", size: 40)
    private let tally = UILabel()
    private var choosing = false
    private var asking = false // 구도 제안을 보는 중
    private let back = UIButton.round("chevron.left", "카메라로 돌아가기", size: 40)
    private var viewing: Bool { shot != nil || outside != nil }

    init(album: AlbumStore, guide: Guide) {
        self.album = album
        self.guide = guide
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError("코드로만 만든다") }

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .allButUpsideDown }

    private static func pill(_ title: String) -> UIButton {
        let button = UIButton(type: .custom)
        button.setTitle(title, for: .normal)
        button.titleLabel?.font = .systemFont(ofSize: 14, weight: .semibold)
        button.backgroundColor = UIColor(white: 0.17, alpha: 1)
        button.layer.cornerRadius = 18
        return button
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        overrideUserInterfaceStyle = .dark
        picture.isUserInteractionEnabled = true
        picture.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(tapped)))
        film.showsHorizontalScrollIndicator = false
        tools.distribution = .fillProportionally
        tools.spacing = 8
        for item in [picture, drawing, film, grid, empty, message, tools, back, tally, choose, gallery, suggest] as [UIView] { view.addSubview(item) }
        back.addAction(UIAction { [weak self] _ in if let self { self.viewing ? self.showAll() : self.close() } }, for: .touchUpInside)
        choose.addAction(UIAction { [weak self] _ in if let self { self.pickMany(!self.choosing) } }, for: .touchUpInside)
        suggest.addAction(UIAction { [weak self] _ in if let self { self.askGuide(!self.asking) } }, for: .touchUpInside)
        gallery.addAction(UIAction { [weak self] _ in self?.pickPhoto() }, for: .touchUpInside)
        tally.font = .systemFont(ofSize: 16, weight: .semibold)
        tally.textColor = .white
        tally.textAlignment = .center
        empty.text = "아직 찍은 사진이 없어요"
        empty.font = .systemFont(ofSize: 15, weight: .medium)
        empty.textColor = UIColor(white: 1, alpha: 0.6)
        empty.textAlignment = .center
        grid.load = { [weak self] shot, done in self?.album.load(shot, side: 400, done: done) }
        grid.onChange = { [weak self] in self?.buildTools() }
        grid.onOpen = { [weak self] shot in self?.open(shot) }
        message.onChange = { [weak self] in self?.view.setNeedsLayout() }
        guide.onStill = { [weak self] advice in
            self?.advice = advice
            self?.refresh()
        }
        guide.onStillChecked = { [weak self] notes in
            self?.found = notes.map(\.text).joined(separator: "\n")
            self?.refresh()
        }
        showAll()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        let safe = view.safeAreaInsets, size = view.bounds.size, wide = size.width > size.height
        let left = safe.left + 12, width = size.width - safe.left - safe.right - 24
        back.center = CGPoint(x: left + 20, y: safe.top + 28)
        choose.frame = CGRect(x: left + width - 52, y: safe.top + 10, width: 52, height: 36)
        gallery.center = CGPoint(x: choose.isHidden ? left + width - 20 : choose.frame.minX - 28, y: safe.top + 28)
        tally.frame = CGRect(x: left + 100, y: safe.top + 10, width: width - 200, height: 36)
        // 폰을 눕히면 위쪽에 자리가 없어 사진 옆으로 비킨다
        suggest.frame = CGRect(x: wide ? left + width - 84 : size.width / 2 - 42, y: safe.top + 10, width: 84, height: 36)
        let bottom = size.height - max(safe.bottom, 12)
        tools.frame = CGRect(x: left, y: bottom - 44, width: width, height: 44)
        grid.frame = CGRect(x: safe.left, y: safe.top + 56, width: size.width - safe.left - safe.right, height: tools.frame.minY - safe.top - 64)
        empty.frame = grid.frame
        let strip: CGFloat = outside == nil ? 60 : 0
        film.frame = CGRect(x: 0, y: tools.frame.minY - 8 - strip, width: size.width, height: strip)
        if let spot = filmSpot {
            filmSpot = nil
            film.scrollRectToVisible(spot, animated: false)
        }
        let side: CGFloat = wide ? 92 : 0
        let room = CGRect(x: wide ? left + side : 0, y: wide ? safe.top + 8 : safe.top + 56,
                          width: wide ? width - side * 2 : size.width, height: 0)
        let height = film.frame.minY - 8 - room.minY
        let photo = picture.image?.size ?? CGSize(width: 3, height: 4)
        let k = min(room.width / photo.width, height / photo.height)
        let fit = CGSize(width: photo.width * k, height: photo.height * k)
        let next = CGRect(x: room.midX - fit.width / 2, y: room.minY + (height - fit.height) / 2, width: fit.width, height: fit.height)
        if next.size != picture.frame.size, asking {
            drawing.shapes = []
            pending = true
        }
        picture.frame = next
        drawing.frame = next
        let area = viewing ? next : grid.frame
        message.frame = CGRect(x: area.minX + 12, y: area.maxY - 12 - message.height, width: area.width - 24, height: message.height)
        if pending, let image = picture.image, fit.width > 0 {
            pending = false
            guide.beginStill(image, scene: shot?.scene ?? "", size: fit)
        }
    }
    private var pending = false

    private func refresh() {
        guard asking, let advice else { return }
        drawing.shapes = advice.draw
        message.show(advice.text, advice.tip, light: found, ok: advice.ok)
        view.setNeedsLayout()
    }

    /// 사진만 보다가 버튼을 누르면 더 좋은 구도를 알려 준다. 다시 누르면 사진만 남는다
    private func askGuide(_ on: Bool) {
        asking = on
        pending = on
        advice = nil
        found = ""
        drawing.shapes = []
        suggest.backgroundColor = on ? .guideYellow : UIColor(white: 0.17, alpha: 1)
        suggest.setTitleColor(on ? .black : .white, for: .normal)
        suggest.isSelected = on
        if on { message.show("사진 살펴보는 중", "") } else { message.clear() }
        view.setNeedsLayout()
    }

    // MARK: 사진 모음과 사진 한 장

    /// 사진 모음을 보인다
    private func showAll() {
        shot = nil
        outside = nil
        picture.image = nil
        askGuide(false)
        grid.fill(album.shots)
        arrange()
    }

    private func arrange() {
        for item in [picture, drawing, film, suggest] as [UIView] { item.isHidden = !viewing }
        film.isHidden = !viewing || outside != nil
        grid.isHidden = viewing
        empty.isHidden = viewing || !album.shots.isEmpty
        choose.isHidden = viewing || album.shots.isEmpty
        gallery.isHidden = viewing || choosing
        tally.isHidden = viewing
        tally.text = "찍은 사진"
        back.isHidden = choosing
        back.accessibilityLabel = viewing ? "사진 모음으로 돌아가기" : "카메라로 돌아가기"
        buildTools()
        view.setNeedsLayout()
    }

    private func open(_ next: AlbumStore.Shot) {
        guard let image = album.picture(next, side: 1600) else { return message.brief("이 사진은 열 수 없어요") }
        outside = nil
        shot = album.now(next)
        open(image)
    }

    private func open(_ image: UIImage) {
        picture.image = image
        askGuide(false)
        buildFilm()
        arrange()
    }

    @objc private func tapped(_ gesture: UITapGestureRecognizer) {
        let point = gesture.location(in: picture), size = picture.bounds.size
        guard asking, size.width > 0, size.height > 0 else { return }
        guide.tap(CGPoint(x: point.x / size.width, y: point.y / size.height))
    }

    private var filmSpot: CGRect? // 보고 있는 사진이 사진 줄에서 보이게 옮길 자리
    private var thumbs: [Int: UIImage] = [:]
    private func buildFilm() {
        guard shot != nil else { return }
        film.subviews.forEach { $0.removeFromSuperview() }
        var x: CGFloat = 12
        for item in album.shots {
            let button = UIButton(type: .custom)
            button.frame = CGRect(x: x, y: 2, width: 56, height: 56)
            if let small = thumbs[item.id] { button.setImage(small, for: .normal) } else {
                album.load(item, side: 170) { [weak self, weak button] image in
                    self?.thumbs[item.id] = image
                    button?.setImage(image, for: .normal)
                }
            }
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
            if item.id == shot?.id { filmSpot = button.frame.insetBy(dx: -70, dy: 0) }
            x += 62
        }
        film.contentSize = CGSize(width: x + 6, height: 60)
    }

    // MARK: 여러 장 고르기

    /// 사진 모음에서 고르기를 켜거나 끈다. 톡 누르거나 옆으로 밀어 여러 장을 고른다
    private func pickMany(_ on: Bool) {
        guard on != choosing else { return }
        choosing = on
        grid.picking = on
        if !on { grid.fill(album.shots) }
        choose.setTitle(on ? "취소" : "선택", for: .normal)
        arrange()
    }

    private func buildPicked() {
        let list = grid.picked.map(album.now), all = list.count == album.shots.count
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
        // 사진 모음에서는 한 장만 있어도 '모두'로 다룬다
        let many = outside == nil && album.shots.count > (viewing ? 1 : 0)
        if let shot { add("저장", main: true) { $0.album.now(shot).saved ? $0.saveAgain(shot) : $0.save([shot]) } }
        if many { add("모두 저장") { $0.save($0.album.shots.filter { !$0.saved }) } }
        if viewing { add("Claude에 묻기", main: shot == nil) { $0.ask() } }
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
                self.shot = self.shot.map(self.album.now) // 저장하면 파일 이름이 바뀌므로 다시 찾는다
                self.buildFilm()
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

    /// 알림이 고르던 사진을 가리지 않게 여러 장 고르기를 닫고 알린다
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
        viewing ? open(album.shots[min(place, album.shots.count - 1)]) : showAll() // 크게 보던 사진을 지우면 다음 사진을 연다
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

// 갤러리에서 한 장 골라 살펴보기. 아이폰이 고르는 창을 띄우므로 고른 사진만 받는다
extension AlbumController: PHPickerViewControllerDelegate {
    private func pickPhoto() {
        var setup = PHPickerConfiguration()
        setup.filter = .images
        let picker = PHPickerViewController(configuration: setup)
        picker.delegate = self
        present(picker, animated: true)
    }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true) { [weak self] in self?.load(results.first?.itemProvider) }
    }

    private func load(_ source: NSItemProvider?) {
        guard let source, source.canLoadObject(ofClass: UIImage.self) else { return }
        source.loadObject(ofClass: UIImage.self) { [weak self] object, _ in
            let image = object as? UIImage
            DispatchQueue.main.async {
                guard let self else { return }
                guard let image else { return self.message.brief("이 사진은 열 수 없어요", "다른 사진을 골라주세요") }
                self.shot = nil
                self.outside = image
                self.open(image)
            }
        }
    }
}
