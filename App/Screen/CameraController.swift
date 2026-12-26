import AVFoundation
import AVKit
import PhotosUI
import UIKit

/// 카메라 화면. 배치와 손동작, 버튼을 각 기능에 연결한다
final class CameraController: UIViewController {
    private let camera = Camera()
    private let guide = Guide()
    private let album = AlbumStore()

    private let stage = PreviewView()
    private let drawing = GuideView()
    private let message = MessageView()
    private let zoomBar = ZoomBar()
    private let focusBox = FocusBox()
    private let modeBar = ModeBar()
    private let shutter = ShutterButton()
    private let flash = UIView()
    private let thumb = UIButton(type: .custom)
    private let count = PillLabel()
    private let flip = UIButton.round("arrow.triangle.2.circlepath", "앞뒤 카메라 전환", size: 48)
    private let guideButton = UIButton.round("grid", "구도 안내", size: 40)
    private let pick = UIButton.round("photo.on.rectangle", "사진 고르기", size: 40)
    private let wipe = UIButton(type: .custom)
    private let example = ExampleView()
    private let lockLabel = PillLabel()
    private let sceneMenu = SceneMenu()

    private var zoom: CGFloat = 1
    private var low: CGFloat = 1 // 가장 넓은 배율
    private var pinchStart: CGFloat = 1
    private var dragStart: (y: CGFloat, bias: Float)?
    private var guiding = true
    private var showingAlbum = false

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .allButUpsideDown }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        build()
        connect()
        addGestures()
        addShootButtons()
        refreshThumb()
        guide.facingFront = { [weak camera = self.camera] in camera?.position == .front }
        guide.watchTilt(true)
        camera.start(frames: guide, on: guide.queue)
    }

    #if DEBUG
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if SelfCheck.deleteWanted { return SelfCheck.deleting(on: self) }
        if SelfCheck.wanted, presentedViewController == nil { DispatchQueue.main.asyncAfter(deadline: .now() + 2) { SelfCheck.run(on: self) } }
    }
    #endif

    // MARK: 배치

    private func build() {
        stage.preview.session = camera.session
        stage.preview.videoGravity = .resizeAspectFill
        stage.clipsToBounds = true
        camera.previewLayer = stage.preview
        flash.backgroundColor = .black
        flash.alpha = 0
        flash.isUserInteractionEnabled = false
        for item in [drawing, focusBox, flash, message, zoomBar, wipe, example] as [UIView] { stage.addSubview(item) }
        for item in [stage, modeBar, thumb, shutter, flip, guideButton, sceneMenu, lockLabel, pick, count] as [UIView] { view.addSubview(item) }

        thumb.frame.size = CGSize(width: 48, height: 48)
        thumb.backgroundColor = UIColor(white: 0.17, alpha: 1)
        thumb.layer.cornerRadius = 8
        thumb.clipsToBounds = true
        thumb.imageView?.contentMode = .scaleAspectFill
        thumb.accessibilityLabel = "찍은 사진 보기"
        count.font = .systemFont(ofSize: 11, weight: .bold)
        count.backgroundColor = .guideYellow
        count.textColor = .black
        count.layer.cornerRadius = 11
        count.isUserInteractionEnabled = false

        lockLabel.font = .systemFont(ofSize: 13, weight: .bold)
        lockLabel.text = "초점·밝기 고정"
        lockLabel.backgroundColor = .guideYellow
        lockLabel.textColor = .black
        lockLabel.isHidden = true

        wipe.setTitle("표시 지우기", for: .normal)
        wipe.titleLabel?.font = .systemFont(ofSize: 13, weight: .semibold)
        wipe.backgroundColor = UIColor.black.withAlphaComponent(0.6)
        wipe.layer.cornerRadius = 16
        wipe.isHidden = true
        guideButton.tintColor = .guideYellow
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        let size = view.bounds.size, safe = view.window?.safeAreaInsets ?? view.safeAreaInsets
        var panel: CGRect // 촬영 버튼이 놓이는 곳
        if size.width < size.height {
            let height = size.width * 4 / 3
            let top = min(safe.top + 48, max(0, size.height - height - 170))
            stage.frame = CGRect(x: 0, y: top, width: size.width, height: height)
            guideButton.center = CGPoint(x: 34, y: top - 24)
            pick.center = CGPoint(x: size.width - 34, y: top - 24)
            place(sceneMenu, CGPoint(x: size.width / 2, y: top - 24), width: size.width - 124)
            place(lockLabel, CGPoint(x: size.width / 2, y: top + 64))
            let end = size.height - max(safe.bottom, 8)
            panel = CGRect(x: 0, y: stage.frame.maxY, width: size.width, height: end - stage.frame.maxY)
            modeBar.frame = CGRect(x: 0, y: panel.minY + 4, width: panel.width, height: 40)
            panel = panel.inset(by: UIEdgeInsets(top: 44, left: 0, bottom: 0, right: 0))
        } else {
            let width = min(size.height * 4 / 3, size.width - safe.left - safe.right - 190)
            stage.frame = CGRect(x: safe.left, y: (size.height - width * 3 / 4) / 2, width: width, height: width * 3 / 4)
            panel = CGRect(x: stage.frame.maxX, y: 0, width: size.width - safe.right - stage.frame.maxX, height: size.height)
            guideButton.center = CGPoint(x: panel.minX + 34, y: 36)
            pick.center = CGPoint(x: panel.maxX - 34, y: 36)
            place(sceneMenu, CGPoint(x: panel.midX, y: 84), width: panel.width - 16)
            place(lockLabel, CGPoint(x: panel.midX, y: 124))
            modeBar.frame = CGRect(x: panel.minX, y: size.height - 64, width: panel.width, height: 40)
        }
        let gap = min(panel.width * 0.34, 135)
        shutter.center = CGPoint(x: panel.midX, y: panel.midY)
        thumb.center = CGPoint(x: panel.midX - gap, y: panel.midY)
        flip.center = CGPoint(x: panel.midX + gap, y: panel.midY)
        place(count, CGPoint(x: thumb.frame.maxX, y: thumb.frame.minY))

        drawing.frame = stage.bounds
        flash.frame = stage.bounds
        layoutStage()
        if !showingAlbum { guide.setSize(stage.bounds.size) }
    }

    private func place(_ item: UIView, _ center: CGPoint, width: CGFloat = 220) {
        let fit = item.sizeThatFits(CGSize(width: width, height: 60))
        item.bounds.size = CGSize(width: min(fit.width, width), height: fit.height)
        item.center = center
    }

    private func layoutStage() {
        let area = stage.bounds
        let text = message.systemLayoutSizeFitting(
            CGSize(width: area.width - 32, height: 0),
            withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel)
        // 안내 문구는 줌 버튼 바로 위에 놓는다
        message.frame = CGRect(x: 16, y: area.height - 64 - text.height, width: area.width - 32, height: text.height)
        let bar = zoomBar.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
        example.place(in: area)
        zoomBar.frame = CGRect(x: (area.width - bar.width) / 2, y: area.height - 56, width: bar.width, height: 46)
        wipe.frame = CGRect(x: (area.width - 104) / 2, y: 12, width: 104, height: 32)
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        drawing.shapes = []
        release()
    }

    // MARK: 연결

    private func connect() {
        message.onChange = { [weak self] in self?.layoutStage() }
        guide.onLive = { [weak self] advice in self?.show(advice) }
        guide.light = { [weak camera = self.camera] in camera?.light() ?? (0, 0) }
        guide.onShotChecked = { [weak self] notes in
            guard let self, !self.showingAlbum, let note = notes.first else { return }
            self.message.brief(note.text, note.tip, seconds: 3.5)
            self.layoutStage()
            UINotificationFeedbackGenerator().notificationOccurred(.warning)
        }
        camera.onZoom = { [weak self] zoom, range in
            guard let self else { return }
            self.zoom = zoom
            self.zoomBar.update(zoom: zoom, low: range.lowerBound)
            self.low = range.lowerBound
            self.guide.setZoom(zoom, low: self.low, moving: self.pinching)
            self.layoutStage()
        }
        camera.onSceneMoved = { [weak self] in
            guard let self, !self.focusBox.locked else { return }
            self.release()
        }
        camera.onShutter = { [weak self] in
            guard let self else { return }
            self.flash.alpha = 1
            UIView.animate(withDuration: 0.25) { self.flash.alpha = 0 }
        }
        camera.onPhoto = { [weak self] data in
            guard let self else { return }
            self.shotCount += 1
            self.guide.shot()
            self.guide.checkShot(data, number: self.shotCount)
            self.keep(data)
        }
        camera.onFail = { [weak self] title, detail in self?.message.brief(title, detail, seconds: 6) }

        zoomBar.onPick = { [weak self] value in self?.camera.zoom(to: value, smooth: true) }
        zoomBar.onSlide = { [weak self] value, ended in
            self?.pinching = !ended
            self?.camera.zoom(to: value, smooth: false)
        }
        guide.menu { [weak self] in self?.sceneMenu.fill($0) }
        sceneMenu.onPick = { [weak self] scene, mode in self?.choose(scene, mode) }
        example.onPick = { [weak self] scene, mode in self?.choose(scene, mode) }
        modeBar.onPick = { [weak self] key in self?.guide.mode(key) }
        shutter.addAction(UIAction { [weak self] _ in self?.shoot() }, for: .touchUpInside)
        flip.addAction(UIAction { [weak self] _ in
            self?.release()
            self?.camera.flip()
        }, for: .touchUpInside)
        guideButton.addAction(UIAction { [weak self] _ in self?.toggleGuide() }, for: .touchUpInside)
        wipe.addAction(UIAction { [weak self] _ in self?.guide.wipe() }, for: .touchUpInside)
        thumb.addAction(UIAction { [weak self] _ in self?.openAlbum() }, for: .touchUpInside)
        pick.addAction(UIAction { [weak self] _ in self?.pickPhoto() }, for: .touchUpInside)
    }

    /// 위쪽 메뉴나 설명 카드의 제안에서 구도를 골랐을 때
    private func choose(_ scene: String, _ mode: String) {
        sceneMenu.update(scene: scene, mode: mode)
        picking = Date() // 바로 앞 화면의 늦은 답이 메뉴를 되돌리지 않게 한다
        guide.pick(scene, mode)
        if !guiding { toggleGuide() }
    }

    private var scene = "free"
    private var picking = Date.distantPast
    private var shotCount = 0
    private var pinching = false {
        didSet { if pinching != oldValue { guide.setZoom(zoom, low: low, moving: pinching) } }
    }

    private func show(_ advice: Brain.Advice) {
        guard !showingAlbum else { return }
        scene = advice.scene
        drawing.shapes = advice.draw
        message.show(advice.text, advice.tip, light: advice.light, ok: advice.ok)
        example.update(advice.example, visible: guiding && advice.settled)
        shutter.good = advice.ok
        modeBar.update(advice.modes)
        if Date().timeIntervalSince(picking) > 0.5 {
            sceneMenu.update(scene: advice.picked, mode: advice.picked.isEmpty ? "auto" : advice.modes.first(where: \.on)?.key ?? "auto")
        }
        zoomBar.suggest(CGFloat(advice.zoom))
        wipe.isHidden = !(advice.marked && guiding)
        layoutStage()
    }

    private func toggleGuide() {
        guiding.toggle()
        guide.setOn(guiding)
        guideButton.tintColor = guiding ? .guideYellow : .white
        modeBar.isHidden = !guiding
        if !guiding {
            example.close()
            example.isHidden = true
        }
    }

    // MARK: 촬영

    private func shoot() {
        guard !showingAlbum, presentedViewController == nil else { return }
        camera.shoot()
    }

    /// 카메라 컨트롤 버튼과 음량 버튼으로도 찍는다
    private func addShootButtons() {
        let press = AVCaptureEventInteraction { [weak self] event in
            if event.phase == .ended { self?.shoot() }
        }
        view.addInteraction(press)
    }

    /// 앱에 보관하고 사진 앱에도 바로 저장한다. 저장하지 못한 사진은 앱에 남고 개수로 보인다
    func keep(_ data: Data) {
        guard album.add(data, scene: scene), let shot = album.shots.first else {
            message.brief("사진을 보관하지 못했어요", "저장 공간이 남아 있는지 확인해주세요")
            return
        }
        album.save([shot]) { [weak self] ok in
            guard let self else { return }
            self.refreshCount()
            guard !ok, !self.toldSaveFail, !self.showingAlbum else { return }
            self.toldSaveFail = true // 찍을 때마다 되풀이하지 않는다
            self.message.brief("사진 앱에 저장하지 못했어요", "설정 > 앱 > Photo Guide > 사진에서 접근을 허용해주세요", seconds: 4)
        }
        refreshThumb()
    }
    private var toldSaveFail = false

    // MARK: 손동작

    private func addGestures() {
        let tap = UITapGestureRecognizer(target: self, action: #selector(tapped))
        let hold = UILongPressGestureRecognizer(target: self, action: #selector(held))
        hold.minimumPressDuration = Config.longPressSeconds
        let drag = UIPanGestureRecognizer(target: self, action: #selector(dragged))
        drag.maximumNumberOfTouches = 1
        let pinch = UIPinchGestureRecognizer(target: self, action: #selector(pinched))
        for gesture in [tap, hold, drag, pinch] as [UIGestureRecognizer] {
            gesture.delegate = self
            stage.addGestureRecognizer(gesture)
        }
    }

    @objc private func tapped(_ gesture: UITapGestureRecognizer) {
        let point = gesture.location(in: stage)
        aim(point, lock: false)
        guide.tap(CGPoint(x: point.x / stage.bounds.width, y: point.y / stage.bounds.height))
    }

    /// 꾹 누르면 고정, 누른 채 위아래로 밀면 밝기 조절
    @objc private func held(_ gesture: UILongPressGestureRecognizer) {
        let point = gesture.location(in: stage)
        switch gesture.state {
        case .began:
            aim(point, lock: true)
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            dragStart = (point.y, 0)
        case .changed: brighten(point.y)
        default: dragStart = nil
        }
    }

    /// 네모가 보일 때 위아래로 밀면 밝기 조절
    @objc private func dragged(_ gesture: UIPanGestureRecognizer) {
        guard focusBox.active else { return }
        let point = gesture.location(in: stage)
        switch gesture.state {
        case .began: dragStart = (point.y, focusBox.bias)
        case .changed: brighten(point.y)
        default: dragStart = nil
        }
    }

    private func brighten(_ y: CGFloat) {
        guard let dragStart, abs(y - dragStart.y) > 6 || focusBox.bias != dragStart.bias else { return }
        let range = Config.brightnessRange
        let bias = min(max(dragStart.bias - Float((y - dragStart.y) / 70), range.lowerBound), range.upperBound)
        focusBox.set(bias: bias)
        focusBox.wake()
        camera.brighten(bias)
    }

    private func aim(_ point: CGPoint, lock: Bool) {
        focusBox.show(at: point, locked: lock)
        lockLabel.isHidden = !lock
        camera.focus(at: stage.preview.captureDevicePointConverted(fromLayerPoint: point), lock: lock)
    }

    private func release() {
        guard focusBox.active else { return }
        focusBox.hide()
        lockLabel.isHidden = true
        camera.reset()
    }

    @objc private func pinched(_ gesture: UIPinchGestureRecognizer) {
        switch gesture.state {
        case .began:
            pinchStart = zoom
            pinching = true
        case .changed: camera.zoom(to: pinchStart * gesture.scale, smooth: false)
        default: pinching = false
        }
    }

    // MARK: 앨범

    private func refreshThumb() {
        let first = album.shots.first
        thumb.setImage(first.flatMap { album.picture($0, side: 160) }, for: .normal)
        refreshCount()
    }

    private func refreshCount() {
        let left = album.shots.filter { !$0.saved && !album.saving.contains($0.id) }.count
        count.text = "\(left)"
        count.isHidden = left == 0
        view.setNeedsLayout()
    }

    private func openAlbum() {
        guard !album.shots.isEmpty else { return message.brief("아직 찍은 사진이 없어요") }
        present(AlbumController(album: album, guide: guide, outside: nil))
    }

    private func present(_ screen: AlbumController) {
        showingAlbum = true
        release()
        camera.pause()
        guide.watchTilt(false)
        screen.onClose = { [weak self] in
            guard let self else { return }
            self.showingAlbum = false
            self.drawing.shapes = []
            self.guide.beginLive(size: self.stage.bounds.size)
            self.camera.resume()
            self.guide.watchTilt(true)
            self.refreshThumb()
        }
        screen.modalPresentationStyle = .fullScreen
        present(screen, animated: true)
    }

    private func pickPhoto() {
        var setup = PHPickerConfiguration()
        setup.filter = .images
        let picker = PHPickerViewController(configuration: setup)
        picker.delegate = self
        present(picker, animated: true)
    }
}

extension CameraController: UIGestureRecognizerDelegate {
    // 버튼과 줌 줄 위에서는 초점 동작을 하지 않는다
    func gestureRecognizer(_ gesture: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
        guard let target = touch.view else { return true }
        return !target.isDescendant(of: zoomBar) && !target.isDescendant(of: example) && !(target is UIControl)
    }
}

extension CameraController: PHPickerViewControllerDelegate {
    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true) { [weak self] in self?.load(results.first?.itemProvider) }
    }

    private func load(_ source: NSItemProvider?) {
        guard let source, source.canLoadObject(ofClass: UIImage.self) else { return }
        source.loadObject(ofClass: UIImage.self) { [weak self] object, _ in
            let image = object as? UIImage
            DispatchQueue.main.async {
                guard let self else { return }
                if let image {
                    self.present(AlbumController(album: self.album, guide: self.guide, outside: image))
                } else {
                    self.message.brief("이 사진은 열 수 없어요", "다른 사진을 골라주세요")
                }
            }
        }
    }
}
