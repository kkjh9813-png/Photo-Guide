import ImageIO
import UIKit

/// 찍은 사진 보관. 이 앱만 볼 수 있는 폴더에 두고, 폰이 잠기면 암호화되며, iCloud 백업에서도 뺀다
final class AlbumStore {
    struct Shot: Equatable {
        let id: Int
        let scene: String
        var saved: Bool // 사진 앱에 저장했는지
        var name: String { "\(id)_\(scene)_\(saved ? 1 : 0).jpg" }

        init(id: Int, scene: String, saved: Bool) {
            self.id = id
            self.scene = scene
            self.saved = saved
        }
        init?(name: String) {
            let part = name.replacingOccurrences(of: ".jpg", with: "").split(separator: "_").map(String.init)
            guard part.count == 3, let id = Int(part[0]) else { return nil }
            self.init(id: id, scene: part[1], saved: part[2] == "1")
        }
    }

    private(set) var shots: [Shot] = [] // 새 사진이 앞
    private(set) var saving: Set<Int> = [] // 지금 사진 앱에 저장하는 중인 사진. 겹쳐 저장하지 않게 한다
    private let folder: URL
    private let gallery: Gallery
    private var links: [String: [String]] = [:]

    init(gallery: Gallery = Gallery()) {
        self.gallery = gallery
        var place = URL.applicationSupportDirectory.appending(path: "shots", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: place, withIntermediateDirectories: true,
                                                 attributes: [.protectionKey: FileProtectionType.complete])
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? place.setResourceValues(values)
        folder = place
        let names = (try? FileManager.default.contentsOfDirectory(atPath: place.path)) ?? []
        shots = names.compactMap(Shot.init(name:)).sorted { $0.id > $1.id }
        readLinks()
    }

    /// 저장하면 파일 이름이 바뀌므로 번호로 지금 이름을 찾는다
    private func file(_ shot: Shot) -> URL { folder.appending(path: now(shot).name) }
    func now(_ shot: Shot) -> Shot { shots.first { $0.id == shot.id } ?? shot }
    func data(_ shot: Shot) -> Data? { try? Data(contentsOf: file(shot)) }

    func add(_ data: Data, scene: String) -> Bool {
        let now = Int(Date().timeIntervalSince1970 * 1000)
        let shot = Shot(id: max(now, (shots.first?.id ?? 0) + 1), scene: scene, saved: false)
        do {
            try data.write(to: file(shot), options: [.atomic, .completeFileProtection])
        } catch {
            return false
        }
        shots.insert(shot, at: 0)
        return true
    }

    /// 앱에서만 지운다
    func remove(_ shot: Shot) {
        try? FileManager.default.removeItem(at: file(shot))
        shots.removeAll { $0.id == shot.id }
        if links.removeValue(forKey: "\(shot.id)") != nil { writeLinks() }
    }
    func removeAll() { shots.forEach(remove) }

