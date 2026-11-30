import Foundation
import Capacitor
import CoreLocation

/// `GymLocation.current()` from JS (src/lib/location.ts): one rough position, asked for only when the climber taps
/// Nearby. Nothing is stored or sent; the app sorts its own gym list by distance.
@objc(GymLocationPlugin)
public class GymLocationPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "GymLocationPlugin"
    public let jsName = "GymLocation"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "current", returnType: CAPPluginReturnPromise)
    ]

    private var manager: CLLocationManager?
    private var waiting: [CAPPluginCall] = []

    @objc func current(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.waiting.append(call)
            if self.manager == nil {
                let m = CLLocationManager()
                m.desiredAccuracy = kCLLocationAccuracyHundredMeters
                m.delegate = self
                self.manager = m
            }
            self.proceed()
        }
    }

    private func proceed() {
        guard let m = manager, !waiting.isEmpty else { return }
        switch m.authorizationStatus {
        case .notDetermined: m.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways: m.requestLocation()
        default: fail("denied")
        }
    }

    private func fail(_ code: String) {
        let calls = waiting
        waiting = []
        calls.forEach { $0.reject(code, code) }
    }

    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus != .notDetermined { proceed() }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let c = locations.last?.coordinate else { return }
        let calls = waiting
        waiting = []
        calls.forEach { $0.resolve(["lat": c.latitude, "lng": c.longitude]) }
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        fail((error as? CLError)?.code == .denied ? "denied" : "unavailable")
    }
}
