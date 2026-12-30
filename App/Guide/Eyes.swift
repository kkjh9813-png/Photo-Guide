import CoreImage
import CoreML
import CoreVideo
import Vision

/// 사람 관절과 물건 찾기. 모두 폰 안에서 처리한다
final class Eyes {
    // brain/detect/body.js와 순서가 같아야 한다
    private static let joints: [VNHumanBodyPoseObservation.JointName] = [
        .nose, .leftEye, .rightEye, .leftEar, .rightEar, .leftShoulder, .rightShoulder, .leftElbow, .rightElbow,
        .leftWrist, .rightWrist, .leftHip, .rightHip, .leftKnee, .rightKnee, .leftAnkle, .rightAnkle, .neck,
    ]
    private let model: MLModel?, wide: MLModel? // 테이블 위 물건 36가지, 건물·나무·문 같은 것까지 61가지

    init() {
        let setup = MLModelConfiguration()
        setup.computeUnits = .all
        let open = { (name: String) in
            Bundle.main.url(forResource: name, withExtension: "mlmodelc").flatMap { try? MLModel(contentsOf: $0, configuration: setup) }
        }
        model = open("Things")
        wide = open("Kinds")
        if model == nil || wide == nil { print("물건 인식 모델을 열지 못함") }
    }

    /// 가상 아이폰에는 인식용 칩이 없어서 일반 연산으로 돌린다. 실제 폰에서는 아무 일도 하지 않는다
    private static func useCPU(_ request: VNRequest) {
        #if targetEnvironment(simulator)
        guard let stages = try? request.supportedComputeStageDevices else { return }
        for (stage, devices) in stages {
            if let cpu = devices.first(where: { if case .cpu = $0 { return true } else { return false } }) { request.setComputeDevice(cpu, for: stage) }
        }
        #endif
    }

