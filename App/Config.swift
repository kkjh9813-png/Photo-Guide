import CoreGraphics
import Foundation

/// 자주 바꾸는 값 모음. 구도 판단에 쓰는 값은 brain/config.js에 있다
enum Config {
    static let zooms: [CGFloat] = [1, 2, 3]        // 바로 가는 줌 버튼 (초광각이 있으면 0.5가 앞에 붙는다)
    static let zoomLimit: CGFloat = 10             // 최대 배율
    static let loopSeconds: CFTimeInterval = 0.09  // 화면을 살펴보는 간격. 폰이 뜨거워지면 늘린다
    static let longPressSeconds: CFTimeInterval = 0.45 // 이만큼 누르고 있으면 초점과 밝기 고정
    static let burstDelay: CFTimeInterval = 0.35   // 촬영 버튼을 이만큼 누르고 있으면 연속 촬영
    static let burstGap: CFTimeInterval = 0.12     // 연속 촬영에서 사진 사이의 간격
    static let burstMost = 50                      // 한 번에 이어서 찍는 최대 장수
    static let brightnessRange: ClosedRange<Float> = -3...3
    static let cityPixels = 180 * 240              // 건물의 선을 읽을 때 줄이는 크기
    static let landPixels = 120 * 160              // 수평선을 읽을 때 줄이는 크기
    static let checkPixels = 640 * 480             // 찍은 사진의 흔들림을 볼 때 줄이는 크기
}
