import UIKit
import Capacitor

/// Only used if Main.storyboard ever becomes the root again. The live root is AppBridgeViewController (SceneDelegate.swift),
/// which registers the same plugins.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ReviewPlugin())
        bridge?.registerPluginInstance(WatchBridgePlugin())
    }
}
