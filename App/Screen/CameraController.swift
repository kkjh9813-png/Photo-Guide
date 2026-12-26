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
    private let settings = QuickMenu()
    private let overlay = PassView() // 안내 문구와 구도 그림. 폰을 돌리면 이것만 돈다
    private let burstLabel = PillLabel()
    private let pick = UIButton.round("photo.on.rectangle", "사진 고르기", size: 40)
    private let wipe = UIButton(type: .custom)
    private let example = ExampleView()
    private let lockLabel = PillLabel()
    private let sceneMenu = SceneMenu()

    private var zoom: CGFloat = 1
    private var range: ClosedRange<CGFloat> = 1...1 // 쓸 수 있는 배율
    private(set) var angle = 0 // 안내를 돌린 각도
    private var turned = 0 // 화면에 반영한 각도
    private var margin: (top: CGFloat, bottom: CGFloat) = (0, 64) // 화면 위에 겹친 버튼 줄의 높이
    private var pinchStart: CGFloat = 1
    private var dragStart: (y: CGFloat, bias: Float)?
    private var guiding: Bool { settings.choice.guide }
    private var showingAlbum = false

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }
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

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        lockUpright()
        #if DEBUG
        if SelfCheck.deleteWanted { return SelfCheck.deleting(on: self) }
        if SelfCheck.dragWanted { return SelfCheck.dragging(on: self) }
        if SelfCheck.wanted, presentedViewController == nil { DispatchQueue.main.asyncAfter(deadline: .now() + 2) { SelfCheck.run(on: self) } }
        #endif
    }

    /// 카메라 화면은 세로로 고정한다. 앨범을 열 때만 풀어 준다
    private func lockUpright() {
        AppDelegate.upright = true
        view.window?.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
    }

    // MARK: 배치

    private func build() {
        stage.preview.session = camera.session
        stage.preview.videoGravity = .resizeAspectFill
        stage.clipsToBounds = true
        camera.previewLayer = stage.preview
        flash.backgroundColor = .black
        flash.alpha = 0
        flash.isUserInteractionEnabled = false
        for item in [drawing, message, example] as [UIView] { overlay.addSubview(item) }
        for item in [focusBox, flash, wipe, overlay, zoomBar] as [UIView] { stage.addSubview(item) }
        for item in [stage, modeBar, thumb, shutter, flip, settings, sceneMenu, lockLabel, burstLabel, pick, count] as [UIView] { view.addSubview(item) }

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
        burstLabel.font = .monospacedDigitSystemFont(ofSize: 22, weight: .bold)
        burstLabel.backgroundColor = .guideYellow
        burstLabel.textColor = .black
        burstLabel.isHidden = true
        burstLabel.isUserInteractionEnabled = false

        wipe.setTitle("표시 지우기", for: .normal)
        wipe.titleLabel?.font = .systemFont(ofSize: 13, weight: .semibold)
        wipe.backgroundColor = UIColor.black.withAlphaComponent(0.6)
        wipe.layer.cornerRadius = 16
        wipe.isHidden = true
        guide.setGrid(settings.choice.grid)
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        // 이 화면은 늘 세로다. 폰을 돌리면 안내만 돈다 (turn)
        let size = CGSize(width: min(view.bounds.width, view.bounds.height), height: max(view.bounds.width, view.bounds.height))
        let safe = view.window?.safeAreaInsets ?? view.safeAreaInsets
        // 버튼 자리는 4:3을 기준으로 잡는다. 16:9는 화면 폭을 꽉 채우고, 촬영 버튼만 그 아래로 내린다
        let height = size.width * 4 / 3
        let top = min(safe.top + 48, max(0, size.height - height - 170))
        let room = CGRect(x: 0, y: top, width: size.width, height: height)
        let wide = settings.choice.ratio == .wide
        if wide {
            let tall = (size.width * Ratio.wide.long).rounded(.down)
            stage.frame = CGRect(x: 0, y: min(max(0, safe.top - 8), max(0, size.height - tall)), width: size.width, height: tall)
        } else {
            stage.frame = settings.choice.ratio.box(in: room.size).offsetBy(dx: 0, dy: top)
        }
        // 16:9에서는 위쪽 메뉴와 구도 줄이 화면 위에 겹치므로 안내가 그 자리를 피하게 한다
        margin = wide ? (top: max(0, top - stage.frame.minY), bottom: 108) : (top: 0, bottom: 64)
        settings.center = CGPoint(x: 34, y: top - 24)
        pick.center = CGPoint(x: size.width - 34, y: top - 24)
        place(sceneMenu, CGPoint(x: size.width / 2, y: top - 24), width: size.width - 124)
        place(lockLabel, CGPoint(x: size.width / 2, y: top + 64))
        place(burstLabel, CGPoint(x: size.width / 2, y: top + 104))
        let end = size.height - max(safe.bottom, 8)
        modeBar.frame = CGRect(x: 0, y: wide ? stage.frame.maxY - 44 : room.maxY + 4, width: size.width, height: 40)
        modeBar.backgroundColor = wide ? UIColor.black.withAlphaComponent(0.35) : .clear
        let panel = CGRect(x: 0, y: room.maxY + 44, width: size.width, height: end - room.maxY - 44) // 촬영 버튼이 놓이는 곳
        let gap = min(panel.width * 0.34, 135)
        let line = wide ? min(max(panel.midY, stage.frame.maxY + 43), size.height - 50) : panel.midY
        shutter.center = CGPoint(x: panel.midX, y: line)
        thumb.center = CGPoint(x: panel.midX - gap, y: line)
        flip.center = CGPoint(x: panel.midX + gap, y: line)
        place(count, CGPoint(x: thumb.frame.maxX, y: thumb.frame.minY))

        flash.frame = stage.bounds
        layoutStage()
        tellSize()
    }

    private func place(_ item: UIView, _ center: CGPoint, width: CGFloat = 220) {
        let fit = item.sizeThatFits(CGSize(width: width, height: 60))
        item.bounds.size = CGSize(width: min(fit.width, width), height: fit.height)
        item.center = center
    }

    private func layoutStage() {
        let area = stage.bounds
        let bar = zoomBar.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
        zoomBar.frame = CGRect(x: (area.width - bar.width) / 2, y: area.height - margin.bottom + 8, width: bar.width, height: 46)
        wipe.frame = CGRect(x: (area.width - 104) / 2, y: margin.top + 12, width: 104, height: 32)

        // 안내는 폰을 든 방향에 맞춰 통째로 돌린다. 가로면 가로와 세로가 바뀐다
        let size = angle % 180 == 0 ? area.size : CGSize(width: area.height, height: area.width)
        if overlay.bounds.size != size || overlay.center != CGPoint(x: area.midX, y: area.midY) || turned != angle {
            turned = angle
            overlay.bounds.size = size
            overlay.center = CGPoint(x: area.midX, y: area.midY)
            overlay.transform = CGAffineTransform(rotationAngle: CGFloat(angle) * .pi / 180)
            drawing.frame = overlay.bounds
        }
        // 안내 문구와 예시는 줌 버튼 줄을 피해 놓는다
        let free = overlay.convert(area.inset(by: UIEdgeInsets(top: margin.top, left: 0, bottom: margin.bottom, right: 0)), from: stage)
        let rest: CGFloat = angle == 0 ? 0 : angle == 180 ? 52 : 12 // 거꾸로 들면 '표시 지우기' 버튼을 피한다
        message.frame = CGRect(x: free.minX + 16, y: free.maxY - message.height - rest, width: free.width - 32, height: message.height)
        example.place(in: free)
    }

    /// 폰을 돌리면 버튼은 그대로 두고 안내 문구와 구도 그림만 돌린다
    func turn(to next: Int) {
        guard next != angle else { return }
        drawing.shapes = [] // 돌기 전 방향으로 그린 선은 지운다
        angle = next
        UIView.animate(withDuration: 0.3) { self.layoutStage() }
        tellSize()
    }

    private func tellSize() {
        guard !showingAlbum else { return }
        guide.setView(overlay.bounds.size, turn: angle, ratio: settings.choice.ratio)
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
            self.range = range
            self.zoomBar.update(zoom: zoom, range: range)
            self.guide.setZoom(zoom, range: range, moving: self.pinching)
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
        camera.onPhoto = { [weak self] shot in
            guard let self else { return }
            if shot.burst { return self.keepBurst(shot.data) }
            self.shotCount += 1
            self.guide.checkShot(shot.source, number: self.shotCount)
            self.keep(shot.data)
            if shot.portrait, !shot.blurred {
                self.message.brief("배경을 흐리지 못해 보통 사진으로 저장했어요", "사람과 1~2m쯤 떨어져 다시 찍어보세요", seconds: 4)
            }
        }
        camera.onBurst = { [weak self] count in
            guard let self else { return }
            self.burstLabel.text = "\(count)"
            self.burstLabel.isHidden = false
            self.view.setNeedsLayout()
        }
        camera.onBurstEnd = { [weak self] in self?.finishBurst() }
        camera.onTurn = { [weak self] in self?.turn(to: $0) }
        camera.onNoPortrait = { [weak self] in
            self?.settings.set { $0.portrait = false }
            self?.message.brief("이 카메라로는 인물사진을 찍을 수 없어요", "보통 사진으로 돌아갔어요", seconds: 3)
        }
        settings.onChange = { [weak self] now, before in self?.apply(now, before) }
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
        let burst = UILongPressGestureRecognizer(target: self, action: #selector(bursted))
        burst.minimumPressDuration = Config.burstDelay
        shutter.addGestureRecognizer(burst)
        flip.addAction(UIAction { [weak self] _ in
            guard let self else { return }
            // 셀카 구도는 앞 카메라에서, 나머지는 뒤 카메라에서 쓴다. 안 맞는 구도를 골라 두었으면 자동으로 되돌린다
            let selfie = self.sceneMenu.scene == "selfie", toFront = self.camera.position == .back
            if !self.sceneMenu.scene.isEmpty, selfie != toFront { self.choose("", "auto") }
            self.flipCamera()
        }, for: .touchUpInside)
        wipe.addAction(UIAction { [weak self] _ in self?.guide.wipe() }, for: .touchUpInside)
        thumb.addAction(UIAction { [weak self] _ in self?.openAlbum() }, for: .touchUpInside)
        pick.addAction(UIAction { [weak self] _ in self?.pickPhoto() }, for: .touchUpInside)
    }

    /// 위쪽 메뉴나 설명 카드의 제안에서 구도를 골랐을 때
    private func choose(_ scene: String, _ mode: String) {
        sceneMenu.update(scene: scene, mode: mode)
        picking = Date() // 바로 앞 화면의 늦은 답이 메뉴를 되돌리지 않게 한다
        guide.pick(scene, mode)
        if !guiding { settings.set { $0.guide = true } }
        if scene == "selfie", camera.position == .back { flipCamera() }
    }

    private func flipCamera() {
        release()
        camera.flip()
    }

    private var scene = "free"
    private var picking = Date.distantPast
    private var shotCount = 0
    private var pinching = false {
        didSet { if pinching != oldValue { guide.setZoom(zoom, range: range, moving: pinching) } }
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

    /// 왼쪽 위 설정 메뉴에서 바꾼 것을 적용한다
    private func apply(_ now: QuickMenu.Choice, _ before: QuickMenu.Choice) {
        if now.grid != before.grid { guide.setGrid(now.grid) }
        if now.guide != before.guide {
            guide.setOn(now.guide)
            modeBar.isHidden = !now.guide
            if !now.guide {
                example.close()
                example.isHidden = true
            }
        }
        if now.flash != before.flash, now.flash != .off, !camera.canFlash(now.flash) {
            message.brief("이 카메라에서는 플래시가 켜지지 않아요", "뒤 카메라로 바꾸면 쓸 수 있어요")
        }
        if now.ratio != before.ratio {
            release()
            drawing.shapes = []
            view.setNeedsLayout()
        }
        if now.portrait != before.portrait {
            release()
            camera.setPortrait(now.portrait)
            if now.portrait { message.brief("인물사진", "찍은 뒤에 배경이 흐려져요. 사람과 1~2m쯤 떨어지세요", seconds: 3) }
        }
    }

    // MARK: 촬영

    private func shoot() {
        guard !showingAlbum, presentedViewController == nil else { return }
        camera.shoot(flash: settings.choice.flash, ratio: settings.choice.ratio)
    }

    /// 촬영 버튼을 꾹 누르고 있는 동안 이어서 찍는다
    @objc private func bursted(_ gesture: UILongPressGestureRecognizer) {
        switch gesture.state {
        case .began:
            guard !showingAlbum, presentedViewController == nil else { return }
            camera.startBurst(ratio: settings.choice.ratio)
        case .ended, .cancelled, .failed: camera.stopBurst()
        default: break
        }
    }

    /// 연속 촬영은 앱에 먼저 모두 보관하고, 손을 뗀 뒤 사진 앱에 한 번에 저장한다
    func keepBurst(_ data: Data) {
        guard album.add(data, scene: scene), let shot = album.shots.first else { return }
        burst.append(shot)
        lastBurst = data
    }
    func finishBurst() {
        burstLabel.isHidden = true
        let list = burst
        burst = []
        guard !list.isEmpty else { return message.brief("사진을 찍지 못했어요", "다시 한 번 눌러주세요") }
        message.brief("\(list.count)장을 이어서 찍었어요")
        shotCount += 1
        if let lastBurst { guide.checkShot(lastBurst, number: shotCount) }
        lastBurst = nil
        save(list)
    }
    private var burst: [AlbumStore.Shot] = []
    private var lastBurst: Data?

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
        save([shot])
    }
    private func save(_ list: [AlbumStore.Shot]) {
        album.save(list) { [weak self] ok in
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
        let point = gesture.location(in: stage), spot = gesture.location(in: overlay)
        aim(point, lock: false)
        guide.tap(CGPoint(x: spot.x / overlay.bounds.width, y: spot.y / overlay.bounds.height))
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
        camera.stopBurst()
        camera.pause()
        guide.watchTilt(false)
        screen.onClose = { [weak self] in
            guard let self else { return }
            self.showingAlbum = false
            self.lockUpright()
            self.drawing.shapes = []
            self.guide.beginLive(size: self.overlay.bounds.size)
            self.camera.resume()
            self.guide.watchTilt(true)
            self.refreshThumb()
        }
        screen.modalPresentationStyle = .fullScreen
        AppDelegate.upright = false // 앨범은 폰을 따라 돈다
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
