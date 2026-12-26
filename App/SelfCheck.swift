#if DEBUG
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
                turn(screen) {
                    album.removeAll()
                    log(album.shots.isEmpty, "사진 모두 삭제")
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
        log(groups.map(\.title) == ["즉석 구도", "인물", "자연+인물", "도시+인물", "실내", "자연·풍경", "도시풍경", "도시+자연", "도시·건물", "카페", "일반"], "장면 메뉴: \(groups.map { "\($0.title) \($0.children.count)" })")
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
            finish()
        }
    }

    /// 가로로 돌려 배치를 본다
    private static func turn(_ screen: CameraController, then: @escaping () -> Void) {
        print("CHECK 지원 방향", Bundle.main.infoDictionary?["UISupportedInterfaceOrientations"] ?? "없음",
              screen.view.window?.rootViewController?.supportedInterfaceOrientations.rawValue ?? 0)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
            screen.view.window?.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
            screen.view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight)) { print("CHECK 회전 오류", $0) }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
            let turned = screen.view.bounds.width > screen.view.bounds.height
            print("CHECK 회전", turned ? "됨" : "안 됨 (가상 아이폰). 크기만 바꿔 배치를 본다", screen.view.bounds.size, screen.view.window?.safeAreaInsets ?? .zero)
            if !turned { screen.view.frame = CGRect(x: 0, y: 0, width: 874, height: 402) }
            screen.view.setNeedsLayout()
            sizes(screen.view, "가로")
            then()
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
