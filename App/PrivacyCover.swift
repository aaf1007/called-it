import SwiftUI

// Cover the entire presenting window, including sheets, synchronously before
// the app switcher takes its snapshot. SwiftUI may update a frame later.
struct PrivacyCover: UIViewRepresentable {
    func makeUIView(context: Context) -> Anchor { Anchor() }
    func updateUIView(_ view: Anchor, context: Context) {}

    final class Anchor: UIView {
        override func didMoveToWindow() {
            super.didMoveToWindow()
            NotificationCenter.default.removeObserver(self)
            guard let scene = window?.windowScene else { return }
            NotificationCenter.default.addObserver(
                self, selector: #selector(cover), name: UIScene.willDeactivateNotification, object: scene)
            if scene.activationState != .foregroundActive { cover() }
        }

        @objc private func cover() {
            guard let window, let scene = window.windowScene,
                !window.subviews.contains(where: { $0 is Shield })
            else { return }
            let shield = Shield(frame: window.bounds)
            shield.backgroundColor = UIColor(Color.paper)
            shield.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            shield.accessibilityViewIsModal = true
            window.addSubview(shield)
            // A sheet can dismiss while inactive. The window keeps its
            // shield until the same scene is active again.
            NotificationCenter.default.addObserver(
                shield, selector: #selector(Shield.uncover), name: UIScene.didActivateNotification,
                object: scene)
        }
    }

    private final class Shield: UIView {
        @objc func uncover() { removeFromSuperview() }
    }
}
