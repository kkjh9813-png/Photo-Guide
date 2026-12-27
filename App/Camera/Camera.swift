import AVFoundation
import UIKit

/// 카메라 켜기, 앞뒤 전환, 줌, 초점과 밝기, 촬영과 연속 촬영, 인물사진
final class Camera: NSObject {
    let session = AVCaptureSession()
    private let queue = DispatchQueue(label: "photoguide.camera", qos: .userInitiated)
    private let photoOutput = AVCapturePhotoOutput()
    private let videoOutput = AVCaptureVideoDataOutput()
    private var input: AVCaptureDeviceInput?
    private var rotation: AVCaptureDevice.RotationCoordinator?
    private var watching: [NSKeyValueObservation] = []
    private var base: CGFloat = 1 // 화면에 1×로 보이는 배율의 카메라 내부 값
    private var ready = false
    private(set) var position: AVCaptureDevice.Position = .back
    weak var previewLayer: AVCaptureVideoPreviewLayer?

    /// 찍은 사진 한 장. source는 배경을 흐리기 전 사진으로, 흔들림을 볼 때 쓴다
    struct Shot {
        let data: Data, source: Data
        let burst: Bool
        let portrait: Bool, blurred: Bool // 인물사진으로 찍었는지, 배경을 실제로 흐렸는지
    }
    private struct Job { let ratio: Ratio, burst: Bool, portrait: Bool }
    private var jobs: [Int64: Job] = [:]
    private let jobLock = NSLock()
    private let finishing = DispatchQueue(label: "photoguide.finish", qos: .userInitiated) // 사진 자르기와 흐리기
    private var portrait = false // queue에서만 쓴다
    private var bursting = false, burstOpen = false, burstCount = 0, flying = 0 // queue에서만 쓴다

    // 모두 메인 스레드에서 불린다
    var onZoom: ((_ zoom: CGFloat, _ range: ClosedRange<CGFloat>) -> Void)?
    var onSceneMoved: (() -> Void)?
    var onShutter: (() -> Void)?
    var onPhoto: ((Shot) -> Void)?
    var onBurst: ((Int) -> Void)? // 연속 촬영 장수
    var onBurstEnd: (() -> Void)?
    var onNoPortrait: (() -> Void)? // 이 카메라로는 인물사진을 찍을 수 없을 때
    var onTurn: ((Int) -> Void)? // 폰을 돌렸을 때 안내를 돌릴 각도
    var onFail: ((String, String) -> Void)?

    override init() {
        super.init()
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(broke), name: AVCaptureSession.runtimeErrorNotification, object: session)
        center.addObserver(self, selector: #selector(moved), name: AVCaptureDevice.subjectAreaDidChangeNotification, object: nil)
    }

    // MARK: 켜기

    func start(frames: AVCaptureVideoDataOutputSampleBufferDelegate, on frameQueue: DispatchQueue) {
        videoOutput.alwaysDiscardsLateVideoFrames = true
        videoOutput.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
        videoOutput.setSampleBufferDelegate(frames, queue: frameQueue)
        AVCaptureDevice.requestAccess(for: .video) { [weak self] allowed in
            guard let self else { return }
            guard allowed else {
                self.fail("카메라를 쓸 수 없어요", "설정 > 앱 > Photo Guide에서 카메라를 켜주세요")
                return
            }
            self.queue.async { self.configure(.back) }
        }
    }

    private var wanted = true // 카메라를 켜 두어야 하는지. queue에서만 쓴다
    func pause() {
        queue.async {
            self.wanted = false
            if self.session.isRunning { self.session.stopRunning() }
        }
    }
    func resume() {
        queue.async {
            self.wanted = true
            self.restart()
        }
    }
    private func restart() { if wanted, ready, !session.isRunning { session.startRunning() } }
    func flip() { queue.async { self.configure(self.position == .back ? .front : .back) } }

    private func fail(_ title: String, _ detail: String) {
        DispatchQueue.main.async { self.onFail?(title, detail) }
    }