    /// 필요한 크기로만 읽어 메모리를 아낀다
    func picture(_ shot: Shot, side: Int) -> UIImage? { Self.read(file(shot), side) }
    private static func read(_ place: URL, _ side: Int) -> UIImage? {
        guard let source = CGImageSourceCreateWithURL(place as CFURL, nil) else { return nil }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: side,
        ]
        return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary).map { UIImage(cgImage: $0) }
    }

    /// 여러 장을 보일 때 화면이 멈추지 않게 뒤에서 읽는다
    func load(_ shot: Shot, side: Int, done: @escaping (UIImage?) -> Void) {
        let place = file(shot)
        Self.reading.async {
            let image = Self.read(place, side)
            DispatchQueue.main.async {
                // 읽는 사이에 저장이 끝나 파일 이름이 바뀌었으면 새 이름으로 다시 읽는다
                if image == nil, self.file(shot) != place { self.load(shot, side: side, done: done) } else { done(image) }
            }
        }
    }
    private static let reading = DispatchQueue(label: "photoguide.thumbs", qos: .userInitiated)

    /// 사진 앱에 저장하고, 나중에 함께 지울 수 있게 갤러리 번호를 적어 둔다
    func save(_ list: [Shot], done: @escaping (Bool) -> Void) {
        saving.formUnion(list.map(\.id))
        gallery.save(list.map { file($0) }) { ids in
            if let ids {
                for (shot, id) in zip(list, ids) where !id.isEmpty { self.links["\(shot.id)", default: []].append(id) }
                self.writeLinks()
                self.markSaved(list)
            }
            self.saving.subtract(list.map(\.id))
            done(ids != nil)
        }
    }

    /// 자동 저장에 실패해 앱에만 있는 사진을 다시 저장한다. 권한이 있을 때만 하고, 하나가 실패해도 나머지는 이어서 한다
    func saveLeft(done: @escaping () -> Void) {
        let left = shots.filter { !$0.saved && !saving.contains($0.id) }
        guard gallery.ready, !left.isEmpty else { return }
        saving.formUnion(left.map(\.id)) // 차례를 기다리는 사진도 겹쳐 저장하지 않는다
        func next(_ rest: ArraySlice<Shot>) {
            guard let shot = rest.first else { return done() }
            guard shots.contains(where: { $0.id == shot.id }) else {
                saving.remove(shot.id)
                return next(rest.dropFirst())
            }
            save([shot]) { _ in next(rest.dropFirst()) }
        }
        next(left[...])
    }

    // MARK: 갤러리와 함께 지우기

    enum Deleted: Equatable {
        case done(left: Int) // left: 갤러리에 남은 사진 수
        case cancelled, denied, failed
    }

    /// 갤러리에 있는 같은 사진을 먼저 지우고, 그것이 끝나야 앱의 사진을 지운다. 취소하거나 실패하면 아무것도 지우지 않는다
    func delete(_ list: [Shot], done: @escaping (Deleted) -> Void) {
        let ids = list.flatMap { links["\($0.id)"] ?? [] }, old = list.filter(unlinked).count
        let finish = { (left: Int) in
            list.forEach(self.remove)
            done(.done(left: left))
        }
        guard !ids.isEmpty else { return finish(old) }
        gallery.erase(ids) { answer in
            switch answer {
            case .done(let missing): finish(old + missing)
            case .cancelled: done(.cancelled)
            case .denied: done(.denied)
            case .failed: done(.failed)
            }
        }
    }

    func linked(_ shot: Shot) -> Bool { links["\(shot.id)"] != nil }
    /// 갤러리에 저장했지만 번호를 모르는 사진 (이 기능이 생기기 전에 저장한 것)
    func unlinked(_ shot: Shot) -> Bool { now(shot).saved && !linked(shot) }

    /// 앱의 사진 번호 -> 갤러리 번호들. 사진 파일 이름은 그대로 두려고 따로 적는다
    private var linkFile: URL { folder.appending(path: "links.json") }
    private var linksRead = false
    private func readLinks() {
        guard FileManager.default.fileExists(atPath: linkFile.path) else { return linksRead = true }
        guard let data = try? Data(contentsOf: linkFile) else { return } // 폰이 잠겨 못 읽었다. 쓰기 전에 다시 읽는다
        linksRead = true
        if let all = try? JSONDecoder().decode([String: [String]].self, from: data) { links.merge(all) { $1 + $0 } }
    }
    private func writeLinks() {
        if !linksRead { readLinks() }
        guard linksRead else { return } // 못 읽은 채로 쓰면 예전 번호가 모두 사라진다
        guard let data = try? JSONEncoder().encode(links) else { return }
        try? data.write(to: linkFile, options: [.atomic, .completeFileProtection])
    }

    private func markSaved(_ list: [Shot]) {
        for shot in list where !shot.saved {
            guard let i = shots.firstIndex(where: { $0.id == shot.id }) else { continue }
            var next = shots[i]
            next.saved = true
            if (try? FileManager.default.moveItem(at: file(shots[i]), to: folder.appending(path: next.name))) != nil { shots[i] = next }
        }
    }
}
