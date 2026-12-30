#if DEBUG
import CoreImage
import ImageIO
import Photos
import UIKit

/// 클라우드의 가상 아이폰에서만 도는 점검. 설치하는 앱(Release)에는 들어가지 않는다
enum SelfCheck {
    static var any: Bool { wanted || deleteWanted || dragWanted }
    static var wanted: Bool { ProcessInfo.processInfo.arguments.contains("-selfcheck") }
    private static var failed = 0

    private static func log(_ ok: Bool, _ text: String) {
        if !ok { failed += 1 }
        print("CHECK", ok ? "OK  " : "FAIL", text)
        fflush(stdout)
    }

    private static var started = false

    /// 장면 메뉴는 뒤에서 채워진다. 느린 맥에서는 늦으므로 최대 30초 기다렸다가 시작한다
    static func run(on screen: CameraController, tries: Int = 60) {
        guard !started else { return }
        if tries > 0, (all(screen.view, SceneMenu.self).first?.menu?.children.count ?? 0) < 2 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { run(on: screen, tries: tries - 1) }
            return
        }
        started = true
        log(screen.view.window != nil, "카메라 화면이 뜸 \(screen.view.bounds.size)")
        sizes(screen.view, "카메라")
        menus(screen.view)
        card(screen.view)
        poses(screen.view)
        brain()
        linking()
        quick(screen)
        words()
        develop()
        let album = album()
        let guide = Guide()
        guard let image = UIImage(named: "cafe-center") else { return finish() }
        let page = AlbumController(album: album, guide: guide)
        page.modalPresentationStyle = .fullScreen
        screen.present(page, animated: false)
        looking(page, album) {
            saving(page, album) {
                choosing(page, album)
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

    /// 처음에는 사진 모음이 보이고, 사진을 열면 사진만, '구도 제안'을 눌러야 안내가 보이는지 본다
    private static func looking(_ page: AlbumController, _ album: AlbumStore, then: @escaping () -> Void) {
        func button(_ title: String) -> UIButton? { all(page.view, UIButton.self).first { $0.title(for: .normal) == title || $0.accessibilityLabel == title } }
        func words() -> [String] { all(page.view, MessageView.self).flatMap(texts) }
        func after(_ seconds: Double, _ run: @escaping () -> Void) { DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: run) }
        after(1.5) {
            guard let grid = all(page.view, PhotoGrid.self).first else { return log(false, "사진 모음") }
            sizes(page.view, "사진 모음")
            log(!grid.isHidden && words().isEmpty && button("갤러리에서 사진 고르기")?.isHidden == false && button("구도 제안")?.isHidden == true && tools(page.view).isEmpty, "앨범을 열면 사진 모음이 먼저 보임")
            grid.onOpen?(album.shots[0])
            after(2) {
                sizes(page.view, "사진 한 장")
                log(grid.isHidden && words().isEmpty && all(page.view, GuideView.self).allSatisfy(\.shapes.isEmpty) && button("갤러리에서 사진 고르기")?.isHidden == true, "사진을 열면 사진만 보임: \(words())")
                picture(page.view, "photo")
                button("구도 제안")?.sendActions(for: .touchUpInside)
                // 느린 맥에서는 처음 살펴볼 때 오래 걸리므로 답이 나올 때까지 최대 25초 기다리고, 걸린 시간을 남긴다
                let asked = CACurrentMediaTime()
                func told() -> Bool { words().contains { $0.contains("좋아요") || $0.contains("맞아요") || $0.contains("눌러") } }
                func wait(_ done: @escaping () -> Void) {
                    if told() || CACurrentMediaTime() - asked > 25 { done() } else { after(0.5) { wait(done) } }
                }
                wait {
                    log(told(), "구도 제안: \(words()) \(String(format: "%.1f", CACurrentMediaTime() - asked))초")
                    picture(page.view, "suggest")
                    button("구도 제안")?.sendActions(for: .touchUpInside)
                    log(words().isEmpty && all(page.view, GuideView.self).allSatisfy(\.shapes.isEmpty), "다시 누르면 사진만 남음")
                    button("구도 제안")?.sendActions(for: .touchUpInside)
                    after(3, then)
                }
            }
        }
    }

    /// 사진을 보는 동안 저장이 끝나 파일 이름이 바뀌어도 사진이 열리는지, 저장 버튼이 없는지 본다
    private static func saving(_ page: AlbumController, _ album: AlbumStore, then: @escaping () -> Void) {
        func film() -> [UIButton] { all(page.view, UIButton.self).filter { $0.accessibilityLabel == "사진" }.sorted { $0.frame.minX < $1.frame.minX } }
        func after(_ seconds: Double, _ run: @escaping () -> Void) { DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: run) }
        func words() -> [String] { all(page.view, MessageView.self).flatMap(texts) }
        let old = album.shots
        log(tools(page.view) == ["Claude에 묻기", "삭제"], "사진 한 장의 버튼: \(tools(page.view))")
        album.saveLeft {}
        after(6) {
            log(album.shots.count == 2 && album.shots.allSatisfy(\.saved) && album.saving.isEmpty, "저장하지 못했던 사진을 다시 저장")
            log(old.allSatisfy { album.picture($0, side: 160) != nil }, "저장해서 이름이 바뀐 사진도 열림")
            film().last?.sendActions(for: .touchUpInside)
            after(1) {
                log(film().count == 2 && film().last?.layer.borderWidth ?? 0 > 0, "저장한 뒤 다른 사진 열기")
                log(words().isEmpty, "다른 사진을 열면 다시 사진만 보임: \(words())")
                then()
            }
        }
    }
    /// 아래쪽 버튼 줄의 이름들
    private static func tools(_ root: UIView) -> [String] {
        root.subviews.compactMap { $0 as? UIStackView }.flatMap(\.arrangedSubviews).compactMap { ($0 as? UIButton)?.title(for: .normal) }
    }

