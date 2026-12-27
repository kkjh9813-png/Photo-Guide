import XCTest

/// 가상 아이폰에서 아이폰의 삭제 확인 창을 실제로 눌러 본다. 앱 쪽 순서는 SelfCheck.deleting에 있다
final class DeleteTests: XCTestCase {
    func testDeleteTogether() {
        let app = XCUIApplication()
        app.launchArguments = ["-deletecheck"]
        app.launch()
        press(["허용 안 함", "Don’t Allow", "Don't Allow", "취소", "Cancel"], app)
        XCTAssertTrue(app.staticTexts["취소 뒤 cancelled 앱 1 갤러리 1"].waitForExistence(timeout: 30), "취소하면 양쪽에 남아야 한다: \(words(app))")
        press(["삭제", "Delete"], app)
        XCTAssertTrue(app.staticTexts["삭제 뒤 done(left: 0) 앱 0 갤러리 0"].waitForExistence(timeout: 30), "삭제하면 양쪽에서 사라져야 한다: \(words(app))")
    }

    /// 처음 설치해 사진이 하나도 없을 때도 '찍은 사진' 버튼이 보이고 눌리는지 본다. 이름 순서가 가장 앞이라 새로 설치한 앱에서 돈다
    func testCleanStart() {
        let app = XCUIApplication(), phone = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        app.launch()
        for name in ["허용", "Allow", "확인", "OK"] where phone.alerts.buttons[name].waitForExistence(timeout: 2) { phone.alerts.buttons[name].tap() }
        let button = app.buttons["찍은 사진 보기"]
        XCTAssertTrue(button.waitForExistence(timeout: 20) && button.isHittable, app.debugDescription)
        let drawn = icon(button)
        print("CHECK 사진이 없을 때 버튼의 밝은 점", drawn)
        show("clean")
        XCTAssertGreaterThan(drawn, 60, "아이콘이 그려져야 한다")
        button.tap()
        XCTAssertTrue(app.staticTexts["아직 찍은 사진이 없어요"].waitForExistence(timeout: 5), "\(words(app))")
        XCTAssertFalse(app.buttons["선택"].exists || app.buttons["모두 삭제"].exists || app.buttons["모두 저장"].exists)
        app.buttons["카메라로 돌아가기"].tap()
        XCTAssertTrue(button.waitForExistence(timeout: 5) && button.isHittable)
        XCTAssertGreaterThan(icon(button), 60)
    }

