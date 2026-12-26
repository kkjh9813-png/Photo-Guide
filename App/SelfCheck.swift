#if DEBUG
import AVFoundation
import CoreImage
import ImageIO
import Photos
import UIKit

/// 클라우드의 가상 아이폰에서만 도는 점검. 설치하는 앱(Release)에는 들어가지 않는다
enum SelfCheck {
    static var wanted: Bool { ProcessInfo.processInfo.arguments.contains("-selfcheck") }
    private static var failed = 0

    private static func log(_ ok: Bool, _ text: String) {
        if !ok { failed += 1 }
        print("CHECK", ok ? "OK  " : "FAIL", text)
        fflush(stdout)
    }

    private static var started = false

    static func run(on screen: CameraController) {
        guard !started else { return }
        started = true
        log(screen.view.window != nil, "카메라 화면이 뜸 \(screen.view.bounds.size)")
        sizes(screen.view, "카메라")
        menus(screen.view)
        card(screen.view)
        brain()
        linking()
        quick(screen)
        develop()
        let album = album()
        let guide = Guide()
        guard let image = UIImage(named: "cafe-center") else { return finish() }
        let page = AlbumController(album: album, guide: guide, outside: nil)
        page.modalPresentationStyle = .fullScreen
        screen.present(page, animated: false)
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) {
            sizes(page.view, "앨범")
            log(texts(page.view).contains { $0.contains("좋아요") || $0.contains("맞아요") || $0.contains("눌러") }, "앨범 안내: \(texts(page.view))")
            saving(page, album) {
                page.dismiss(animated: false)
                album.removeAll()
                log(album.shots.isEmpty, "사진 모두 삭제")
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
                    log(screen.view.bounds.height > screen.view.bounds.width && AppDelegate.upright, "앨범에서 돌아오면 카메라는 세로")
                    turn(screen)
                    autoSave(screen, image)
                }
            }
        }
    }

    /// 모두 저장한 뒤 안내가 돌아오고, 다른 사진이 열리고, 다시 저장할 때 물어보는지 본다
    private static func saving(_ page: AlbumController, _ album: AlbumStore, then: @escaping () -> Void) {
        func buttons(_ view: UIView) -> [UIButton] { (view as? UIButton).map { [$0] } ?? view.subviews.flatMap(buttons) }
        func tool(_ title: String) -> UIButton? { buttons(page.view).first { $0.title(for: .normal) == title } }
        func film() -> [UIButton] { buttons(page.view).filter { $0.accessibilityLabel == "사진" }.sorted { $0.frame.minX < $1.frame.minX } }
        func after(_ seconds: Double, _ run: @escaping () -> Void) { DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: run) }
        let before = texts(page.view).first, old = album.shots
        tool("모두 저장")?.sendActions(for: .touchUpInside)
        after(6) {
            log(album.shots.count == 2 && album.shots.allSatisfy(\.saved), "사진 앱에 모두 저장")
            log(old.allSatisfy { album.picture($0, side: 160) != nil }, "저장해서 이름이 바뀐 사진도 열림")
            log(before != nil && texts(page.view).first == before, "저장 알림 뒤 안내가 돌아옴: \(texts(page.view).first ?? "-")")
            film().last?.sendActions(for: .touchUpInside)
            after(1) {
                log(film().count == 2 && film().last?.layer.borderWidth ?? 0 > 0, "모두 저장한 뒤 다른 사진 열기")
                tool("저장")?.sendActions(for: .touchUpInside)
                after(1.5) {
                    let box = page.presentedViewController as? UIAlertController
                    log(box?.title == "이미 저장한 사진이에요", "이미 저장한 사진은 물어봄")
                    if let box { box.dismiss(animated: false, completion: then) } else { then() }
                }
            }
        }
    }

    /// 갤러리가 취소, 거절, 실패로 답하면 앱의 사진이 남고, 지웠다고 답하면 함께 지워지는지 본다
    private static func linking() {
        final class Fake: Gallery {
            var next = Answer.cancelled, asked: [String] = []
            override func save(_ files: [URL], done: @escaping ([String]?) -> Void) { done(files.map { "g-" + $0.lastPathComponent }) }
            override func erase(_ ids: [String], done: @escaping (Answer) -> Void) {
                asked = ids
                done(next)
            }
        }
        let fake = Fake(), album = AlbumStore(gallery: fake)
        album.removeAll()
        for _ in 0..<3 { _ = album.add(Data([1]), scene: "free") }
        let new = album.shots[0], other = album.shots[1], plain = album.shots[2]
        album.save([new, other]) { _ in }
        for (answer, want) in [(Gallery.Answer.cancelled, AlbumStore.Deleted.cancelled), (.denied, .denied), (.failed, .failed)] {
            fake.next = answer
            album.delete([new]) { log($0 == want && album.shots.count == 3, "갤러리 \(answer): 앱의 사진이 남음") }
        }
        let again = AlbumStore(gallery: fake) // 앱을 다시 켜도 짝을 기억하는지
        fake.next = .done(missing: 0)
        fake.asked = []
        again.delete([plain]) { log($0 == .done(left: 0) && fake.asked.isEmpty && again.shots.count == 2, "저장하지 않은 사진은 갤러리에 묻지 않고 지움") }
        again.delete([new]) { log($0 == .done(left: 0) && fake.asked.count == 1 && again.shots.map(\.id) == [other.id] && again.linked(other), "고른 사진 한 장만 갤러리와 함께 지움: \(fake.asked)") }
        again.removeAll()
    }

    // MARK: 아이폰의 삭제 확인 창 (tests/ui/DeleteTests.swift가 버튼을 누른다)

    static var deleteWanted: Bool { ProcessInfo.processInfo.arguments.contains("-deletecheck") }
    static func deleting(on screen: UIViewController) {
        guard !started, let data = UIImage(named: "cafe-center")?.jpegData(compressionQuality: 0.9) else { return }
        started = true
        let label = UILabel(frame: CGRect(x: 0, y: 200, width: 400, height: 40))
        label.textColor = .white
        screen.view.addSubview(label)
        let album = AlbumStore()
        album.removeAll()
        _ = album.add(data, scene: "free")
        // 갤러리의 전체 장수를 처음과 견준다. 다른 사진까지 지웠다면 음수가 된다
        func total() -> Int { PHAsset.fetchAssets(with: nil).count }
        PHPhotoLibrary.requestAuthorization(for: .readWrite) { _ in // 권한을 받아야 장수를 셀 수 있다
            DispatchQueue.main.async {
                let before = total()
                func state(_ name: String, _ answer: AlbumStore.Deleted) { label.text = "\(name) \(answer) 앱 \(album.shots.count) 갤러리 \(total() - before)" }
                album.save(album.shots) { ok in
                    guard ok else { return label.text = "저장 실패" }
                    print("CHECK 갤러리에 있던 사진 \(before)장, 저장 뒤 \(total())장")
                    album.delete(album.shots) { answer in
                        state("취소 뒤", answer)
                        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { album.delete(album.shots) { state("삭제 뒤", $0) } }
                    }
                }
            }
        }
    }

    /// 위쪽 메뉴에 장면과 구도가 다 있고, 고르면 버튼 글자가 바뀌고, 안내가 그 구도로 나오는지 본다
    private static func menus(_ root: UIView) {
        guard let button = root.subviews.compactMap({ $0 as? SceneMenu }).first else { return log(false, "장면 메뉴") }
        let groups = button.menu?.children.compactMap { $0 as? UIMenu } ?? []
        log(groups.map(\.title) == ["즉석 구도", "셀카", "인물", "자연+인물", "도시+인물", "실내", "자연·풍경", "도시풍경", "도시+자연", "도시·건물", "카페", "일반"], "장면 메뉴: \(groups.map { "\($0.title) \($0.children.count)" })")
        button.update(scene: "wild", mode: "tiny") // 가장 긴 이름
        root.setNeedsLayout()
        root.layoutIfNeeded()
        let others = root.subviews.filter { $0 !== button && $0 is UIButton && !$0.isHidden }
        log(button.configuration?.title == "자연+인물 · 작은 사람, 큰 자연" && !others.contains { $0.frame.intersects(button.frame) }, "긴 메뉴 이름이 다른 버튼과 겹치지 않음: \(button.frame)")
        button.update(scene: "", mode: "auto")
        guard let brain = Brain() else { return }
        for scene in brain.menu() {
            for mode in scene.modes {
                brain.pick(scene.key, mode.key)
                guard let plan = brain.plan() else { return log(false, "plan") }
                var look = Brain.Look()
                look.poseDone = plan.pose
                if plan.things { look.things = [] }
                look.city = [180, 240]
                look.land = [120, 160]
                let advice = brain.step(look, city: plan.city ? [UInt8](repeating: 120, count: 180 * 240 * 4) : nil, land: plan.land || plan.light ? [UInt8](repeating: 120, count: 120 * 160 * 4) : nil)
                let picture = advice.map { UIImage(named: $0.example.key) != nil } ?? false
                let right = advice?.picked == scene.key && advice?.modes.first(where: \.on)?.key == mode.key && advice?.text.isEmpty == false
                if !right || !picture { log(false, "메뉴에서 고르기 \(scene.key)-\(mode.key): \(advice?.text ?? "-") 그림 \(picture)") }
            }
        }
        log(true, "메뉴의 모든 구도를 한 번씩 고름")
    }

    /// 왼쪽 위 그림을 누르면 설명 카드가 열리고, 제안을 누르면 그 구도로 바뀌는지 본다
    private static func card(_ root: UIView) {
        func all<T: UIView>(_ view: UIView, _ kind: T.Type) -> [T] { view.subviews.flatMap { ((($0 as? T).map { [$0] }) ?? []) + all($0, kind) } }
        guard let view = all(root, ExampleView.self).first, let menu = all(root, SceneMenu.self).first, let brain = Brain() else { return log(false, "예시 그림") }
        brain.pick("land", "sky")
        guard let plan = brain.plan() else { return log(false, "plan") }
        var look = Brain.Look()
        look.poseDone = plan.pose
        look.city = [180, 240]
        look.land = [120, 160]
        guard brain.step(look, city: nil, land: [UInt8](repeating: 120, count: 120 * 160 * 4)) != nil else { return log(false, "카드 내용") }
        // 아래쪽에 긴 가로선이 있는 화면에서 한 곳을 누르면 그 둘로 만든 구도를 제안하는지 본다
        func floor(_ w: Int, _ h: Int) -> [UInt8] {
            var out = [UInt8](repeating: 255, count: w * h * 4)
            for y in 0..<h {
                for x in 0..<w {
                    let u = Double(x) / Double(w), v = Double(y) / Double(h)
                    var c: UInt8 = v > 0.8 ? 50 : 190
                    if abs(u - 0.4) < 0.06, abs(v - 0.4) < 0.05 { c = (Int(u * 40) + Int(v * 53)) % 2 == 0 ? 30 : 230 } // 따라갈 수 있게 무늬를 둔 주제
                    for k in 0..<3 { out[(y * w + x) * 4 + k] = c }
                }
            }
            return out
        }
        let wide = floor(180, 240), low = floor(120, 160)
        brain.tap(0.4, 0.4)
        var last: Brain.Example?
        for i in 1...30 {
            guard let next = brain.plan() else { return log(false, "plan") }
            look.now = Double(i) * 100
            look.poseDone = next.pose
            last = brain.step(look, city: next.city ? wide : nil, land: next.land || next.light ? low : nil)?.example ?? last
        }
        guard let example = last else { return log(false, "카드 내용") }
        log(example.made.first?.mode == "mine" && example.made.allSatisfy { $0.draw?.isEmpty == false }, "지금 화면에서 만든 구도: \(example.made.map { $0.when + " " + $0.title })")
        view.update(example, visible: true)
        let controls = view.subviews.compactMap { $0 as? UIControl }
        log(!view.isHidden && controls.count == 2 && controls.allSatisfy { !$0.isHidden && view.bounds.contains($0.frame) }, "작은 예시 그림과 제안: \(example.hint) \(controls.map(\.frame))")
        log(!view.point(inside: CGPoint(x: view.bounds.midX, y: view.bounds.midY), with: nil), "빈 곳을 누르면 카메라가 받음")
        controls.first?.sendActions(for: .touchUpInside)
        guard let card = all(view, ExampleCard.self).first, !card.isHidden else { return log(false, "설명 카드 열기") }
        card.alpha = 1
        root.layoutIfNeeded()
        card.layoutIfNeeded()
        let rows = all(card, UIButton.self).filter { $0.accessibilityLabel?.contains("이 구도로") == true }
        let words = all(card, UILabel.self).compactMap(\.text)
        log(rows.count == 3 + example.made.count && rows.allSatisfy { $0.bounds.height >= 44 && $0.bounds.width > 200 }, "제안 줄: \(rows.map(\.bounds.size)) 카드 \(card.bounds.size)")
        log(example.tips.allSatisfy { tip in words.contains { $0.contains(tip) } }, "카드 설명: \(words)")
        let shot = UIGraphicsImageRenderer(size: root.bounds.size, format: .init(for: UITraitCollection(displayScale: 1.5))).image { root.layer.render(in: $0.cgContext) }
        if let data = shot.jpegData(compressionQuality: 0.6) { try? data.write(to: URL(fileURLWithPath: NSTemporaryDirectory() + "card.jpg")) }
        rows.first?.sendActions(for: .touchUpInside)
        let idea = example.made.first ?? example.ideas[0]
        log(menu.configuration?.title?.hasSuffix(idea.title) == true || menu.configuration?.title?.contains("·") == true, "제안을 누르면 구도가 바뀜: \(menu.configuration?.title ?? "-")")
        menu.onPick?("", "auto")
        view.isHidden = true
    }

    /// 찍은 사진이 앱에 남고 사진 앱에도 바로 저장되는지 본다
    private static func autoSave(_ screen: CameraController, _ image: UIImage) {
        screen.keep(image.jpegData(compressionQuality: 0.9) ?? Data())
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
            let kept = AlbumStore()
            log(kept.shots.count == 1 && kept.shots[0].saved, "찍은 사진 자동 저장")
            log(kept.shots.first.map(kept.linked) == true, "저장한 사진의 갤러리 번호를 기억함")
            kept.removeAll()
            log(AlbumStore().shots.isEmpty, "저장한 사진 파일도 지워짐")
            burst(screen, image)
        }
    }

    private static func all<T: UIView>(_ view: UIView, _ kind: T.Type) -> [T] {
        view.subviews.flatMap { ((($0 as? T).map { [$0] }) ?? []) + all($0, kind) }
    }
    /// 폰을 돌려도 제자리에 있어야 하는 것들의 자리
    private static func fixed(_ root: UIView) -> [CGRect] {
        root.layoutIfNeeded()
        return root.subviews.filter { $0 is UIButton || $0 is ModeBar }.map(\.frame)
    }

    /// 폰을 돌리면 버튼은 그대로이고 안내 문구와 구도 그림만 도는지 본다
    private static func turn(_ screen: CameraController) {
        log([(0, false), (180, true)].allSatisfy { Camera.turn(preview: 90, capture: $0.0, front: $0.1) == 90 }
            && Camera.turn(preview: 90, capture: 90, front: false) == 0 && Camera.turn(preview: 90, capture: 180, front: false) == -90
            && Camera.turn(preview: 90, capture: 270, front: false) == 180, "폰 방향마다 안내를 돌릴 각도")
        guard let root = screen.view, let over = all(root, PassView.self).first, let stage = all(root, PreviewView.self).first,
              let words = all(root, MessageView.self).first, let zoom = all(root, ZoomBar.self).first else { return log(false, "안내 틀") }
        words.brief("돌린 화면의 안내 문구", "도움말도 함께 돌아요", seconds: 1)
        let before = fixed(root), bar = zoom.frame
        for angle in [90, -90, 180, 0] {
            screen.turn(to: angle)
            root.layoutIfNeeded()
            let text = words.convert(words.bounds, to: stage), spin = atan2(over.transform.b, over.transform.a) * 180 / .pi
            let place = "\(Int(text.minX)) \(Int(text.minY)) \(Int(text.width))×\(Int(text.height))"
            log(fixed(root) == before && zoom.frame == bar && abs(abs(spin) - CGFloat(abs(angle))) < 1, "\(angle)° 돌려도 버튼은 제자리")
            log(stage.bounds.insetBy(dx: -1, dy: -1).contains(text) && !text.intersects(bar) && (text.width < text.height) == (abs(angle) == 90), "\(angle)° 안내 문구 자리: \(place)")
            sizes(root, "\(angle)°")
            if angle == 90 { snap(root, over) }
        }
    }

    /// 가로로 든 화면을 그림으로 남긴다. 눈으로 볼 때 쓴다
    private static func snap(_ root: UIView, _ over: UIView) {
        guard let brain = Brain(), let paint = all(over, GuideView.self).first, let example = all(over, ExampleView.self).first else { return }
        brain.pick("land", "sky")
        var look = Brain.Look()
        look.W = over.bounds.width
        look.H = over.bounds.height
        look.ar = 4.0 / 3
        look.land = [160, 120]
        _ = brain.plan()
        let half = (0..<120).flatMap { y in [UInt8](repeating: y > 60 ? 60 : 200, count: 160 * 4) }
        if let advice = brain.step(look, city: nil, land: half) { paint.shapes = advice.draw }
        example.isHidden = false
        paint.setNeedsDisplay()
        paint.layer.displayIfNeeded()
        let image = UIGraphicsImageRenderer(size: root.bounds.size, format: .init(for: UITraitCollection(displayScale: 1.5))).image { root.layer.render(in: $0.cgContext) }
        try? image.jpegData(compressionQuality: 0.6)?.write(to: URL(fileURLWithPath: NSTemporaryDirectory() + "turn.jpg"))
        example.isHidden = true
        paint.shapes = []
    }

    /// 왼쪽 위 설정 메뉴: 항목이 다 있고, 비율을 바꿔도 버튼이 움직이지 않는지 본다
    private static func quick(_ screen: CameraController) {
        guard let root = screen.view, let menu = all(root, QuickMenu.self).first, let stage = all(root, PreviewView.self).first else { return log(false, "설정 메뉴") }
        let names = menu.menu?.children.flatMap { ($0 as? UIMenu)?.children.map(\.title) ?? [] } ?? []
        log(names == ["격자", "구도 안내", "인물사진 (배경 흐림)", "플래시 자동", "플래시 끄기", "플래시 켜기", "4:3", "16:9", "1:1"], "설정 메뉴: \(names)")
        let old = menu.choice
        menu.set { $0.ratio = .normal }
        root.setNeedsLayout()
        let before = fixed(root)
        for ratio in Ratio.allCases {
            menu.set { $0.ratio = ratio }
            root.setNeedsLayout()
            let same = fixed(root) == before, box = stage.frame
            log(same && abs(box.height / box.width - ratio.long) < 0.01 && root.bounds.contains(box), "비율 \(ratio.rawValue): \(box)")
            sizes(root, ratio.rawValue)
        }
        menu.set { $0.ratio = .square; $0.flash = .auto; $0.grid = false }
        let again = QuickMenu().choice
        log(again.ratio == .square && again.flash == .auto && !again.grid, "비율, 플래시, 격자를 기억함")
        menu.set { $0.guide = false }
        menu.set { $0 = old }
    }

    /// 비율 자르기와 배경 흐림. 깊이가 담긴 사진을 만들어 방향과 크기가 그대로인지 본다
    private static func develop() {
        // 줄무늬 바탕. 왼쪽 위 구석만 빨갛다 (원본 화소 기준)
        func photo(_ turn: Int, depth: Bool) -> Data? {
            let w = 1600, h = 1200
            guard let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                    bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
            for x in stride(from: 0, to: w, by: 8) {
                c.setFillColor(gray: x % 16 == 0 ? 0.1 : 0.9, alpha: 1)
                c.fill(CGRect(x: x, y: 0, width: 8, height: h))
            }
            c.setFillColor(red: 1, green: 0, blue: 0, alpha: 1)
            c.fill(CGRect(x: 0, y: h - 300, width: 300, height: 300))
            let out = NSMutableData()
            guard let image = c.makeImage(), let target = CGImageDestinationCreateWithData(out, "public.jpeg" as CFString, 1, nil) else { return nil }
            CGImageDestinationAddImage(target, image, [kCGImagePropertyOrientation: turn] as CFDictionary)
            guard CGImageDestinationFinalize(target) else { return nil }
            return depth ? deepen(image, turn) : out as Data
        }
        // 가운데만 가까운 깊이를 사진에 함께 담는다. 몇 가지 방법 가운데 아이폰이 읽을 수 있는 것을 쓴다
        func deepen(_ image: CGImage, _ turn: Int) -> Data? {
            let dw = 400, dh = 300, row = dw * 2
            var near = [Float16](repeating: 0.2, count: dw * dh)
            for y in 75..<225 { for x in 100..<300 { near[y * dw + x] = 2 } }
            let bytes = near.withUnsafeBytes { Data($0) }
            let shape: [CFString: Any] = [kCGImagePropertyPixelFormat: kCVPixelFormatType_DisparityFloat16, kCGImagePropertyWidth: dw, kCGImagePropertyHeight: dh, kCGImagePropertyBytesPerRow: row]
            let note = CGImageMetadataCreateMutable()
            CGImageMetadataRegisterNamespaceForPrefix(note, "http://ns.apple.com/depthData/1.0/" as CFString, "depthData" as CFString, nil)
            for (key, value) in [("Accuracy", "relative"), ("Filtered", "true"), ("Quality", "high"), ("DepthDataVersion", "65538")] {
                if !CGImageMetadataSetValueWithPath(note, nil, "depthData:\(key)" as CFString, value as CFString) { print("CHECK 깊이 설명 못 씀", key) }
            }
            var info: [CFString: Any] = [kCGImageAuxiliaryDataInfoData: bytes, kCGImageAuxiliaryDataInfoDataDescription: shape]
            func write(_ kind: CFString, _ extra: [AnyHashable: Any]) -> Data? {
                let out = NSMutableData()
                guard let target = CGImageDestinationCreateWithData(out, "public.jpeg" as CFString, 1, nil) else { return nil }
                CGImageDestinationAddImage(target, image, [kCGImagePropertyOrientation: turn] as CFDictionary)
                CGImageDestinationAddAuxiliaryDataInfo(target, kind, extra as CFDictionary)
                return CGImageDestinationFinalize(target) ? out as Data : nil
            }
            var made: [(String, Data?)] = [("그대로", write(kCGImageAuxiliaryDataTypeDisparity, info))]
            info[kCGImageAuxiliaryDataInfoMetadata] = note
            made.append(("설명과 함께", write(kCGImageAuxiliaryDataTypeDisparity, info)))
            do {
                let depth = try AVDepthData(fromDictionaryRepresentation: info)
                var kind: NSString?
                let extra = depth.dictionaryRepresentation(forAuxiliaryDataType: &kind)
                if let extra, let kind { made.append(("깊이 자료", write(kind, extra))) }
                let picture = CIImage(cgImage: image).settingProperties([kCGImagePropertyOrientation as String: turn])
                made.append(("그림 도구", CIContext().jpegRepresentation(of: picture, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!, options: [.avDepthData: depth])))
            } catch { print("CHECK 깊이 자료 오류", error) }
            var best: Data?
            for (name, data) in made {
                let source = data.flatMap { CGImageSourceCreateWithData($0 as CFData, nil) }
                let has = source.map { CGImageSourceCopyAuxiliaryDataInfoAtIndex($0, 0, kCGImageAuxiliaryDataTypeDisparity) != nil } ?? false
                let filter = data.flatMap { CIContext().depthBlurEffectFilter(forImageData: $0, options: nil) }
                if turn == 1 { print("CHECK 깊이 사진 \(name): 크기 \(data?.count ?? 0) 깊이 \(has) 흐림 도구 \(filter != nil) 결과 \(filter?.outputImage?.extent ?? .zero)") }
                if best == nil, has, filter?.outputImage != nil { best = data }
            }
            if turn == 1 {
                let flat = CIImage(bitmapData: bytes, bytesPerRow: row, size: CGSize(width: dw, height: dh), format: .Lh, colorSpace: nil)
                let filter = CIContext().depthBlurEffectFilter(for: CIImage(cgImage: image), disparityImage: flat, portraitEffectsMatte: nil, orientation: .up, options: nil)
                print("CHECK 깊이 따로 넣기: 흐림 도구 \(filter != nil) 결과 \(filter?.outputImage?.extent ?? .zero)")
            }
            return best ?? made.compactMap(\.1).last
        }
        /// 보이는 방향으로 세운 그림의 화소. 자리는 0~1
        func look(_ data: Data) -> (size: CGSize, red: (Double, Double) -> Bool, rough: (Double, Double) -> Double)? {
            guard let image = UIImage(data: data), let buffer = Pixels.buffer(from: image, longest: 1600) else { return nil }
            let w = CVPixelBufferGetWidth(buffer), h = CVPixelBufferGetHeight(buffer), row = CVPixelBufferGetBytesPerRow(buffer)
            CVPixelBufferLockBaseAddress(buffer, .readOnly)
            defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
            let all = Data(bytes: CVPixelBufferGetBaseAddress(buffer)!, count: row * h)
            func at(_ x: Int, _ y: Int, _ k: Int) -> Double { Double(all[min(h - 1, max(0, y)) * row + min(w - 1, max(0, x)) * 4 + k]) }
            return (image.size,
                    { u, v in at(Int(u * Double(w)), Int(v * Double(h)), 2) > 170 && at(Int(u * Double(w)), Int(v * Double(h)), 1) < 90 },
                    { u, v in // 이웃한 화소의 차이. 흐리면 작아진다
                        var sum = 0.0
                        for i in -20..<20 { for j in -20..<20 {
                            let x = Int(u * Double(w)) + i, y = Int(v * Double(h)) + j
                            sum += abs(at(x, y, 1) - at(x + 1, y, 1)) + abs(at(x, y, 1) - at(x, y + 1, 1))
                        } }
                        return sum / 1600
                    })
        }
        // 방향 6은 오른쪽으로 90°, 3은 180° 돌려 보이는 사진. 빨간 구석이 어디에 보여야 하는지
        let corners: [Int: (Double, Double)] = [1: (0.05, 0.05), 6: (0.95, 0.05), 3: (0.95, 0.95), 8: (0.05, 0.95)]
        for (turn, corner) in corners.sorted(by: { $0.key < $1.key }) {
            guard let plain = photo(turn, depth: false), let wide = look(Develop.finish(plain, ratio: .wide, blur: false).data),
                  let square = look(Develop.finish(plain, ratio: .square, blur: false).data) else { log(false, "비율 자르기 \(turn)"); continue }
            let long = max(wide.size.width, wide.size.height) / min(wide.size.width, wide.size.height)
            log(Develop.finish(plain, ratio: .normal, blur: false).data == plain, "4:3은 카메라가 준 사진 그대로")
            log(abs(long - 16 / 9) < 0.01 && square.size.width == square.size.height && wide.red(corner.0, corner.1) && square.red(corner.0, corner.1)
                && (wide.size.width > wide.size.height) == (turn == 1 || turn == 3), "비율 자르기, 방향 \(turn): \(wide.size) \(square.size)")
            guard let deep = photo(turn, depth: true) else { log(false, "깊이 사진 만들기"); continue }
            let made = Develop.finish(deep, ratio: .normal, blur: true)
            guard let before = look(deep), let after = look(made.data) else { log(false, "배경 흐림 열기"); continue }
            print("CHECK 배경 흐림 방향 \(turn) 됨 \(made.blurred) 크기 \(before.size)→\(after.size) 바탕 \(before.rough(0.5, 0.9))→\(after.rough(0.5, 0.9)) 가운데 \(before.rough(0.5, 0.5))→\(after.rough(0.5, 0.5))")
            log(made.blurred && after.size == before.size && after.red(corner.0, corner.1), "배경을 흐려도 크기와 방향이 그대로 \(turn)")
            log(after.rough(0.5, 0.9) < before.rough(0.5, 0.9) * 0.7 && after.rough(0.5, 0.5) > before.rough(0.5, 0.5) * 0.7, "바탕만 흐려지고 가운데는 또렷함 \(turn)")
        }
        let flat = photo(1, depth: false) ?? Data()
        log(Develop.finish(flat, ratio: .normal, blur: true).data == flat, "깊이가 없으면 보통 사진 그대로")
    }

    /// 연속 촬영한 사진이 모두 앱에 남고, 끝난 뒤 사진 앱에도 모두 저장되는지 본다
    private static func burst(_ screen: CameraController, _ image: UIImage) {
        for _ in 0..<5 { screen.keepBurst(image.jpegData(compressionQuality: 0.9) ?? Data()) }
        log(AlbumStore().shots.count == 5 && AlbumStore().shots.allSatisfy { !$0.saved }, "연속 촬영 5장을 앱에 보관")
        screen.finishBurst()
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
            let kept = AlbumStore()
            log(kept.shots.count == 5 && kept.shots.allSatisfy { $0.saved && kept.linked($0) }, "연속 촬영을 사진 앱에 한 번에 저장")
            kept.removeAll()
            finish()
        }
    }

    private static func finish() {
        print("CHECK DONE 실패 \(failed)개")
        fflush(stdout)
        exit(failed == 0 ? 0 : 1)
    }

    private static func brain() {
        guard let brain = Brain() else { return log(false, "brain.js 열기") }
        let eyes = Eyes()
        for name in ["cafe-center", "cafe-diag", "person-full", "person-low", "city-thirds"] {
            guard let image = UIImage(named: name), let buffer = Pixels.buffer(from: image, longest: 1200) else {
                log(false, "그림 \(name)")
                continue
            }
            let things = eyes.things(buffer), body = eyes.body(buffer), faces = eyes.faces(buffer, blink: true)
            print("CHECK THINGS", name, things.prefix(3).map { $0.map { String(format: "%.3f", $0) }.joined(separator: " ") })
            print("CHECK BODY", name, body == nil ? "없음" : body!.map { String(format: "%.2f,%.2f,%.1f", $0[0], $0[1], $0[2]) }.joined(separator: " "), "얼굴", faces.count)
            guard let city = Pixels.small(buffer, area: Config.cityPixels), let land = Pixels.small(buffer, area: Config.landPixels),
                  let sharp = Pixels.small(buffer, area: Config.checkPixels) else { return log(false, "화소 줄이기") }
            print("CHECK PIXEL", name, city.width, city.height, "왼쪽 위", Array(land.data.prefix(4)), "오른쪽 아래", Array(land.data.suffix(4)))
            brain.begin(view: "still", scene: "")
            _ = brain.plan()
            var look = Brain.Look()
            look.poseDone = true
            look.pose = body
            look.things = things
            look.city = [city.width, city.height]
            look.land = [land.width, land.height]
            let start = Date()
            let advice = brain.step(look, city: city.data, land: land.data)
            let ms = Int(Date().timeIntervalSince(start) * 1000)
            log(advice != nil && !(advice!.draw.isEmpty), "\(name): \(advice?.scene ?? "-") / \(advice?.text ?? "-") / \(advice?.tip ?? "-") / 예시 \(advice?.example.key ?? "-") / \(ms)ms")
            let notes = brain.check(sharp: sharp, small: land, faces: faces)
            print("CHECK NOTES", name, notes.map(\.text))
        }
        // 실제 사진 (tests/photos)
        let photos = ProcessInfo.processInfo.arguments.last ?? ""
        for name in ["astronaut", "coffee"] {
            guard let image = UIImage(contentsOfFile: photos + "/" + name + ".jpg"), let buffer = Pixels.buffer(from: image) else {
                log(false, "사진 \(name) 열기: \(photos)")
                continue
            }
            let things = eyes.things(buffer), body = eyes.body(buffer), faces = eyes.faces(buffer, blink: true)
            print("CHECK PHOTO", name, "물건", things.prefix(4).map { $0.map { String(format: "%.3f", $0) }.joined(separator: " ") })
            print("CHECK PHOTO", name, "관절", body?.map { String(format: "%.2f,%.2f,%.1f", $0[0], $0[1], $0[2]) }.joined(separator: " ") ?? "없음")
            print("CHECK PHOTO", name, "눈 윤곽", eyes.eyePoints(buffer))
            print("CHECK PHOTO", name, "눈에 띄는 것", eyes.subject(buffer)?.boxes.map { $0.map { String(format: "%.2f", $0) }.joined(separator: " ") } ?? ["없음"])
            print("CHECK PHOTO", name, "분류", eyes.place(buffer)?.sorted { $0.value > $1.value }.prefix(6).map { "\($0.key) \(String(format: "%.2f", $0.value))" } ?? ["못 씀"])
            print("CHECK PHOTO", name, "얼굴", faces.map { $0.map { String(format: "%.2f", $0) }.joined(separator: " ") })
            guard let small = Pixels.small(buffer, area: Config.landPixels), let sharp = Pixels.small(buffer, area: Config.checkPixels) else { continue }
            let notes = brain.check(sharp: sharp, small: small, faces: faces).map(\.key)
            if let city = Pixels.small(buffer, area: Config.cityPixels) {
                brain.begin(view: "still", scene: "")
                _ = brain.plan()
                var look = Brain.Look()
                look.ar = Double(CVPixelBufferGetWidth(buffer)) / Double(CVPixelBufferGetHeight(buffer))
                look.poseDone = true
                look.pose = body
                look.faces = faces
                look.things = things
                look.place = eyes.place(buffer)
                look.city = [city.width, city.height]
                look.land = [small.width, small.height]
                let advice = brain.step(look, city: city.data, land: small.data)
                log(advice?.scene == (name == "astronaut" ? "person" : "cafe"), "\(name) 장면: \(advice?.scene ?? "-") / \(advice?.text ?? "-")")
            }
            print("CHECK PHOTO", name, "찍은 뒤 확인", notes)
            if name == "astronaut" { log(faces.count == 1 && !notes.contains("eyes"), "사람 얼굴을 찾고 뜬 눈을 감았다고 하지 않음") }
            if name == "coffee" { log(things.contains { $0[5] == 0 && $0[4] > 0.4 }, "커피잔을 찾음") }
        }
        brain.begin(view: "live", scene: "")
        var live: Brain.Advice?
        if let image = UIImage(named: "cafe-center"), let buffer = Pixels.buffer(from: image, longest: 1200) {
            for i in 0..<20 {
                guard let plan = brain.plan() else { return log(false, "plan") }
                var look = Brain.Look()
                look.now = Double(i) * 100
                look.down = 70
                look.roll = 0
                look.poseDone = plan.pose
                if plan.things { look.things = eyes.things(buffer) }
                let city = plan.city ? Pixels.small(buffer, area: Config.cityPixels) : nil
                let land = plan.land || plan.light ? Pixels.small(buffer, area: Config.landPixels) : nil
                if let city { look.city = [city.width, city.height] }
                if let land { look.land = [land.width, land.height] }
                live = brain.step(look, city: city?.data, land: land?.data)
            }
        }
        log(live?.settled == true, "실시간 안내: \(live?.scene ?? "-") / \(live?.text ?? "-") / \(live?.tip ?? "-")")
        for key in ["person-thirds", "person-gaze", "person-dutch", "land-half", "free-center"] { log(UIImage(named: key) != nil, "예시 그림 \(key)") }
    }

    private static func album() -> AlbumStore {
        let album = AlbumStore()
        album.removeAll()
        let data = UIImage(named: "cafe-center")?.jpegData(compressionQuality: 0.9) ?? Data()
        log(album.add(data, scene: "cafe") && album.add(data, scene: "free"), "사진 보관")
        log(AlbumStore().shots.count == 2 && AlbumStore().shots.last?.scene == "cafe", "다시 켜도 사진이 남음")
        if let shot = album.shots.first { log(album.picture(shot, side: 160) != nil, "작은 사진 만들기") }
        return album
    }

    private static func texts(_ view: UIView) -> [String] {
        if view.isHidden || view.alpha == 0 { return [] }
        let own = [(view as? UILabel)?.text].compactMap { $0 }.filter { !$0.isEmpty }
        return own + view.subviews.flatMap(texts)
    }

    /// 화면 밖으로 나가거나 크기가 없는 버튼과 글자 찾기
    private static func sizes(_ root: UIView, _ name: String) {
        root.layoutIfNeeded()
        func walk(_ view: UIView) {
            if view.isHidden || view.alpha == 0 || view is UIScrollView { return }
            if view is UIButton || view is UILabel || view is GuideView || view is PreviewView {
                let box = view.convert(view.bounds, to: root)
                let title = (view as? UILabel)?.text ?? view.accessibilityLabel ?? (view as? UIButton)?.title(for: .normal) ?? "\(type(of: view))"
                let ok = box.width > 0 && box.height > 0 && root.bounds.insetBy(dx: -1, dy: -1).contains(box)
                if !(view is UILabel && (view as! UILabel).text?.isEmpty != false) {
                    log(ok, "\(name) \(title): x\(Int(box.minX)) y\(Int(box.minY)) \(Int(box.width))×\(Int(box.height))")
                }
            }
            view.subviews.forEach(walk)
        }
        walk(root)
    }
}
#endif