    #if DEBUG
    /// 점검용: 눈 윤곽점
    func eyePoints(_ buffer: CVPixelBuffer) -> String {
        let request = VNDetectFaceLandmarksRequest()
        Self.useCPU(request)
        try? VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up, options: [:]).perform([request])
        guard let face = request.results?.first, let eye = face.landmarks?.leftEye else { return "없음" }
        return "\(face.landmarks?.confidence ?? -1) \(face.landmarks?.allPoints?.pointCount ?? 0)점 " + eye.normalizedPoints.map { String(format: "(%.3f,%.3f)", Double($0.x), Double($0.y)) }.joined()
    }
    #endif

    /// 가장 크게 보이는 사람의 관절 [x, y, 확신]. 없으면 nil
    func body(_ buffer: CVPixelBuffer) -> [[Double]]? {
        let request = VNDetectHumanBodyPoseRequest()
        Self.useCPU(request)
        do {
            try VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up, options: [:]).perform([request])
        } catch {
            print("관절을 찾지 못함:", error)
            return nil
        }
        var best: (size: Double, points: [[Double]])?
        for person in request.results ?? [] {
            let points: [[Double]] = Self.joints.map { name in
                guard let p = try? person.recognizedPoint(name), p.confidence > 0 else { return [0, 1, 0] }
                return [Double(p.location.x), 1 - Double(p.location.y), Double(p.confidence)]
            }
            let seen = points.filter { $0[2] >= 0.3 }
            guard seen.count >= 3 else { continue }
            let xs = seen.map { $0[0] }, ys = seen.map { $0[1] }
            let size = (xs.max()! - xs.min()!) + (ys.max()! - ys.min()!)
            if size > (best?.size ?? 0) { best = (size, points) }
        }
        return best?.points
    }

    /// 얼굴 [x, y, 너비, 높이, 왼눈 벌어짐, 오른눈 벌어짐, 감음]. 설명은 brain/guide/light.js에 있다
    /// 눈을 감았는지는 두 가지 방법으로 재고 둘이 같을 때만 믿는다
    func faces(_ buffer: CVPixelBuffer, blink: Bool) -> [[Double]] {
        let request = VNDetectFaceLandmarksRequest()
        Self.useCPU(request)
        do {
            try VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up, options: [:]).perform([request])
        } catch {
            return []
        }
        let found = request.results ?? []
        guard !found.isEmpty else { return [] }
        let width = Double(CVPixelBufferGetWidth(buffer)), height = Double(CVPixelBufferGetHeight(buffer))
        let shut = blink ? closedEyes(buffer) : []
        return found.map { face in
            let box = face.boundingBox
            let tall = Double(box.height) * height / max(1, Double(box.width) * width)
            let middle = CGPoint(x: Double(box.midX) * width, y: Double(box.midY) * height)
            let state = shut.first { $0.bounds.contains(middle) }.map { $0.closed ? 1.0 : 0.0 } ?? -1
            return [Double(box.minX), 1 - Double(box.maxY), Double(box.width), Double(box.height),
                    open(face.landmarks?.leftEye, tall), open(face.landmarks?.rightEye, tall), state]
        }
    }

    /// 눈의 높이 ÷ 너비
    private func open(_ eye: VNFaceLandmarkRegion2D?, _ tall: Double) -> Double {
        guard let points = eye?.normalizedPoints, points.count >= 4 else { return -1 }
        let xs = points.map { Double($0.x) }, ys = points.map { Double($0.y) }
        let wide = xs.max()! - xs.min()!
        return wide > 0.01 ? (ys.max()! - ys.min()!) * tall / wide : -1
    }

    private lazy var detector = CIDetector(ofType: CIDetectorTypeFace, context: nil,
                                           options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])
    private func closedEyes(_ buffer: CVPixelBuffer) -> [(bounds: CGRect, closed: Bool)] {
        let found = detector?.features(in: CIImage(cvPixelBuffer: buffer), options: [CIDetectorEyeBlink: true]) ?? []
        return found.compactMap { $0 as? CIFaceFeature }.map { ($0.bounds, $0.leftEyeClosed && $0.rightEyeClosed) }
    }

    /// 무엇을 찍은 화면인지 (방, 가구, 바깥 …). 실내와 건물을 가르는 데 쓴다. 못 쓰면 nil
    func place(_ buffer: CVPixelBuffer) -> [String: Double]? { tags(buffer, in: nil) }

    /// 눈에 띄는 것을 찾고, 가장 확실한 것이 무엇인지 이름표를 붙인다. 없으면 nil
    func subject(_ buffer: CVPixelBuffer) -> Brain.Subject? {
        let request = VNGenerateObjectnessBasedSaliencyImageRequest()
        Self.useCPU(request)
        do {
            try VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up, options: [:]).perform([request])
        } catch {
            return nil
        }
        let found = (request.results?.first?.salientObjects ?? []).sorted { $0.confidence > $1.confidence }
        guard let best = found.first else { return nil }
        return Brain.Subject(boxes: found.map {
            let box = $0.boundingBox
            return [Double(box.minX), 1 - Double(box.maxY), Double(box.width), Double(box.height), Double($0.confidence)]
        }, tags: tags(buffer, in: best.boundingBox) ?? [:])
    }

    private func tags(_ buffer: CVPixelBuffer, in area: CGRect?) -> [String: Double]? {
        let request = VNClassifyImageRequest()
        if let area { request.regionOfInterest = area.intersection(CGRect(x: 0, y: 0, width: 1, height: 1)) }
        Self.useCPU(request)
        do {
            try VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up, options: [:]).perform([request])
        } catch {
            return nil
        }
        guard let found = request.results, !found.isEmpty else { return nil }
        return Dictionary(found.filter { $0.confidence > 0.05 }.map { ($0.identifier, Double($0.confidence)) }, uniquingKeysWith: max)
    }

    /// 물건 [x, y, 너비, 높이, 점수, 번호]. 번호는 brain/detect/things.js의 NAMES 순서
    func things(_ buffer: CVPixelBuffer) -> [[Double]] { find(buffer, with: model, side: 320, least: 0.25) }

    /// 건물, 나무, 문 … [x, y, 너비, 높이, 점수, 번호]. 번호는 brain/detect/kinds.js의 KINDS 순서
    func kinds(_ buffer: CVPixelBuffer) -> [[Double]] { find(buffer, with: wide, side: 300, least: 0.2) }

    private func find(_ buffer: CVPixelBuffer, with model: MLModel?, side: Int, least: Double) -> [[Double]] {
        guard let model, let image = Pixels.square(buffer, side: side),
              let input = try? MLDictionaryFeatureProvider(dictionary: ["image": MLFeatureValue(pixelBuffer: image)]),
              let found = try? model.prediction(from: input).featureValue(for: "found")?.multiArrayValue
        else { return [] }
        var out: [[Double]] = []
        for row in 0..<found.shape[0].intValue {
            let score = found[[NSNumber(value: row), 4]].doubleValue
            if score < least { break } // 점수가 높은 순서로 온다
            out.append((0..<6).map { found[[NSNumber(value: row), NSNumber(value: $0)]].doubleValue })
        }
        return out
    }
}
