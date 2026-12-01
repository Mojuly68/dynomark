import Capacitor
import CoreBluetooth

/// Crew nearby (src/crew/radio.ts). Sends out one service id whose second half is a random code from the server,
/// and listens for others like it. Nothing connects, no name is sent, and it only runs while the app is open.
@objc(NearbyPlugin)
public class NearbyPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NearbyPlugin"
    public let jsName = "Nearby"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
    ]
    private lazy var radio = NearbyRadio(
        seen: { [weak self] in self?.notifyListeners("seen", data: ["codes": $0]) },
        state: { [weak self] in self?.notifyListeners("state", data: ["state": $0]) })

    @objc func start(_ call: CAPPluginCall) {
        guard let code = call.getString("code"), NearbyRadio.uuid(code) != nil else { call.reject("bad code"); return }
        DispatchQueue.main.async {
            self.radio.start(code)
            call.resolve(["state": self.radio.state])
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.radio.stop()
            call.resolve()
        }
    }
}

/// Everything here runs on the main queue. The managers are made on first use, because making one asks for Bluetooth.
final class NearbyRadio: NSObject, CBCentralManagerDelegate, CBPeripheralManagerDelegate {
    /// DYNOMARK's own (not CoodroIQ's). An Android version must use the same one.
    static let prefix = "D1A0C11B-7B3E-4D52-"
    private let seen: ([String]) -> Void
    private let report: (String) -> Void
    private var central: CBCentralManager?
    private var peripheral: CBPeripheralManager?
    private var code: String?
    private var heard: [String: Date] = [:]
    private var timer: Timer?

    init(seen: @escaping ([String]) -> Void, state: @escaping (String) -> Void) {
        self.seen = seen
        self.report = state
    }

    static func uuid(_ code: String) -> CBUUID? {
        guard code.count == 16, code.allSatisfy({ $0.isHexDigit && $0.isASCII }) else { return nil }
        let c = code.uppercased()
        let i = c.index(c.startIndex, offsetBy: 4)
        guard let u = UUID(uuidString: prefix + c[..<i] + "-" + c[i...]) else { return nil }
        return CBUUID(nsuuid: u)
    }

    static func code(_ id: CBUUID) -> String? {
        let s = id.uuidString.uppercased()
        guard s.count == 36, s.hasPrefix(prefix) else { return nil }
        return s.dropFirst(prefix.count).replacingOccurrences(of: "-", with: "").lowercased()
    }

    var state: String {
        switch CBManager.authorization {
        case .denied, .restricted: return "denied"
        default: break
        }
        switch central?.state {
        case .poweredOn: return "on"
        case .unsupported: return "unsupported"
        case .unauthorized: return "denied"
        case .poweredOff: return "off"
        // Still starting, or the question is on screen: the delegate reports what follows.
        default: return "on"
        }
    }

    func start(_ newCode: String) {
        code = newCode
        if central == nil { central = CBCentralManager(delegate: self, queue: .main, options: [CBCentralManagerOptionShowPowerAlertKey: false]) }
        if peripheral == nil { peripheral = CBPeripheralManager(delegate: self, queue: .main, options: [CBPeripheralManagerOptionShowPowerAlertKey: false]) }
        advertise()
        listen()
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 2.5, repeats: true) { [weak self] _ in self?.tell() }
    }

    func stop() {
        code = nil
        timer?.invalidate()
        timer = nil
        heard = [:]
        if central?.state == .poweredOn { central?.stopScan() }
        if peripheral?.state == .poweredOn { peripheral?.stopAdvertising() }
    }

    private func advertise() {
        guard let p = peripheral, p.state == .poweredOn, let c = code, let id = NearbyRadio.uuid(c) else { return }
        p.stopAdvertising()
        p.startAdvertising([CBAdvertisementDataServiceUUIDsKey: [id]])
    }

    private func listen() {
        guard let c = central, c.state == .poweredOn, code != nil, !c.isScanning else { return }
        // Every code is different, so there is no one service to ask for. Works while the app is open, which is the only time it runs.
        c.scanForPeripherals(withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: true])
    }

    /// Who was heard in the last 12 seconds.
    private func tell() {
        let now = Date()
        heard = heard.filter { now.timeIntervalSince($0.value) < 12 }
        seen(Array(heard.keys))
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        listen()
        if code != nil, central.state != .unknown, central.state != .resetting { report(state) }
    }

    func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager) { advertise() }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral, advertisementData: [String: Any], rssi RSSI: NSNumber) {
        guard let ids = advertisementData[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID] else { return }
        for id in ids {
            if let c = NearbyRadio.code(id), c != code { heard[c] = Date() }
        }
    }
}