    /// 버튼 안쪽(테두리 제외)의 밝은 점 수. 빈 회색 칸이면 0이다
    private func icon(_ button: XCUIElement) -> Int {
        guard let image = button.screenshot().image.cgImage else { return 0 }
        let side = 48
        var dots = [UInt8](repeating: 0, count: side * side)
        guard let paper = CGContext(data: &dots, width: side, height: side, bitsPerComponent: 8, bytesPerRow: side, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0) else { return 0 }
        paper.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))
        return (0..<side * side).filter { (6..<42).contains($0 % side) && (6..<42).contains($0 / side) && dots[$0] > 150 }.count
    }

    /// 옆으로 밀어 여러 장을 고르고, 고른 것만 지우고, 구도 줄을 밀면 가운데 것이 선택되는지 본다
    func testDragSelect() {
        let app = XCUIApplication()
        app.launchArguments = ["-dragcheck"]
        app.launch()
        let choose = app.buttons["선택"]
        XCTAssertTrue(choose.waitForExistence(timeout: 20))
        let photo = { (i: Int) in app.collectionViews.images["사진 \(i)"].exists ? app.collectionViews.images["사진 \(i)"] : app.collectionViews.cells["사진 \(i)"] }
        XCTAssertTrue(photo(1).waitForExistence(timeout: 10), app.debugDescription)
        show("album")
        photo(2).tap() // 고르는 중이 아니면 톡 눌러 크게 연다
        XCTAssertTrue(app.buttons["구도 제안"].waitForExistence(timeout: 5), "톡 누르면 사진이 크게 열려야 한다: \(words(app))")
        app.buttons["사진 모음으로 돌아가기"].tap()
        XCTAssertTrue(choose.waitForExistence(timeout: 5))
        choose.tap()
        photo(1).press(forDuration: 0.05, thenDragTo: photo(3), withVelocity: .slow, thenHoldForDuration: 0.3)
        XCTAssertTrue(app.staticTexts["3장 선택"].waitForExistence(timeout: 5), "옆으로 밀면 세 장: \(words(app))")
        photo(5).tap()
        XCTAssertTrue(app.staticTexts["4장 선택"].waitForExistence(timeout: 5), "하나 더 누르면 네 장: \(words(app))")
        show("grid")
        app.buttons["삭제"].tap()
        XCTAssertTrue(app.alerts.staticTexts["고른 사진 4장을 지울까요?"].waitForExistence(timeout: 5))
        app.alerts.buttons["삭제"].tap()
        XCTAssertTrue(choose.waitForExistence(timeout: 5))
        choose.tap()
        app.buttons["모두 선택"].tap()
        XCTAssertTrue(app.staticTexts["5장 선택"].waitForExistence(timeout: 5), "고른 네 장만 지워져야 한다: \(words(app))")
        app.buttons["취소"].tap()
        app.buttons["카메라로 돌아가기"].tap()

        let first = app.buttons["자동"], second = app.buttons["삼분할"], middle = app.windows.firstMatch.frame.midX
        XCTAssertTrue(second.waitForExistence(timeout: 5))
        XCTAssertEqual(first.frame.midX, middle, accuracy: 2)
        second.press(forDuration: 0.05, thenDragTo: first, withVelocity: .slow, thenHoldForDuration: 0.3) // 버튼 위에서 밀어도 된다
        XCTAssertTrue(app.staticTexts["고름 삼분할"].waitForExistence(timeout: 5), "가운데에 놓은 구도가 선택돼야 한다: \(words(app))")
        Thread.sleep(forTimeInterval: 1)
        XCTAssertEqual(second.frame.midX, middle, accuracy: 2)
        app.buttons["전신"].tap()
        XCTAssertTrue(app.staticTexts["고름 전신"].waitForExistence(timeout: 5))
        Thread.sleep(forTimeInterval: 1)
        XCTAssertEqual(app.buttons["전신"].frame.midX, middle, accuracy: 2)
    }

    /// 화면 그림을 빌드 기록에 남긴다
    private func show(_ name: String) {
        let picture = XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.4)?.base64EncodedString() ?? ""
        stride(from: 0, to: picture.count, by: 4000).forEach { print("PIC-\(name):" + picture.dropFirst($0).prefix(4000)) }
    }

    /// 확인 창은 앱이 아니라 아이폰이 띄우므로 양쪽에서 찾는다
    private func press(_ names: [String], _ app: XCUIApplication) {
        let phone = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for _ in 0..<40 {
            for place in [phone, app] {
                // 처음 한 번 뜨는 카메라와 사진 권한 창
                for name in ["전체 접근 허용", "Allow Full Access", "허용", "Allow", "확인", "OK"] where place.alerts.buttons[name].exists {
                    print("CHECK 권한 창에서 누름:", name)
                    place.alerts.buttons[name].tap()
                    Thread.sleep(forTimeInterval: 2)
                }
                // 권한 창에도 '허용 안 함'이 있다. 삭제 버튼이 있는 창에서만 누른다
                guard ["삭제", "Delete"].contains(where: { place.alerts.buttons[$0].exists }) else { continue }
                for name in names {
                    let button = place.alerts.buttons[name]
                    if button.exists {
                        // 창이 나타나는 도중에는 눌러도 먹지 않는다. 자리 잡기를 기다렸다가 누르고, 닫혔는지 본다
                        for _ in 0..<4 {
                            Thread.sleep(forTimeInterval: 1.5)
                            guard button.exists else { return }
                            print("CHECK 확인 창에서 누름:", name)
                            button.tap()
                            if button.waitForNonExistence(timeout: 3) { return }
                        }
                        return XCTFail("눌러도 닫히지 않음: \(place.alerts.debugDescription)")
                    }
                }
            }
            Thread.sleep(forTimeInterval: 1)
        }
        XCTFail("확인 창을 찾지 못함 \(names): \(phone.alerts.debugDescription) \(app.alerts.debugDescription)")
    }
    private func words(_ app: XCUIApplication) -> [String] { app.staticTexts.allElementsBoundByIndex.map(\.label) }
}