    /// 뒤로 가면 사진 모음으로 돌아가고, '선택'을 누르면 고른 장수에 따라 버튼이 켜지고, 취소하면 다시 사진 모음인지 본다
    private static func choosing(_ page: AlbumController, _ album: AlbumStore) {
        guard let root = page.view, let grid = all(root, PhotoGrid.self).first else { return log(false, "사진 모음") }
        func tool(_ title: String) -> UIButton? { all(root, UIButton.self).first { $0.title(for: .normal) == title } }
        all(root, UIButton.self).first { $0.accessibilityLabel == "사진 모음으로 돌아가기" }?.sendActions(for: .touchUpInside)
        log(!grid.isHidden && !grid.picking, "사진에서 뒤로 가면 사진 모음")
        tool("선택")?.sendActions(for: .touchUpInside)
        root.layoutIfNeeded()
        log(!grid.isHidden && grid.picked.isEmpty && tool("삭제")?.isEnabled == false && tools(root) == ["모두 선택", "Claude에 묻기", "삭제"], "선택: 고르기 전에는 삭제가 꺼짐, 버튼 \(tools(root))")
        tool("모두 선택")?.sendActions(for: .touchUpInside)
        log(grid.picked.map(\.id) == album.shots.map(\.id) && tool("삭제")?.isEnabled == true && texts(root).contains("2장 선택"), "모두 선택: \(texts(root))")
        sizes(root, "선택")
        tool("모두 해제")?.sendActions(for: .touchUpInside)
        log(grid.picked.isEmpty && texts(root).contains("사진을 고르세요"), "모두 해제")
        tool("취소")?.sendActions(for: .touchUpInside)
        log(!grid.isHidden && !grid.picking && tools(root).isEmpty && album.shots.count == 2, "취소하면 버튼 없는 사진 모음으로 돌아옴")
    }

