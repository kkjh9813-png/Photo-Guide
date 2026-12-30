import Foundation
import JavaScriptCore

/// 구도 판단. 실제 규칙은 brain 폴더의 자바스크립트에 있고 여기서는 묻고 답만 받는다.
/// 한 스레드에서만 쓴다 (Guide가 지킨다)
final class Brain {
    struct Plan: Decodable {
        let pose: Bool, things: Bool, city: Bool, land: Bool, light: Bool, face: Bool, place: Bool, subject: Bool, kinds: Bool
    }
    struct Shape: Decodable, Equatable { // brain/draw.js 맨 위에 설명이 있다
        let d: [Double]?, w: Double?, a: Double?, f: String?, dash: [Double]?
        let t: String?, x: Double?, y: Double?, s: Double?, left: Int?
        let c: String
    }
    struct Mode: Decodable, Equatable {
        let key: String, name: String, on: Bool
    }
    struct Scene: Decodable { // 위쪽 메뉴에 보일 장면과 구도
        struct Item: Decodable { let key: String, name: String }
        let key: String, name: String, modes: [Item]
    }
    struct Example: Decodable, Equatable {
        let key: String, title: String, text: String
        let need: String, tips: [String] // 필요한 것과 찍는 법
        let ideas: [Idea] // 바꿔 볼 구도
        let poses: [Pose] // 사람이 보일 때 권하는 포즈. 없으면 비어 있다 (brain/guide/pose.js)
        let around: String // 포즈를 고를 때 참고한, 지금 화면에서 본 것
        let made: [Idea] // 지금 화면에서 찾은 선, 빈 곳, 대칭으로 만든 구도 (brain/guide/compose.js)
    }
    struct Pose: Decodable, Equatable {
        struct Part: Decodable, Equatable { let name: String, text: String } // 몸, 팔, 다리, 시선
        let key: String, title: String, text: String
        let why: String // 화면에서 무엇을 보고 권하는지. 없으면 빈 글자
        let how: [Part]
        let on: Bool // 카메라 화면에 표시하고 있는 포즈인지
    }
    struct Idea: Decodable, Equatable { // brain/guide/ideas.js
        let key: String, scene: String, mode: String, title: String, when: String, seen: Bool
        let draw: [Shape]? // 즉석 구도의 작은 미리보기. 42 x 56 크기에 맞춘 그림
    }
    struct Note: Decodable { // 찍은 사진에서 찾은 문제
        let key: String, text: String, tip: String
    }
    struct Advice: Decodable {
        let draw: [Shape]
        let text: String, tip: String, scene: String, light: String
        let picked: String // 메뉴에서 직접 고른 장면. 자동이면 빈 글자
        let title: String // 지금 안내하는 구도의 이름. 살펴보는 중이면 빈 글자
        let ok: Bool, settled: Bool, marked: Bool
        let zoom: Double
        let modes: [Mode]
        let example: Example
    }
    struct Subject: Encodable { // [x, y, 너비, 높이, 확신] 상자들과 가장 확실한 상자의 이름표
        let boxes: [[Double]], tags: [String: Double]
    }
    struct Look: Encodable {
        var now = 0.0, ar = 0.75, W = 300.0, H = 400.0, zoom = 1.0
        var low = 1.0 // 가장 넓게 볼 수 있는 배율
        var high = 10.0 // 가장 크게 확대할 수 있는 배율
        var zooming = false, guide = true, poseDone = false
        var front = false, grid = true // 앞 카메라인지, 격자를 보일지
        var pose: [[Double]]?
        var things: [[Double]]?
        var kinds: [[Double]]? // 건물, 나무, 문 … (brain/detect/kinds.js)
        var city: [Int]?
        var land: [Int]?
        var faces: [[Double]]?
        var place: [String: Double]? // 사진 분류가 본 것과 확신. brain/detect/place.js가 읽는다
        var subject: Subject? // 눈에 띄는 것
        var iso = 0.0, shutter = 0.0
        var down: Double? // 폰이 아래를 보는 각도 (0 정면, 90 바로 아래)
        var roll: Double? // 폰이 시계 방향으로 기운 각도
        var steady = false // 5초 살펴보고 순서대로 안내할지 (brain/guide/steady.js). 카메라 화면에서만 켠다
        var aim: [Double]? // 폰이 향한 쪽 (쿼터니언)
        var shake: Double? // 걷거나 흔들리는 정도 (중력의 배수)
    }
    private struct Check: Encodable {
        let sharp: [Int], small: [Int], faces: [[Double]]
    }