    /// 깊이를 재려면 앞쪽은 TrueDepth, 뒤쪽은 렌즈가 둘 이상인 카메라가 필요하다
    private static func find(_ position: AVCaptureDevice.Position, deep: Bool) -> AVCaptureDevice? {
        let kinds: [AVCaptureDevice.DeviceType] = position == .back
            ? [.builtInTripleCamera, .builtInDualWideCamera, .builtInDualCamera, .builtInWideAngleCamera]
            : deep ? [.builtInTrueDepthCamera, .builtInWideAngleCamera] : [.builtInWideAngleCamera, .builtInTrueDepthCamera]
        for kind in kinds {
            if let device = AVCaptureDevice.default(kind, for: .video, position: position) { return device }
        }
        return nil
    }

    private func configure(_ side: AVCaptureDevice.Position) {
        guard let device = Self.find(side, deep: portrait), let fresh = try? AVCaptureDeviceInput(device: device) else {
            fail("카메라를 찾지 못했어요", "왼쪽 아래 버튼을 누르면 갤러리 사진을 살펴볼 수 있어요")
            return
        }
        let old = input
        bursting = false
        // 초광각이 함께 있는 카메라는 내부 1.0이 화면의 0.5×에 해당한다
        let hasUltraWide = device.constituentDevices.contains { $0.deviceType == .builtInUltraWideCamera }
        let one = hasUltraWide ? CGFloat(device.virtualDeviceSwitchOverVideoZoomFactors.first?.doubleValue ?? 2) : 1
        session.beginConfiguration()
        session.sessionPreset = .photo
        if let old { session.removeInput(old) }
        if session.canAddInput(fresh) {
            session.addInput(fresh)
            input = fresh
            position = side
        } else if let old, session.canAddInput(old) {
            session.addInput(old)
        }
        for output in [photoOutput, videoOutput] as [AVCaptureOutput]
        where !session.outputs.contains(output) && session.canAddOutput(output) {
            session.addOutput(output)
        }
        let deep = setDepth(one)
        addButtonControls()
        session.commitConfiguration()

        guard let current = input?.device else { return }
        if current == device { base = one }
        change { $0.videoZoomFactor = self.allowed(self.base, $0) }
        automatic()
        ready = true
        restart()
        DispatchQueue.main.async {
            self.watch(current)
            if !deep { self.onNoPortrait?() }
        }
    }

    // MARK: 인물사진

    /// 깊이를 함께 재며 찍는다. 배경은 찍은 뒤에 흐린다 (Develop.swift)
    func setPortrait(_ on: Bool) {
        queue.async {
            guard on != self.portrait else { return }
            self.portrait = on
            if self.ready { self.configure(self.position) }
        }
    }

    /// 인물사진이 켜졌는데 깊이를 못 재면 끄고 false
    private func setDepth(_ one: CGFloat) -> Bool {
        let can = portrait && photoOutput.isDepthDataDeliverySupported
        if can {
            change { $0.videoZoomFactor = min(max(one, $0.minAvailableVideoZoomFactor), $0.maxAvailableVideoZoomFactor) }
            if photoOutput.isResponsiveCaptureEnabled { photoOutput.isResponsiveCaptureEnabled = false }
        }
        if photoOutput.isDepthDataDeliveryEnabled != can { photoOutput.isDepthDataDeliveryEnabled = can }
        if photoOutput.isPortraitEffectsMatteDeliverySupported { photoOutput.isPortraitEffectsMatteDeliveryEnabled = can }
        // 이어서 찍을 때 앞 사진의 처리를 기다리지 않게 한다
        if !can, photoOutput.isResponsiveCaptureSupported, photoOutput.isZeroShutterLagEnabled { photoOutput.isResponsiveCaptureEnabled = true }
        let failed = portrait && !can
        if failed { portrait = false }
        return !failed
    }

    /// 지금 쓸 수 있는 배율 가운데 가장 가까운 값. 깊이를 잴 때는 정해진 배율만 쓸 수 있다
    private func allowed(_ factor: CGFloat, _ device: AVCaptureDevice) -> CGFloat {
        let safe = min(max(factor, device.minAvailableVideoZoomFactor), device.maxAvailableVideoZoomFactor)
        guard photoOutput.isDepthDataDeliveryEnabled else { return safe }
        let ranges = device.activeFormat.supportedVideoZoomRangesForDepthDataDelivery
        if ranges.isEmpty || ranges.contains(where: { $0.contains(safe) }) { return safe }
        return ranges.flatMap { [$0.lowerBound, $0.upperBound] }.min { abs($0 - safe) < abs($1 - safe) } ?? safe
    }

