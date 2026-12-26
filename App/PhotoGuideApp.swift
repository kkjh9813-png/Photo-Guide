import SwiftUI

@main
struct PhotoGuideApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    var body: some Scene {
        WindowGroup {
            CameraScreen()
                .ignoresSafeArea()
                .preferredColorScheme(.dark)
        }
    }
}

/// 화면이 도는 것을 정한다. 카메라는 세로로 고정하고 앨범에서만 돈다
final class AppDelegate: NSObject, UIApplicationDelegate {
    static var upright = true
    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        Self.upright ? .portrait : .allButUpsideDown
    }
}

struct CameraScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CameraController { CameraController() }
    func updateUIViewController(_ controller: CameraController, context: Context) {}
}
