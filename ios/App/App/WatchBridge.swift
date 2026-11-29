import Foundation
import Capacitor
import WatchConnectivity

/// The iPhone end of the Apple Watch link.
/// Climbs logged on the watch arrive here (even when the web app isn't running) and wait in an inbox
/// until the web app has saved them and acknowledged them. The web app sends a small context back
/// (current gym, working grades, today's session) so the watch can show it.
final class WatchLink: NSObject, WCSessionDelegate {
    static let shared = WatchLink()

    private let inboxKey = "dynomark.watch.inbox"
    private let lock = NSLock()
    var onInbox: (() -> Void)?
    /// Last context from the web app; sent again once the session is active or the watch app appears.
    private var lastJSON: String?
    private var lastError: String?

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    private func readInbox() -> [[String: Any]] {
        (UserDefaults.standard.array(forKey: inboxKey) as? [[String: Any]]) ?? []
    }

    /// Items from the watch the web app hasn't acknowledged yet, oldest first.
    func pending() -> [[String: Any]] {
        lock.lock(); defer { lock.unlock() }
        return readInbox()
    }

    func ack(_ ids: [String]) {
        lock.lock()
        let left = readInbox().filter { !ids.contains(($0["id"] as? String) ?? "") }
        UserDefaults.standard.set(left, forKey: inboxKey)
        lock.unlock()
    }

    private func add(_ item: [String: Any]) {
        guard let id = item["id"] as? String else { return }
        lock.lock()
        var all = readInbox()
        if !all.contains(where: { ($0["id"] as? String) == id }) {
            // Keep only plist-safe values.
            var clean: [String: Any] = [:]
            for (k, v) in item where v is String || v is NSNumber { clean[k] = v }
            all.append(clean)
            UserDefaults.standard.set(all, forKey: inboxKey)
        }
        lock.unlock()
        DispatchQueue.main.async { self.onInbox?() }
    }

    /// Context for the watch, as a JSON string (the watch decodes it).
    func send(json: String) {
        lastJSON = json
        push()
    }

    private func push() {
        guard WCSession.isSupported(), let json = lastJSON else { return }
        let s = WCSession.default
        guard s.activationState == .activated else { return }
        do {
            try s.updateApplicationContext(["json": json])
            lastError = nil
        } catch {
            lastError = error.localizedDescription
        }
    }

    var watchStatus: [String: Any] {
        guard WCSession.isSupported() else { return ["supported": false] }
        let s = WCSession.default
        var out: [String: Any] = [
            "supported": true,
            "activated": s.activationState == .activated,
            "paired": s.isPaired,
            "installed": s.isWatchAppInstalled,
            "reachable": s.isReachable,
            "waiting": pending().count,
        ]
        if let e = lastError { out["error"] = e }
        return out
    }

    // MARK: WCSessionDelegate

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        if let error { lastError = error.localizedDescription }
        DispatchQueue.main.async { self.push(); self.onInbox?() }
    }
    func sessionWatchStateDidChange(_ session: WCSession) { DispatchQueue.main.async { self.push() } }
    func sessionReachabilityDidChange(_ session: WCSession) { DispatchQueue.main.async { self.push() } }
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) { session.activate() }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) { add(userInfo) }
    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { add(message) }
    func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
        add(message)
        replyHandler(["ok": true])
    }
}

/// Capacitor plugin "WatchBridge": the web app reads the inbox, acknowledges what it saved and sends context.
@objc(WatchBridgePlugin)
public class WatchBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WatchBridgePlugin"
    public let jsName = "WatchBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pending", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ack", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sendContext", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
    ]

    override public func load() {
        WatchLink.shared.onInbox = { [weak self] in
            self?.notifyListeners("inbox", data: [:])
        }
    }

    @objc func pending(_ call: CAPPluginCall) {
        call.resolve(["items": WatchLink.shared.pending()])
    }

    @objc func ack(_ call: CAPPluginCall) {
        let ids = (call.getArray("ids") ?? []).compactMap { $0 as? String }
        WatchLink.shared.ack(ids)
        call.resolve()
    }

    @objc func sendContext(_ call: CAPPluginCall) {
        if let json = call.getString("json") { WatchLink.shared.send(json: json) }
        call.resolve()
    }

    @objc func status(_ call: CAPPluginCall) {
        call.resolve(WatchLink.shared.watchStatus)
    }
}