    /// 폰 방향과 줌이 바뀌는지 지켜본다
    private func watch(_ device: AVCaptureDevice) {
        let turn = AVCaptureDevice.RotationCoordinator(device: device, previewLayer: previewLayer)
        rotation = turn
        watching = [
            turn.observe(\.videoRotationAngleForHorizonLevelPreview, options: [.initial, .new]) { [weak self] turn, _ in
                let angle = turn.videoRotationAngleForHorizonLevelPreview
                DispatchQueue.main.async { self?.level(preview: angle) }
            },
            turn.observe(\.videoRotationAngleForHorizonLevelCapture, options: [.new]) { [weak self] _, _ in
                DispatchQueue.main.async { self?.level() }
            },
            device.observe(\.videoZoomFactor, options: [.initial, .new]) { [weak self] device, _ in
                let factor = device.videoZoomFactor
                DispatchQueue.main.async {
                    guard let self else { return }
                    self.onZoom?(factor / self.base, self.range(of: device))
                }
            },
        ]
    }

    /// 화면은 세로로 고정하고, 살펴볼 영상은 폰을 든 방향대로 똑바로 세운다
    private func level(preview: CGFloat? = nil) {
        guard let rotation else { return }
        let still = preview ?? rotation.videoRotationAngleForHorizonLevelPreview
        if let link = previewLayer?.connection, link.isVideoRotationAngleSupported(still) { link.videoRotationAngle = still }
        let angle = rotation.videoRotationAngleForHorizonLevelCapture
        let mirrored = position == .front
        onTurn?(Self.turn(preview: still, capture: angle, front: mirrored))
        queue.async {
            guard let link = self.videoOutput.connection(with: .video) else { return }
            if link.isVideoRotationAngleSupported(angle) { link.videoRotationAngle = angle }
            if link.isVideoMirroringSupported {
                link.automaticallyAdjustsVideoMirroring = false
                link.isVideoMirrored = mirrored
            }
        }
    }

    /// 안내를 돌릴 각도(시계 방향, -90 0 90 180). 앞 카메라는 반대쪽을 보므로 방향이 뒤집힌다
    static func turn(preview: CGFloat, capture: CGFloat, front: Bool) -> Int {
        let step = Int(((capture - preview) / 90).rounded()) * (front ? 1 : -1)
        return [0, 90, 180, -90][((step % 4) + 4) % 4]
    }

    /// 카메라가 오류로 멈추면 잠시 뒤 다시 켠다. 사진을 보는 중이면 켜지 않는다
    @objc private func broke(_ note: Notification) { queue.asyncAfter(deadline: .now() + 0.5) { self.restart() } }
    @objc private func moved(_ note: Notification) { DispatchQueue.main.async { self.onSceneMoved?() } }

    // MARK: 줌

    private func range(of device: AVCaptureDevice) -> ClosedRange<CGFloat> {
        var low = device.minAvailableVideoZoomFactor / base
        var high = min(Config.zoomLimit, device.maxAvailableVideoZoomFactor / base)
        let ranges = photoOutput.isDepthDataDeliveryEnabled ? device.activeFormat.supportedVideoZoomRangesForDepthDataDelivery : []
        if let least = ranges.map(\.lowerBound).min(), let most = ranges.map(\.upperBound).max() {
            low = max(low, least / base)
            high = min(high, most / base)
        }
        return low...max(low, high)
    }

    /// smooth는 버튼을 눌렀을 때처럼 부드럽게 넘어갈지
    func zoom(to value: CGFloat, smooth: Bool) {
        queue.async {
            self.change { device in
                let range = self.range(of: device)
                let factor = self.allowed(min(max(value, range.lowerBound), range.upperBound) * self.base, device)
                if smooth, !self.photoOutput.isDepthDataDeliveryEnabled {
                    device.ramp(toVideoZoomFactor: factor, withRate: 10)
                } else {
                    if device.isRampingVideoZoom { device.cancelVideoZoomRamp() }
                    device.videoZoomFactor = factor
                }
            }
        }
    }

    // MARK: 초점과 밝기

    private func change(_ body: (AVCaptureDevice) -> Void) {
        guard let device = input?.device else { return }
        do {
            try device.lockForConfiguration()
            body(device)
            device.unlockForConfiguration()
        } catch {
            print("카메라 설정을 바꾸지 못함:", error)
        }
    }