    /// 갤러리가 취소, 거절, 실패로 답하면 앱의 사진이 남고, 지웠다고 답하면 함께 지워지는지 본다
    private static func linking() {
        final class Fake: Gallery {
            var next = Answer.cancelled, asked: [String] = [], fail = false
            override var ready: Bool { true }
            override func save(_ files: [URL], done: @escaping ([String]?) -> Void) { done(fail ? nil : files.map { "g-" + $0.lastPathComponent }) }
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
        // 자동 저장에 실패한 사진은 다음에 다시 저장한다
        for _ in 0..<2 { _ = again.add(Data([1]), scene: "free") }
        fake.fail = true
        again.save(again.shots) { _ in }
        log(again.shots.allSatisfy { !$0.saved } && again.saving.isEmpty, "저장에 실패한 사진은 앱에 남음")
        fake.fail = false
        again.saveLeft {}
        log(again.shots.count == 2 && again.shots.allSatisfy { $0.saved && again.linked($0) } && again.saving.isEmpty, "실패한 사진을 다시 저장하고 갤러리 번호도 기억함")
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
        log(groups.map(\.title) == ["즉석 구도", "셀카", "인물", "자연·인물", "도시·인물", "실내", "자연·풍경", "도시풍경", "도시·자연", "도시·건물", "카페", "일반"], "장면 메뉴: \(groups.map { "\($0.title) \($0.children.count)" })")
        button.update(scene: "wild", mode: "tiny") // 가장 긴 이름
        root.setNeedsLayout()
        root.layoutIfNeeded()
        let others = root.subviews.filter { $0 !== button && $0 is UIButton && !$0.isHidden }
        log(button.configuration?.title == "자연·인물 · 작은 사람, 큰 자연" && !others.contains { $0.frame.intersects(button.frame) }, "긴 메뉴 이름이 다른 버튼과 겹치지 않음: \(button.frame)")
        button.update(scene: "city", mode: "auto", title: "문 하나")
        log(button.configuration?.title == "도시·건물 · 문 하나", "고른 장면에서 자동으로 정한 구도 이름: \(button.configuration?.title ?? "")")
        button.update(scene: "", mode: "auto", title: "전신")
        root.layoutIfNeeded()
        log(button.configuration?.title == "자동 · 전신" && button.menu?.children.count == 13, "자동일 때 지금 구도 이름: \(button.configuration?.title ?? "")")
        button.update(scene: "", mode: "auto")
        log(button.configuration?.title == "장면 자동", "살펴보는 중에는 이름 없음")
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
        log(!view.isHidden && controls.count == 1 && controls.allSatisfy { !$0.isHidden && view.bounds.contains($0.frame) }, "작은 예시 그림만 보임: \(controls.map(\.frame))")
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
        picture(root, "card")
        rows.first?.sendActions(for: .touchUpInside)
        let idea = example.made.first ?? example.ideas[0]
        log(menu.configuration?.title?.hasSuffix(idea.title) == true || menu.configuration?.title?.contains("·") == true, "제안을 누르면 구도가 바뀜: \(menu.configuration?.title ?? "-")")
        menu.onPick?("", "auto")
        view.isHidden = true
    }

    /// 사람이 보이면 카드에 포즈 추천이 나오고, 버튼을 누르면 다른 포즈로 바뀌는지 본다
    private static func poses(_ root: UIView) {
        guard let view = all(root, ExampleView.self).first, let brain = Brain() else { return log(false, "포즈 추천") }
        // 화면에 온몸이 들어온 사람. 순서는 Eyes.swift와 같다
        let body: [[Double]] = [[0, 0.07], [0.01, 0.055], [-0.01, 0.055], [0.02, 0.06], [-0.02, 0.06], [0.06, 0.18], [-0.06, 0.18], [0.08, 0.32], [-0.08, 0.32],
                                [0.08, 0.45], [-0.08, 0.45], [0.04, 0.5], [-0.04, 0.5], [0.04, 0.73], [-0.04, 0.73], [0.04, 0.95], [-0.04, 0.95], [0, 0.17]]
            .map { [0.4 + $0[0], 0.1 + 0.8 * $0[1], 0.9] }
        func watch(_ pose: [[Double]]?, from start: Double) -> Brain.Example? {
            var last: Brain.Example?
            for i in 0..<30 {
                guard let next = brain.plan() else { return nil }
                var look = Brain.Look()
                look.now = start + Double(i) * 100
                look.poseDone = next.pose
                look.pose = next.pose ? pose : nil
                look.things = next.things ? [] : nil
                look.city = [180, 240]
                look.land = [120, 160]
                last = brain.step(look, city: next.city ? [UInt8](repeating: 120, count: 180 * 240 * 4) : nil,
                                  land: next.land || next.light ? [UInt8](repeating: 120, count: 120 * 160 * 4) : nil)?.example ?? last
            }
            return last
        }
        guard let empty = watch(nil, from: 1000), let found = watch(body, from: 5000) else { return log(false, "포즈 내용") }
        log(empty.poses.isEmpty, "사람이 없으면 포즈 추천도 없음")
        log(found.poses.count > 3 && found.poses.allSatisfy { UIImage(named: $0.key) != nil }, "사람이 보이면 포즈 추천: \(found.poses.map(\.title))")
        view.update(found, visible: true)
        view.subviews.compactMap { $0 as? UIControl }.first?.sendActions(for: .touchUpInside)
        guard let card = all(view, ExampleCard.self).first, !card.isHidden else { return log(false, "포즈 카드 열기") }
        card.alpha = 1
        func words() -> [String] { root.layoutIfNeeded(); card.layoutIfNeeded(); return all(card, UILabel.self).compactMap(\.text) }
        let first = words()
        log(first.contains("이런 포즈 어때요") && found.poses.prefix(3).allSatisfy { first.contains($0.title) && first.contains($0.text) } && !first.contains(found.poses[3].title), "카드에 포즈 세 가지")
        picture(root, "pose")
        let more = all(card, UIButton.self).first { $0.accessibilityLabel == "다른 포즈 보기" }
        log((more?.bounds.height ?? 0) >= 44, "다른 포즈 보기 버튼 \(more?.bounds.size ?? .zero)")
        more?.sendActions(for: .touchUpInside)
        let second = words()
        log(second.contains(found.poses[3].title) && !second.contains(found.poses[0].title), "누르면 다음 포즈로 바뀜")
        log(second.contains { $0.hasPrefix("팔  ") } && second.contains { $0.hasPrefix("시선  ") }, "포즈마다 몸, 팔, 다리, 시선 설명")
        var picked = ""
        let before = view.onPose
        view.onPose = { picked = $0 }
        all(card, UIButton.self).first { $0.accessibilityHint == "누르면 카메라 화면에 표시합니다" }?.sendActions(for: .touchUpInside)
        view.onPose = before
        log(picked == found.poses[3].key, "포즈를 누르면 화면에 표시: \(picked)")
        view.close()
        seated(root, brain, body)
        view.isHidden = true
        steady(root)
    }

    /// 5초 들고 있으면 구도를 정하고 위치부터 차례로 알려 주는지 본다. 화면은 PIC-wait, PIC-steps로 남긴다
    private static func steady(_ root: UIView) {
        guard let brain = Brain(), let drawing = all(root, GuideView.self).first, let message = all(root, MessageView.self).first else { return log(false, "순서대로 안내") }
        let shape: [(Double, Double)] = [(0, 0.07), (0.01, 0.055), (-0.01, 0.055), (0.02, 0.06), (-0.02, 0.06), (0.06, 0.18), (-0.06, 0.18), (0.08, 0.32), (-0.08, 0.32),
                                         (0.08, 0.45), (-0.08, 0.45), (0.04, 0.5), (-0.04, 0.5), (0.04, 0.73), (-0.04, 0.73), (0.04, 0.95), (-0.04, 0.95), (0, 0.17)]
        var said: [String] = []
        func frame(_ i: Int) -> Brain.Advice? {
            guard let next = brain.plan() else { return nil }
            var look = Brain.Look()
            let tall = i < 100 ? 0.93 : 0.68, top = i < 100 ? 0.04 : 0.18, x = i < 150 ? 0.3 : 0.5 // 물러난 뒤 옆으로 옮긴다
            look.now = 1000 + Double(i) * 100
            look.W = drawing.bounds.width
            look.H = drawing.bounds.height
            look.down = 5
            look.roll = 0
            look.steady = true
            look.aim = [0, 0, 0, 1]
            look.shake = 0.01
            look.poseDone = next.pose
            look.things = next.things ? [] : nil // 못 찾았을 때 Eyes가 주는 값
            look.pose = next.pose ? shape.map { [x + $0.0, top + tall * $0.1, 0.9] } : nil
            look.city = [180, 240]
            look.land = [120, 160]
            return brain.step(look, city: next.city ? [UInt8](repeating: 120, count: 180 * 240 * 4) : nil,
                              land: next.land || next.light ? [UInt8](repeating: 120, count: 120 * 160 * 4) : nil)
        }
        let old = drawing.shapes
        for i in 0..<200 {
            guard let advice = frame(i) else { return log(false, "순서대로 안내 \(i)") }
            if said.last != advice.text { said.append(advice.text) }
            if i == 30 || i == 140 {
                drawing.shapes = advice.draw
                message.clear()
                message.show(advice.text, advice.tip, ok: advice.ok)
                root.layoutIfNeeded()
                picture(root, i == 30 ? "wait" : "steps")
            }
        }
        drawing.shapes = old
        message.clear()
        log(said.count == 6 && said[0].contains("5초") && said[2].contains("정했어요") && said[3].hasPrefix("1 위치") && said[4].hasPrefix("3 맞추기") && said[5].hasPrefix("좋아요"), "순서대로 안내: \(said)")
    }

    /// 빈 의자와 테이블이 보일 때 앉을 자리, 팔 자리, 겹쳐 그린 사람을 본다. 화면은 PIC-seat로 남긴다
    private static func seated(_ root: UIView, _ brain: Brain, _ body: [[Double]]) {
        let small = body.map { [0.24 + ($0[0] - 0.4) * 0.8, 0.12 + ($0[1] - 0.1) * 0.9, $0[2]] }
        func watch(from start: Double, _ size: CGSize) -> Brain.Advice? {
            var last: Brain.Advice?
            for i in 0..<40 {
                guard let next = brain.plan() else { return nil }
                var look = Brain.Look()
                look.now = start + Double(i) * 100
                look.W = size.width
                look.H = size.height
                look.poseDone = next.pose
                look.pose = next.pose ? small : nil
                look.things = next.things ? [[0.46, 0.42, 0.2, 0.42, 0.8, 22], [0.68, 0.52, 0.3, 0.32, 0.8, 27]] : nil // 의자와 테이블
                look.city = [180, 240]
                look.land = [120, 160]
                last = brain.step(look, city: next.city ? [UInt8](repeating: 120, count: 180 * 240 * 4) : nil,
                                  land: next.land || next.light ? [UInt8](repeating: 120, count: 120 * 160 * 4) : nil) ?? last
            }
            return last
        }
        guard let drawing = all(root, GuideView.self).first else { return log(false, "안내 그림") }
        let size = drawing.bounds.size
        guard let hint = watch(from: 20000, size) else { return log(false, "앉을 자리") }
        func names(_ a: Brain.Advice) -> [String] { a.draw.compactMap(\.t) }
        log(names(hint).contains("앉기 좋은 곳"), "빈 의자가 보이면 앉기 좋은 곳: \(names(hint)) / \(hint.example.around)")
        log(hint.example.poses.first?.why.contains("의자") == true, "의자에 앉는 포즈를 먼저: \(hint.example.poses.map(\.title))")
        brain.pose("pose-tableelbow")
        guard let shown = watch(from: 24000, size) else { return log(false, "고른 포즈") }
        log(names(shown).contains("여기 앉기") && names(shown).contains("팔 여기") && shown.marked, "앉을 자리와 팔 자리: \(names(shown)) / \(shown.tip)")
        let old = drawing.shapes
        drawing.shapes = shown.draw
        picture(root, "seat")
        drawing.shapes = old
        brain.wipe()
        log(watch(from: 28000, size).map { !names($0).contains("여기 앉기") } == true, "표시 지우기를 누르면 사라짐")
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
        return root.subviews.filter { $0 is UIButton }.map(\.frame)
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
        picture(root, "turn")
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
            let now = fixed(root), box = stage.frame
            log(abs(box.height / box.width - ratio.long) < 0.01 && root.bounds.contains(box) && box.width == root.bounds.width, "비율 \(ratio.rawValue): 옆이 비지 않음 \(box)")
            if ratio == .wide {
                let above = zip(now, before).filter { $1.minY < 120 }, below = root.subviews.filter { $0 is UIButton && $0.frame.minY > 400 }.map(\.frame)
                log(above.count == 2 && above.allSatisfy { $0 == $1 } && below.count == 3 && below.allSatisfy { $0.minY >= box.maxY && $0.maxY < root.bounds.height - 12 }, "16:9: 위쪽 버튼은 제자리, 촬영 버튼은 화면 아래 \(below)")
                wideShot(screen, stage)
            } else {
                log(now == before, "비율 \(ratio.rawValue): 버튼은 제자리")
            }
            sizes(root, ratio.rawValue)
        }
        menu.set { $0.ratio = .square; $0.flash = .auto; $0.grid = false }
        let again = QuickMenu().choice
        log(again.ratio == .square && again.flash == .auto && !again.grid, "비율, 플래시, 격자를 기억함")
        menu.set { $0.guide = false }
        menu.set { $0 = old }
    }

