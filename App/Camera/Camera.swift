import AVFoundation
import UIKit

/// 카메라 켜기, 앞뒤 전환, 줌, 초점과 밝기, 촬영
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

    // 모두 메인 스레드에서 불린다
    var onZoom: ((_ zoom: CGFloat, _ range: ClosedRange<CGFloat>) -> Void)?
    var onSceneMoved: (() -> Void)?
    var onShutter: (() -> Void)?
    var onPhoto: ((Data) -> Void)?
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

    func pause() { queue.async { if self.session.isRunning { self.session.stopRunning() } } }
    func resume() { queue.async { if self.ready, !self.session.isRunning { self.session.startRunning() } } }
    func flip() { queue.async { self.configure(self.position == .back ? .front : .back) } }

    private func fail(_ title: String, _ detail: String) {
        DispatchQueue.main.async { self.onFail?(title, detail) }
    }

    private static func find(_ position: AVCaptureDevice.Position) -> AVCaptureDevice? {
        let kinds: [AVCaptureDevice.DeviceType] = position == .back
            ? [.builtInTripleCamera, .builtInDualWideCamera, .builtInDualCamera, .builtInWideAngleCamera]
            : [.builtInWideAngleCamera, .builtInTrueDepthCamera]
        for kind in kinds {
            if let device = AVCaptureDevice.default(kind, for: .video, position: position) { return device }
        }
        return nil
    }

    private func configure(_ side: AVCaptureDevice.Position) {
        guard let device = Self.find(side), let fresh = try? AVCaptureDeviceInput(device: device) else {
            fail("카메라를 찾지 못했어요", "오른쪽 위 버튼으로 사진을 골라 살펴볼 수 있어요")
            return
        }
        let old = input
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
        addButtonControls()
        session.commitConfiguration()

        guard let current = input?.device else { return }
        // 초광각이 함께 있는 카메라는 내부 1.0이 화면의 0.5×에 해당한다
        let hasUltraWide = current.constituentDevices.contains { $0.deviceType == .builtInUltraWideCamera }
        base = hasUltraWide ? CGFloat(current.virtualDeviceSwitchOverVideoZoomFactors.first?.doubleValue ?? 2) : 1
        change { $0.videoZoomFactor = min(max(self.base, $0.minAvailableVideoZoomFactor), $0.maxAvailableVideoZoomFactor) }
        automatic()
        if !session.isRunning { session.startRunning() }
        ready = true
        DispatchQueue.main.async { self.watch(current) }
    }

    /// 폰 방향과 줌이 바뀌는지 지켜본다
    private func watch(_ device: AVCaptureDevice) {
        let turn = AVCaptureDevice.RotationCoordinator(device: device, previewLayer: previewLayer)
        rotation = turn
        watching = [
            turn.observe(\.videoRotationAngleForHorizonLevelPreview, options: [.initial, .new]) { [weak self] turn, _ in
                let angle = turn.videoRotationAngleForHorizonLevelPreview
                DispatchQueue.main.async { self?.level(angle) }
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

    private func level(_ angle: CGFloat) {
        if let link = previewLayer?.connection, link.isVideoRotationAngleSupported(angle) { link.videoRotationAngle = angle }
        let mirrored = position == .front
        queue.async {
            guard let link = self.videoOutput.connection(with: .video) else { return }
            if link.isVideoRotationAngleSupported(angle) { link.videoRotationAngle = angle }
            if link.isVideoMirroringSupported {
                link.automaticallyAdjustsVideoMirroring = false
                link.isVideoMirrored = mirrored
            }
        }
    }

    @objc private func broke(_ note: Notification) { resume() }
    @objc private func moved(_ note: Notification) { DispatchQueue.main.async { self.onSceneMoved?() } }

    // MARK: 줌

    private func range(of device: AVCaptureDevice) -> ClosedRange<CGFloat> {
        let low = device.minAvailableVideoZoomFactor / base
        let high = min(Config.zoomLimit, device.maxAvailableVideoZoomFactor / base)
        return low...max(low, high)
    }

    /// smooth는 버튼을 눌렀을 때처럼 부드럽게 넘어갈지
    func zoom(to value: CGFloat, smooth: Bool) {
        queue.async {
            self.change { device in
                let range = self.range(of: device)
                let factor = min(max(value, range.lowerBound), range.upperBound) * self.base
                if smooth {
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

    func shoot() {
        let angle = rotation?.videoRotationAngleForHorizonLevelCapture
        let mirrored = position == .front
        queue.async {
            guard self.session.isRunning, let link = self.photoOutput.connection(with: .video), link.isActive else { return }
            if let angle, link.isVideoRotationAngleSupported(angle) { link.videoRotationAngle = angle }
            if link.isVideoMirroringSupported {
                link.automaticallyAdjustsVideoMirroring = false
                link.isVideoMirrored = mirrored // 화면에 보인 그대로 저장한다
            }
            let settings = AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.jpeg])
            self.photoOutput.capturePhoto(with: settings, delegate: self)
        }
    }
}

extension Camera: AVCapturePhotoCaptureDelegate {
    func photoOutput(_ output: AVCapturePhotoOutput, willCapturePhotoFor resolvedSettings: AVCaptureResolvedPhotoSettings) {
        DispatchQueue.main.async { self.onShutter?() }
    }

    func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
        let data = error == nil ? photo.fileDataRepresentation() : nil
        DispatchQueue.main.async {
            if let data { self.onPhoto?(data) } else { self.onFail?("사진을 찍지 못했어요", "다시 한 번 눌러주세요") }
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