    private let context: JSContext
    private let brain: JSValue

    init?() {
        guard let context = JSContext(),
              let url = Bundle.main.url(forResource: "brain", withExtension: "js"),
              let code = try? String(contentsOf: url, encoding: .utf8) else { return nil }
        context.exceptionHandler = { _, error in print("brain.js 오류:", error?.toString() ?? "") }
        context.evaluateScript(code, withSourceURL: url)
        guard let brain = context.objectForKeyedSubscript("brain"), brain.isObject else { return nil }
        self.context = context
        self.brain = brain
    }

    func begin(view: String, scene: String) { _ = brain.invokeMethod("begin", withArguments: [view, scene]) }
    func tap(_ x: Double, _ y: Double) { _ = brain.invokeMethod("tap", withArguments: [x, y]) }
    /// 카드에서 고른 포즈를 카메라 화면에 보인다. 다시 고르면 끈다
    func pose(_ key: String) { _ = brain.invokeMethod("pose", withArguments: [key]) }
    func wipe() { _ = brain.invokeMethod("wipe", withArguments: []) }
    func menu() -> [Scene] { read(brain.invokeMethod("menu", withArguments: [])) ?? [] }
    func pick(_ scene: String, _ mode: String) { _ = brain.invokeMethod("pick", withArguments: [scene, mode]) }
    func zoomed(_ k: Double) { _ = brain.invokeMethod("zoomed", withArguments: [k]) }
    func turned() { _ = brain.invokeMethod("turned", withArguments: []) }

    func plan() -> Plan? { read(brain.invokeMethod("plan", withArguments: [])) }

    func step(_ look: Look, city: [UInt8]?, land: [UInt8]?) -> Advice? {
        guard let json = try? JSONEncoder().encode(look), let text = String(data: json, encoding: .utf8) else { return nil }
        return read(brain.invokeMethod("step", withArguments: [text, bytes(city), bytes(land)]))
    }

    typealias Picture = (data: [UInt8], width: Int, height: Int)
    func check(sharp: Picture, small: Picture, faces: [[Double]]) -> [Note] {
        let ask = Check(sharp: [sharp.width, sharp.height], small: [small.width, small.height], faces: faces)
        guard let json = try? JSONEncoder().encode(ask), let text = String(data: json, encoding: .utf8) else { return [] }
        return read(brain.invokeMethod("check", withArguments: [text, bytes(sharp.data), bytes(small.data)])) ?? []
    }

    private func read<T: Decodable>(_ value: JSValue?) -> T? {
        guard let value, value.isString, let data = value.toString()?.data(using: .utf8) else { return nil }
        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            print("brain.js 답을 읽지 못함:", error)
            return nil
        }
    }

    /// 화소를 자바스크립트의 Uint8Array로
    private func bytes(_ data: [UInt8]?) -> Any {
        guard let data, !data.isEmpty else { return NSNull() }
        let copy = UnsafeMutableRawPointer.allocate(byteCount: data.count, alignment: 16)
        data.withUnsafeBytes { copy.copyMemory(from: $0.baseAddress!, byteCount: data.count) }
        let free: JSTypedArrayBytesDeallocator = { pointer, _ in pointer?.deallocate() }
        guard let array = JSObjectMakeTypedArrayWithBytesNoCopy(
            context.jsGlobalContextRef, kJSTypedArrayTypeUint8Array, copy, data.count, free, nil, nil),
            let value = JSValue(jsValueRef: array, in: context) else { return NSNull() }
        return value
    }
}