    /// 16:9에서 안내, 예시, 버튼이 서로 겹치지 않는지 본다
    private static func wideShot(_ screen: CameraController, _ stage: UIView) {
        guard let root = screen.view, let words = all(root, MessageView.self).first, let zoom = all(root, ZoomBar.self).first else { return log(false, "16:9 안내") }
        words.brief("두 걸음 물러나세요", "올려다봐서 건물이 위로 모여 보여요. 폰을 세우고 뒤로 물러나면 반듯해져요", seconds: 0.5)
        for angle in [90, 0] {
            screen.turn(to: angle)
            root.layoutIfNeeded()
            let text = words.convert(words.bounds, to: root)
            log(stage.frame.contains(text) && !text.intersects(zoom.convert(zoom.bounds, to: root))
                && !root.subviews.contains { $0 is UIButton && $0.frame.intersects(text) }, "16:9 \(angle)° 안내 문구가 버튼과 겹치지 않음: \(text)")
        }
        log(zoom.convert(zoom.bounds, to: root).maxY <= stage.frame.maxY + 1, "16:9 줌이 화면 안에 있음")
        picture(root, "wide")
    }
    private static func picture(_ root: UIView, _ name: String) {
        let image = UIGraphicsImageRenderer(size: root.bounds.size, format: .init(for: UITraitCollection(displayScale: 1.5))).image { root.layer.render(in: $0.cgContext) }
        try? image.jpegData(compressionQuality: 0.6)?.write(to: URL(fileURLWithPath: NSTemporaryDirectory() + name + ".jpg"))
    }

