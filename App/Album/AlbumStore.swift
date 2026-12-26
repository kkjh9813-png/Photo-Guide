import ImageIO
import Photos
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

    init() {
        var place = URL.applicationSupportDirectory.appending(path: "shots", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: place, withIntermediateDirectories: true,
                                                 attributes: [.protectionKey: FileProtectionType.complete])
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? place.setResourceValues(values)
        folder = place
        let names = (try? FileManager.default.contentsOfDirectory(atPath: place.path)) ?? []
        shots = names.compactMap(Shot.init(name:)).sorted { $0.id > $1.id }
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

    func remove(_ shot: Shot) {
        try? FileManager.default.removeItem(at: file(shot))
        shots.removeAll { $0.id == shot.id }
    }
    func removeAll() { shots.forEach(remove) }

    /// 필요한 크기로만 읽어 메모리를 아낀다
    func picture(_ shot: Shot, side: Int) -> UIImage? {
        guard let source = CGImageSourceCreateWithURL(file(shot) as CFURL, nil) else { return nil }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: side,
        ]
        return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary).map { UIImage(cgImage: $0) }
    }

    /// 사진 앱에 저장한다. 사진 앱을 읽는 권한은 요청하지 않는다
    func save(_ list: [Shot], done: @escaping (Bool) -> Void) {
        let files = list.map { file($0) }
        saving.formUnion(list.map(\.id))
        let finish = { (ok: Bool) in
            if ok { self.markSaved(list) }
            self.saving.subtract(list.map(\.id))
            done(ok)
        }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                DispatchQueue.main.async { finish(false) }
                return
            }
            PHPhotoLibrary.shared().performChanges({
                for file in files {
                    PHAssetCreationRequest.forAsset().addResource(with: .photo, fileURL: file, options: nil)
                }
            }, completionHandler: { ok, _ in
                DispatchQueue.main.async { finish(ok) }
            })
        }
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
