import AVFoundation
import CoreMotion
import UIKit

/// 카메라 화면이나 사진 한 장을 살펴 안내를 만든다. 일은 모두 queue에서 하고 결과만 메인으로 보낸다
final class Guide: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    let queue = DispatchQueue(label: "photoguide.guide", qos: .userInitiated)
    var onLive: ((Brain.Advice) -> Void)?
    var onStill: ((Brain.Advice) -> Void)?
    var onShotChecked: (([Brain.Note]) -> Void)?  // 방금 찍은 사진
    var onStillChecked: (([Brain.Note]) -> Void)? // 앨범에서 보고 있는 사진
    var light: (() -> (iso: Double, shutter: Double))?

    // 아래 값은 queue 안에서만 읽고 쓴다
    private var brain: Brain?
    private var eyes: Eyes?
    private var look = Brain.Look()
    private var still: CVPixelBuffer?
    private var live = true
    private var last: CFTimeInterval = 0
    private var turn = 0
    private var ratio = Ratio.normal
    private let motion = CMMotionManager()
    /// 앞 카메라는 반대쪽을 보므로 각도를 뒤집는다
    var facingFront: (() -> Bool)?

    override init() {
        super.init()
        motion.deviceMotionUpdateInterval = 0.1
        queue.async {
            self.brain = Brain()
            self.eyes = Eyes()
            if self.brain == nil { print("brain.js를 열지 못함") }
        }
    }

    // MARK: 화면에서 부르는 것

    /// size는 안내를 그리는 곳의 크기, turn은 폰을 돌린 각도, ratio는 사진 비율
    func setView(_ size: CGSize, turn: Int, ratio: Ratio) {
        queue.async {
            guard size.width > 0, size.height > 0 else { return }
            let changed = turn != self.turn || ratio != self.ratio
            self.turn = turn
            self.ratio = ratio
            self.look.W = Double(size.width)
            self.look.H = Double(size.height)
            if self.live, changed { self.brain?.turned() }
        }
    }

    func setZoom(_ zoom: CGFloat, range: ClosedRange<CGFloat>, moving: Bool) {
        queue.async {
            let next = Double(zoom), k = next / self.look.zoom
            self.look.zooming = moving
            self.look.low = Double(range.lowerBound)
            self.look.high = Double(range.upperBound)
            guard abs(k - 1) > 0.001 else { return }
            self.look.zoom = next
            self.brain?.zoomed(k)
        }
    }

    func setOn(_ on: Bool) { queue.async { self.look.guide = on } }
    func setGrid(_ on: Bool) { queue.async { self.look.grid = on } }
    func tap(_ p: CGPoint) { act { $0.tap(Double(p.x), Double(p.y)) } }
    func pose(_ key: String) { act { $0.pose(key) } }
    func wipe() { act { $0.wipe() } }

    func pick(_ scene: String, _ mode: String) { act { $0.pick(scene, mode) } }
    func menu(_ done: @escaping ([Brain.Scene]) -> Void) {
        queue.async {
            let list = self.brain?.menu() ?? []
            DispatchQueue.main.async { done(list) }
        }
    }

    private func act(_ body: @escaping (Brain) -> Void) {
        queue.async {
            guard let brain = self.brain else { return }
            body(brain)
            if !self.live { self.studyStill() }
        }
    }

    /// 카메라를 쓰는 동안에만 기울기를 잰다. 위치나 걸음 수는 읽지 않는다
    func watchTilt(_ on: Bool) {
        guard motion.isDeviceMotionAvailable else { return }
        if on { motion.startDeviceMotionUpdates() } else { motion.stopDeviceMotionUpdates() }
    }
    private func tilt() -> Double? {
        guard let gravity = motion.deviceMotion?.gravity else { return nil }
        let toward = facingFront?() == true ? gravity.z : -gravity.z
        return asin(min(1, max(-1, toward))) * 180 / .pi
    }

    /// 똑바로 든 상태에서 시계 방향으로 기운 각도. 가로로 들었으면 가로를 기준으로 잰다
    private func roll() -> Double? {
        guard let gravity = motion.deviceMotion?.gravity, abs(gravity.z) < 0.8 else { return nil }
        let angle = atan2(gravity.x, -gravity.y) * 180 / .pi
        return angle - (angle / 90).rounded() * 90
    }

    func beginLive(size: CGSize) {
        queue.async {
            self.still = nil
            self.live = true
            self.look.W = Double(size.width)
            self.look.H = Double(size.height)
            self.brain?.begin(view: "live", scene: "")
        }
    }

    func beginStill(_ image: UIImage, scene: String, size: CGSize) {
        queue.async {
            self.live = false
            self.still = Pixels.buffer(from: image)
            self.look.W = Double(size.width)
            self.look.H = Double(size.height)
            self.brain?.begin(view: "still", scene: scene)
            self.studyStill()
            let notes = self.still.map { self.notes($0) } ?? []
            DispatchQueue.main.async { self.onStillChecked?(notes) }
        }
    }

    /// 찍은 사진의 빛, 흔들림, 눈 감음을 확인한다. 연달아 찍으면 마지막 것만 본다
    func checkShot(_ data: Data, number: Int) {
        latest = number
        queue.async {
            guard DispatchQueue.main.sync(execute: { self.latest == number }), let image = UIImage(data: data),
                  let buffer = Pixels.buffer(from: image) else { return }
            let notes = self.notes(buffer)
            DispatchQueue.main.async { if self.latest == number { self.onShotChecked?(notes) } }
        }
    }
    private var latest = 0 // 메인에서만 쓴다

    private func notes(_ buffer: CVPixelBuffer) -> [Brain.Note] {
        guard let brain, let eyes, let sharp = Pixels.small(buffer, area: Config.checkPixels),
              let small = Pixels.small(buffer, area: Config.landPixels) else { return [] }
        return brain.check(sharp: sharp, small: small, faces: eyes.faces(buffer, blink: true))
    }

    // MARK: 살펴보기

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        let now = CACurrentMediaTime()
        guard live, now - last >= Config.loopSeconds, let whole = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        // 폰을 돌리는 중이라 화면과 영상의 방향이 다르면 건너뛴다
        guard (CVPixelBufferGetWidth(whole) > CVPixelBufferGetHeight(whole)) == (turn % 180 != 0) else { return }
        guard let buffer = ratio == .normal ? whole : Pixels.crop(whole, ratio) else { return } // 화면에 보이는 곳만 살펴본다
        last = now
        if let advice = study(buffer, now) { DispatchQueue.main.async { self.onLive?(advice) } }
    }

    private func studyStill() {
        guard let still else { return }
        var now = look
        now.zoom = 1
        now.zooming = false
        now.guide = true
        let kept = look
        look = now
        let advice = study(still, CACurrentMediaTime())
        look = kept
        if let advice { DispatchQueue.main.async { self.onStill?(advice) } }
    }

    private func study(_ buffer: CVPixelBuffer, _ now: CFTimeInterval) -> Brain.Advice? {
        guard let brain, let eyes else { return nil }
        var q = look
        q.now = now * 1000
        q.ar = Double(CVPixelBufferGetWidth(buffer)) / Double(CVPixelBufferGetHeight(buffer))
        q.steady = live
        guard q.guide else { return brain.step(q, city: nil, land: nil) }
        guard let plan = brain.plan() else { return nil }
        if live {
            q.front = facingFront?() == true
            q.down = tilt()
            q.roll = roll()
            if let now = motion.deviceMotion {
                let turn = now.attitude.quaternion, push = now.userAcceleration
                q.aim = [turn.x, turn.y, turn.z, turn.w]
                q.shake = (push.x * push.x + push.y * push.y + push.z * push.z).squareRoot()
            }
        }
        if plan.pose {
            q.poseDone = true
            q.pose = eyes.body(buffer)
        }
        if plan.place { q.place = eyes.place(buffer) }
        if plan.subject { q.subject = eyes.subject(buffer) }
        if plan.things { q.things = eyes.things(buffer) }
        if plan.kinds { q.kinds = eyes.kinds(buffer) }
        // 관절을 못 찾았으면 얼굴이라도 찾아 본다
        if plan.face || (plan.pose && q.pose == nil) { q.faces = eyes.faces(buffer, blink: false) }
        if plan.light, let now = light?() {
            q.iso = now.iso
            q.shutter = now.shutter
        }
        let city = plan.city ? Pixels.small(buffer, area: Config.cityPixels) : nil
        let land = plan.land || plan.light ? Pixels.small(buffer, area: Config.landPixels) : nil
        if let city { q.city = [city.width, city.height] }
        if let land { q.land = [land.width, land.height] }
        return brain.step(q, city: city?.data, land: land?.data)
    }
}
