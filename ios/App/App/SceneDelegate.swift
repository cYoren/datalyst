import UIKit
import Capacitor

// Capacitor 9 boots from the SwiftUI `App` struct in App.swift, which owns the window and
// routes URL and universal-link callbacks through SceneDelegateProxy. UIKit still needs a
// concrete scene delegate class for AppDelegate's `configurationForConnecting`, so this
// class stays, empty.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
}