    private func aim(_ device: AVCaptureDevice, _ point: CGPoint,
                     _ focus: AVCaptureDevice.FocusMode, _ exposure: AVCaptureDevice.ExposureMode) {
        if device.isFocusPointOfInterestSupported { device.focusPointOfInterest = point }
        if device.isFocusModeSupported(focus) { device.focusMode = focus }
        if device.isExposurePointOfInterestSupported { device.exposurePointOfInterest = point }
        if device.isExposureModeSupported(exposure) { device.exposureMode = exposure }
    }

    /// 누른 곳에 초점과 밝기를 맞춘다. lock이면 화면이 바뀌어도 그대로 둔다
    func focus(at point: CGPoint, lock: Bool) {
        queue.async {
            self.change { device in
                device.setExposureTargetBias(0, completionHandler: nil)
                self.aim(device, point, .autoFocus, lock ? .autoExpose : .continuousAutoExposure)
                device.isSubjectAreaChangeMonitoringEnabled = !lock
            }
        }
    }

    /// 카메라가 알아서 맞추는 상태로 되돌린다
    func reset() { queue.async { self.automatic() } }

    private func automatic() {
        change { device in
            device.setExposureTargetBias(0, completionHandler: nil)
            self.aim(device, CGPoint(x: 0.5, y: 0.5), .continuousAutoFocus, .continuousAutoExposure)
            device.isSubjectAreaChangeMonitoringEnabled = false
        }
    }

    /// 지금 감도(최대 감도에 대한 비율)와 셔터 시간(초). 어둡거나 흔들리기 쉬운지 볼 때 쓴다
    func light() -> (iso: Double, shutter: Double) {
        guard let device = input?.device, device.activeFormat.maxISO > 0 else { return (0, 0) }
        let shutter = CMTimeGetSeconds(device.exposureDuration)
        return (Double(device.iso / device.activeFormat.maxISO), shutter.isFinite ? shutter : 0)
    }

    func brighten(_ value: Float) {
        queue.async {
            self.change { device in
                let safe = min(max(value, device.minExposureTargetBias), device.maxExposureTargetBias)
                device.setExposureTargetBias(safe, completionHandler: nil)
            }
        }
    }

    // MARK: 촬영

    func canFlash(_ mode: AVCaptureDevice.FlashMode) -> Bool { photoOutput.supportedFlashModes.contains(mode) }

    func shoot(flash: AVCaptureDevice.FlashMode, ratio: Ratio) {
        let angle = rotation?.videoRotationAngleForHorizonLevelCapture
        let mirrored = position == .front
        queue.async {
            guard self.aimPhoto(angle, mirrored) else { return }
            let settings = AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.jpeg])
            if self.photoOutput.supportedFlashModes.contains(flash) { settings.flashMode = flash }
            settings.isDepthDataDeliveryEnabled = self.photoOutput.isDepthDataDeliveryEnabled
            settings.isPortraitEffectsMatteDeliveryEnabled = self.photoOutput.isPortraitEffectsMatteDeliveryEnabled
            // 깊이는 배경을 흐릴 때만 쓰고 사진 파일에는 남기지 않는다
            settings.embedsDepthDataInPhoto = false
            settings.embedsPortraitEffectsMatteInPhoto = false
            self.take(settings, Job(ratio: ratio, burst: false, portrait: self.portrait))
        }
    }

    /// 사진 방향을 폰을 든 방향에 맞춘다. 찍을 수 없으면 false
    private func aimPhoto(_ angle: CGFloat?, _ mirrored: Bool) -> Bool {
        guard session.isRunning, let link = photoOutput.connection(with: .video), link.isActive else { return false }
        if let angle, link.isVideoRotationAngleSupported(angle) { link.videoRotationAngle = angle }
        if link.isVideoMirroringSupported {
            link.automaticallyAdjustsVideoMirroring = false
            link.isVideoMirrored = mirrored // 화면에 보인 그대로 저장한다
        }
        return true
    }

    private func take(_ settings: AVCapturePhotoSettings, _ job: Job) {
        jobLock.withLock { jobs[settings.uniqueID] = job }
        flying += 1
        photoOutput.capturePhoto(with: settings, delegate: self)
    }

    // MARK: 연속 촬영

    /// 멈출 때까지 이어서 찍는다. 빠르게 찍으려고 플래시와 배경 흐림은 쓰지 않는다
    func startBurst(ratio: Ratio) {
        let angle = rotation?.videoRotationAngleForHorizonLevelCapture
        let mirrored = position == .front
        queue.async {
            guard !self.bursting, !self.burstOpen, self.aimPhoto(angle, mirrored) else { return }
            self.bursting = true
            self.burstOpen = true
            self.burstCount = 0
            self.nextBurst(ratio)
        }
    }

    func stopBurst() {
        queue.async {
            self.bursting = false
            self.closeBurst()
        }
    }

    private func nextBurst(_ ratio: Ratio) {
        guard bursting, burstCount < Config.burstMost, session.isRunning else {
            bursting = false
            return closeBurst()
        }
        if flying < 3 { // 앞 사진이 밀려 있으면 이번에는 건너뛴다
            let settings = AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.jpeg])
            settings.photoQualityPrioritization = .speed
            burstCount += 1
            take(settings, Job(ratio: ratio, burst: true, portrait: false))
            let count = burstCount
            DispatchQueue.main.async { self.onBurst?(count) }
        }
        queue.asyncAfter(deadline: .now() + Config.burstGap) { self.nextBurst(ratio) }
    }

    /// 찍던 사진이 모두 나온 뒤에 끝났다고 알린다
    private func closeBurst() {
        guard burstOpen, !bursting, flying == 0 else { return }
        burstOpen = false
        finishing.async { DispatchQueue.main.async { self.onBurstEnd?() } }
    }
}

