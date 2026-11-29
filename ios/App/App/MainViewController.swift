import UIKit
import Capacitor

/// The app's web view controller. Registers the plugins that live in this app (not in npm packages).
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WatchBridgePlugin())
    }
}
