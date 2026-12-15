import SwiftUI
import Capacitor

/// Hosts the Capacitor bridge in the SwiftUI scene.
///
/// The app itself is a `CAPBridgeViewController` subclass so it can register the widget
/// plugin that lives in the app target instead of an npm package.
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        BridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