    /// 도움말이 없거나, 노란 빛 안내로 바뀌거나, 문구가 길어도 두 줄의 자리와 높이가 그대로인지 본다
    private static func words() {
        let view = MessageView()
        var tops: [[CGFloat]] = []
        for (text, tip, light) in [("왼쪽으로 움직이세요", "", ""), ("왼쪽으로 움직이세요", "화면 끝까지 채워보세요", ""), ("왼쪽으로 움직이세요", "화면 끝까지 채워보세요", "어두워요. 밝은 곳으로 가보세요"),
                                   ("찍으세요", "올려다봐서 건물이 위로 모여 보여요. 폰을 세우고 뒤로 물러나면 반듯해져요", "")] {
            view.show(text, tip, light: light, ok: text == "찍으세요")
            view.frame = CGRect(x: 0, y: 0, width: 370, height: view.height)
            view.layoutIfNeeded()
            let rows = all(view, PillLabel.self)
            tops.append([view.height] + rows.flatMap { [$0.frame.minY, $0.frame.height] })
            log(rows.count == 2 && rows.allSatisfy { $0.isHidden || $0.frame.width <= 370 && $0.frame.width > 40 } && rows[1].isHidden == (tip.isEmpty && light.isEmpty)
                && (light.isEmpty || rows[1].text == light && rows[1].textColor == .guideYellow), "안내 두 줄: \(rows.map { "\($0.text ?? "") \($0.frame)" })")
        }
        log(Set(tops).count == 1, "문구가 바뀌어도 두 줄의 위아래 자리는 그대로: \(tops[0])")
    }

