import SwiftUI

@main
struct PhotoGuideApp: App {
    var body: some Scene {
        WindowGroup {
            CameraScreen()
                .ignoresSafeArea()
                .preferredColorScheme(.dark)
        }
    }
}

struct CameraScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CameraController { CameraController() }
    func updateUIViewController(_ controller: CameraController, context: Context) {}
}