extension Camera: AVCapturePhotoCaptureDelegate {
    func photoOutput(_ output: AVCapturePhotoOutput, willCapturePhotoFor resolvedSettings: AVCaptureResolvedPhotoSettings) {
        let burst = jobLock.withLock { jobs[resolvedSettings.uniqueID]?.burst == true }
        if !burst { DispatchQueue.main.async { self.onShutter?() } }
    }

    func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
        let job = jobLock.withLock { jobs[photo.resolvedSettings.uniqueID] } ?? Job(ratio: .normal, burst: false, portrait: false)
        let data = error == nil ? photo.fileDataRepresentation() : nil
        let depth: Develop.Depth? = job.portrait ? photo.depthData.map {
            Develop.Depth(map: $0.converting(toDepthDataType: kCVPixelFormatType_DisparityFloat16).depthDataMap, person: photo.portraitEffectsMatte?.mattingImage)
        } : nil
        finishing.async {
            let made = data.map { Develop.finish($0, ratio: job.ratio, depth: depth) }
            DispatchQueue.main.async {
                if let data, let made {
                    self.onPhoto?(Shot(data: made.data, source: data, burst: job.burst, portrait: job.portrait, blurred: made.blurred))
                } else if !job.burst {
                    self.onFail?("사진을 찍지 못했어요", "다시 한 번 눌러주세요")
                }
            }
        }
    }

    func photoOutput(_ output: AVCapturePhotoOutput, didFinishCaptureFor resolvedSettings: AVCaptureResolvedPhotoSettings, error: Error?) {
        jobLock.withLock { jobs[resolvedSettings.uniqueID] = nil }
        queue.async {
            self.flying = max(0, self.flying - 1)
            self.closeBurst()
        }
    }
}

// MARK: 카메라 컨트롤 버튼 (iPhone 16 이상)

extension Camera: AVCaptureSessionControlsDelegate {
    /// 버튼을 살짝 누르고 밀면 줌과 밝기를 조절한다. 꾹 눌러 찍는 것은 CameraController에 있다
    private func addButtonControls() {
        guard session.supportsControls, let device = input?.device else { return }
        session.controls.forEach { session.removeControl($0) }
        session.setControlsDelegate(self, queue: queue)
        let controls: [AVCaptureControl] = [
            AVCaptureSystemZoomSlider(device: device),
            AVCaptureSystemExposureBiasSlider(device: device),
        ]
        for control in controls where session.canAddControl(control) { session.addControl(control) }
    }

    func sessionControlsDidBecomeActive(_ session: AVCaptureSession) {}
    func sessionControlsWillEnterFullscreenAppearance(_ session: AVCaptureSession) {}
    func sessionControlsWillExitFullscreenAppearance(_ session: AVCaptureSession) {}
    func sessionControlsDidBecomeInactive(_ session: AVCaptureSession) {}
}
