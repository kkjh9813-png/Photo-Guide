import Photos

/// 아이폰의 사진 앱(갤러리)과 만나는 곳. 이 앱이 저장한 사진만 번호로 찾고, 다른 사진은 훑어보지 않는다
class Gallery {
    enum Answer: Equatable {
        case done(missing: Int) // missing: 일부 사진만 허용한 상태라 찾지 못한 수
        case cancelled // 아이폰의 확인 창에서 취소
        case denied // 권한 없음
        case failed
    }

    /// 저장하고 사진마다 갤러리 번호를 돌려준다. 실패하면 nil
    func save(_ files: [URL], done: @escaping ([String]?) -> Void) {
        // 함께 지우려면 읽기 권한이 필요하다. 거절하면 예전처럼 추가만 한다
        PHPhotoLibrary.requestAuthorization(for: .readWrite) { status in
            Self.note("읽기 권한 \(status.rawValue)")
            if Self.open(status) { return self.write(files, done) }
            PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
                if Self.open(status) { self.write(files, done) } else { DispatchQueue.main.async { done(nil) } }
            }
        }
    }

    private func write(_ files: [URL], _ done: @escaping ([String]?) -> Void) {
        var ids: [String] = []
        PHPhotoLibrary.shared().performChanges({
            for file in files {
                let request = PHAssetCreationRequest.forAsset()
                request.addResource(with: .photo, fileURL: file, options: nil)
                ids.append(request.placeholderForCreatedAsset?.localIdentifier ?? "")
            }
        }, completionHandler: { ok, error in
            Self.note("저장 \(ok) \(error.map { "\($0)" } ?? "")")
            DispatchQueue.main.async { done(ok ? ids : nil) }
        })
    }

    /// 묻지 않고도 저장할 수 있는지
    var ready: Bool { Self.open(PHPhotoLibrary.authorizationStatus(for: .readWrite)) || Self.open(PHPhotoLibrary.authorizationStatus(for: .addOnly)) }

    /// 번호에 맞는 사진만 지운다. 아이폰이 사용자에게 한 번 더 묻는다
    func erase(_ ids: [String], done: @escaping (Answer) -> Void) {
        PHPhotoLibrary.requestAuthorization(for: .readWrite) { status in
            let answer = { (answer: Answer) in DispatchQueue.main.async { done(answer) } }
            guard Self.open(status) else { return answer(.denied) }
            let found = Self.find(ids)
            let missing = status == .limited ? ids.count - found.count : 0 // 모두 허용했는데 없으면 이미 지운 사진이다
            guard found.count > 0 else { return answer(.done(missing: missing)) }
            PHPhotoLibrary.shared().performChanges({
                PHAssetChangeRequest.deleteAssets(found)
            }, completionHandler: { ok, error in
                Self.note("삭제 \(ok) \(error.map { "\($0)" } ?? "")")
                if ok { return answer(.done(missing: missing)) }
                answer((error as? PHPhotosError)?.code == .userCancelled ? .cancelled : .failed)
            })
        }
    }

    static func find(_ ids: [String]) -> PHFetchResult<PHAsset> {
        let options = PHFetchOptions()
        options.includeHiddenAssets = true
        return PHAsset.fetchAssets(withLocalIdentifiers: ids, options: options)
    }
    /// 클라우드 점검 기록. 설치하는 앱에는 들어가지 않는다
    private static func note(_ text: @autoclosure () -> String) {
        #if DEBUG
        print("CHECK 갤러리", text())
        #endif
    }
    private static func open(_ status: PHAuthorizationStatus) -> Bool { status == .authorized || status == .limited }
}