    // MARK: 밀어서 여러 장 고르기 (tests/ui/DeleteTests.swift가 손가락 대신 민다)

    static var dragWanted: Bool { ProcessInfo.processInfo.arguments.contains("-dragcheck") }
    static func dragging(on screen: CameraController) {
        guard !started, let data = UIImage(named: "cafe-center")?.jpegData(compressionQuality: 0.9) else { return }
        started = true
        let album = AlbumStore()
        album.removeAll()
        for _ in 0..<9 { _ = album.add(data, scene: "free") }
        let page = AlbumController(album: album, guide: Guide())
        page.modalPresentationStyle = .fullScreen
        screen.present(page, animated: false)
    }

    /// 비율 자르기와 배경 흐림. 깊이가 담긴 사진을 만들어 방향과 크기가 그대로인지 본다
    private static func develop() {
        // 줄무늬 바탕. 왼쪽 위 구석만 빨갛다 (원본 화소 기준)
        func photo(_ turn: Int) -> Data? {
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
            return CGImageDestinationFinalize(target) ? out as Data : nil
        }
        // 원본 화소 기준으로 box(0~1, 왼쪽 위부터) 안만 가까운 깊이
        func depthOf(_ box: CGRect) -> Develop.Depth? {
            var made: CVPixelBuffer?
            CVPixelBufferCreate(nil, 400, 300, kCVPixelFormatType_DisparityFloat16, [kCVPixelBufferIOSurfacePropertiesKey: [:]] as CFDictionary, &made)
            guard let made else { return nil }
            CVPixelBufferLockBaseAddress(made, [])
            defer { CVPixelBufferUnlockBaseAddress(made, []) }
            let row = CVPixelBufferGetBytesPerRow(made) / 2
            guard let cell = CVPixelBufferGetBaseAddress(made)?.assumingMemoryBound(to: Float16.self) else { return nil }
            for y in 0..<300 { for x in 0..<400 { cell[y * row + x] = box.contains(CGPoint(x: Double(x) / 400, y: Double(y) / 300)) ? 2 : 0.2 } }
            return Develop.Depth(map: made, person: nil)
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
            guard let plain = photo(turn), let wide = look(Develop.finish(plain, ratio: .wide, depth: nil).data),
                  let square = look(Develop.finish(plain, ratio: .square, depth: nil).data) else { log(false, "비율 자르기 \(turn)"); continue }
            let long = max(wide.size.width, wide.size.height) / min(wide.size.width, wide.size.height)
            log(Develop.finish(plain, ratio: .normal, depth: nil).data == plain, "4:3은 카메라가 준 사진 그대로")
            log(abs(long - 16 / 9) < 0.01 && square.size.width == square.size.height && wide.red(corner.0, corner.1) && square.red(corner.0, corner.1)
                && (wide.size.width > wide.size.height) == (turn == 1 || turn == 3), "비율 자르기, 방향 \(turn): \(wide.size) \(square.size)")
            guard let deep = depthOf(CGRect(x: 0.25, y: 0.25, width: 0.5, height: 0.5)) else { log(false, "깊이 만들기"); continue }
            let made = Develop.finish(plain, ratio: .normal, depth: deep)
            guard let before = look(plain), let after = look(made.data) else { log(false, "배경 흐림 열기"); continue }
            print("CHECK 배경 흐림 방향 \(turn) 됨 \(made.blurred) 크기 \(before.size)→\(after.size) 바탕 \(before.rough(0.5, 0.9))→\(after.rough(0.5, 0.9)) 가운데 \(before.rough(0.5, 0.5))→\(after.rough(0.5, 0.5))")
            log(made.blurred && after.size == before.size && after.red(corner.0, corner.1), "배경을 흐려도 크기와 방향이 그대로 \(turn)")
            log(after.rough(0.5, 0.9) < before.rough(0.5, 0.9) * 0.7 && after.rough(0.5, 0.5) > before.rough(0.5, 0.5) * 0.7, "바탕만 흐려지고 가운데는 또렷함 \(turn)")
        }
        // 주인공이 가운데가 아니어도 주인공은 또렷하고 바탕은 흐린지. 위아래와 네 방향을 모두 본다
        for turn in [1, 3, 6, 8] {
            for (name, box, near, far) in [("왼쪽 위", CGRect(x: 0.2, y: 0.12, width: 0.2, height: 0.25), CGPoint(x: 0.3, y: 0.245), CGPoint(x: 0.7, y: 0.75)),
                                           ("오른쪽 아래", CGRect(x: 0.6, y: 0.62, width: 0.2, height: 0.25), CGPoint(x: 0.7, y: 0.745), CGPoint(x: 0.3, y: 0.4))] {
                guard let plain = photo(turn), let deep = depthOf(box), let seen = look(Develop.finish(plain, ratio: .normal, depth: deep).data) else { log(false, "주인공 초점"); continue }
                // 원본 화소의 자리를 보이는 방향의 자리로 옮긴다
                func spin(_ p: CGPoint) -> CGPoint { turn == 3 ? CGPoint(x: 1 - p.x, y: 1 - p.y) : turn == 6 ? CGPoint(x: 1 - p.y, y: p.x) : turn == 8 ? CGPoint(x: p.y, y: 1 - p.x) : p }
                let a = spin(near), b = spin(far), sharp = seen.rough(a.x, a.y), soft = seen.rough(b.x, b.y)
                log(sharp > 17 && soft < 12, "주인공이 \(name), 방향 \(turn): 주인공 \(sharp) 바탕 \(soft)")
            }
        }
        // 사람 자리를 알면 더 가까운 물건이 있어도 사람에게 맞춘다
        var mask: CVPixelBuffer?
        CVPixelBufferCreate(nil, 400, 300, kCVPixelFormatType_OneComponent8, nil, &mask)
        if let mask, let deep = depthOf(CGRect(x: 0.6, y: 0.62, width: 0.2, height: 0.25)) {
            CVPixelBufferLockBaseAddress(mask, [])
            let row = CVPixelBufferGetBytesPerRow(mask), cell = CVPixelBufferGetBaseAddress(mask)!.assumingMemoryBound(to: UInt8.self)
            for y in 0..<300 { for x in 0..<400 { cell[y * row + x] = (80..<160).contains(x) && (60..<200).contains(y) ? 255 : 0 } }
            CVPixelBufferUnlockBaseAddress(mask, [])
            let spot = Develop.subject(Develop.Depth(map: deep.map, person: mask)) ?? .zero
            log(CGRect(x: 0.2, y: 0.33, width: 0.2, height: 0.47).insetBy(dx: -0.01, dy: -0.01).contains(spot), "사람에게 초점: \(spot)")
        }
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

    /// 두 번째 인식 모델: 실제 사진의 탑과 고양이를 알아보고, 상자가 딱 맞고, 카메라 화면에서 주제와 구도 이름으로 이어지는지 본다
    private static func kinds(_ brain: Brain, _ eyes: Eyes, _ photos: String) {
        // [이름, 번호(KINDS 순서. 탑은 등대로 봐도 된다), 왼쪽, 위, 오른쪽, 아래]
        for (name, title, numbers, box) in [("tower", "탑", [3, 4], [0.398, 0.192, 0.672, 0.767]), ("cat", "고양이", [48], [0.003, 0, 0.956, 0.994])] as [(String, String, [Double], [Double])] {
            guard let image = UIImage(contentsOfFile: photos + "/" + name + ".jpg"), let buffer = Pixels.buffer(from: image) else {
                log(false, "사진 \(name) 열기: \(photos)")
                continue
            }
            _ = eyes.kinds(buffer)
            let start = Date(), found = eyes.kinds(buffer), ms = Int(Date().timeIntervalSince(start) * 1000)
            print("CHECK KINDS", name, "\(ms)ms", found.prefix(4).map { $0.map { String(format: "%.3f", $0) }.joined(separator: " ") })
            let best = found.first { numbers.contains($0[5]) }
            let sides: [Double] = best.map { [$0[0], $0[1], $0[0] + $0[2], $0[1] + $0[3]] } ?? [9, 9, 9, 9]
            let off = zip(sides, box).map { (a: Double, b: Double) in abs(a - b) }.max() ?? 1
            log((best?[4] ?? 0) > 0.4 && off < 0.08, "\(title)을(를) 알아보고 상자가 딱 맞음: \(String(format: "%.2f", best?[4] ?? 0)), 어긋남 \(String(format: "%.3f", off))")
            guard let city = Pixels.small(buffer, area: Config.cityPixels), let land = Pixels.small(buffer, area: Config.landPixels) else { continue }
            let place = eyes.place(buffer)
            var look = Brain.Look(), last: Brain.Advice?
            brain.pick("", "auto")
            brain.begin(view: "live", scene: "")
            look.ar = Double(CVPixelBufferGetWidth(buffer)) / Double(CVPixelBufferGetHeight(buffer))
            look.W = 300
            look.H = 300 / look.ar
            look.steady = true
            look.down = 0
            look.roll = 0
            look.aim = [0, 0, 0, 1]
            look.shake = 0
            look.city = [city.width, city.height]
            look.land = [land.width, land.height]
            for i in 0..<70 {
                guard let plan = brain.plan() else { return log(false, "plan") }
                look.now = 1000 + Double(i) * 150
                look.poseDone = plan.pose
                look.things = plan.things ? [] : nil
                look.place = plan.place ? place : nil
                look.kinds = plan.kinds ? found : nil
                last = brain.step(look, city: plan.city ? city.data : nil, land: plan.land || plan.light ? land.data : nil)
                if i == 5 { log(last?.title == "", "살펴보는 중에는 구도 이름이 빔") }
            }
            log(last.map { !$0.title.isEmpty && $0.title == $0.example.title } ?? false, "\(title) 사진의 구도 이름: \(last?.scene ?? "-") / \(last?.title ?? "-") / \(last?.text ?? "-")")
            let paper = UIImageView(image: image), marks = GuideView()
            paper.frame = CGRect(x: 0, y: 0, width: look.W, height: look.H)
            marks.frame = paper.bounds
            marks.shapes = last?.draw ?? []
            paper.addSubview(marks)
            marks.setNeedsDisplay()
            marks.layer.displayIfNeeded()
            picture(paper, "kind-" + name)
        }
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
        kinds(brain, eyes, photos)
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
