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
