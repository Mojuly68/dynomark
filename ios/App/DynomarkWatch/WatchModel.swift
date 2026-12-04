import Foundation
import SwiftUI
import WatchConnectivity
import WatchKit

let boulderGrades = ["V0", "V1", "V2", "V3", "V4", "V5", "V6", "V7", "V8", "V9", "V10", "V11", "V12+"]
let routeGrades = [
    "5.5", "5.6", "5.7", "5.8", "5.9",
    "5.10a", "5.10b", "5.10c", "5.10d",
    "5.11a", "5.11b", "5.11c", "5.11d",
    "5.12a", "5.12b", "5.12c", "5.12d",
    "5.13a", "5.13b", "5.13c", "5.13d",
    "5.14a", "5.14b", "5.14c", "5.14d",
    "5.15a+",
]

enum ClimbKind: String { case boulder, route }

struct OutcomeChoice: Hashable {
    let key: String
    let label: String
    let hint: String
    let askTries: Bool
    let isSend: Bool
}

func outcomes(for kind: ClimbKind) -> [OutcomeChoice] {
    switch kind {
    case .boulder:
        return [
            OutcomeChoice(key: "flash", label: "Flash", hint: "First try", askTries: false, isSend: true),
            OutcomeChoice(key: "sent", label: "Sent", hint: "After tries", askTries: true, isSend: true),
            OutcomeChoice(key: "project", label: "Project", hint: "Not yet", askTries: true, isSend: false),
            OutcomeChoice(key: "repeat", label: "Repeat", hint: "Sent before", askTries: false, isSend: true),
        ]
    case .route:
        return [
            OutcomeChoice(key: "flash", label: "Flash", hint: "With beta", askTries: false, isSend: true),
            OutcomeChoice(key: "redpoint", label: "Redpoint", hint: "After tries", askTries: true, isSend: true),
            OutcomeChoice(key: "project", label: "Project", hint: "Not yet", askTries: true, isSend: false),
            OutcomeChoice(key: "onsight", label: "On-sight", hint: "No beta", askTries: false, isSend: true),
        ]
    }
}

/// What the iPhone tells the watch (JSON from the web app, see src/lib/watch.ts).
struct PhoneContext: Codable {
    var gym: String?
    /// The gym is an outdoor crag or area the climber added (1.6.2).
    var outdoor: Bool?
    var hasGym: Bool
    var units: String
    var bodyWeight: Double?
    var boulderIdx: Int?
    var routeIdx: Int?
    /// Active session on the phone (ms since 1970), nil if none.
    var sessionStart: Double?
    var sends: Int
    var climbs: Int
    var top: String?
    /// Watch climb ids the phone has already saved.
    var watchIds: [String]
    /// How to show boulderGrades / routeGrades when the climber uses another grade system (same order and length).
    var boulderLabels: [String]?
    var routeLabels: [String]?
}

struct WatchClimb: Identifiable, Codable {
    let id: String
    let kind: String
    let grade: String
    let outcome: String
    let label: String
    let attempts: Int
    let isSend: Bool
    let at: Date
}

enum Route: Hashable {
    case grade, outcome, tries(OutcomeChoice), logged
}

@MainActor
final class WatchModel: NSObject, ObservableObject, WCSessionDelegate {
    @Published var context: PhoneContext?
    @Published var kind: ClimbKind = .boulder
    @Published var boulderIdx: Double = 4
    @Published var routeIdx: Double = 9
    @Published var tries: Double = 2
    @Published var path: [Route] = []
    @Published var last: WatchClimb?
    /// Climbs logged on this watch that the phone hasn't confirmed yet.
    @Published var unsynced: [WatchClimb] = []
    @Published var localStart: Date?

    private var pickedGradeOnce = false
    private let defaults = UserDefaults.standard
    /// Items not handed to WatchConnectivity yet (the session wasn't active). Sent on activation.
    private var outbox: [[String: String]] = []

    override init() {
        super.init()
        if let data = defaults.data(forKey: "unsynced"), let list = try? JSONDecoder().decode([WatchClimb].self, from: data) { unsynced = list }
        if let t = defaults.object(forKey: "localStart") as? Date, Date().timeIntervalSince(t) < 12 * 3600 { localStart = t }
        if let o = defaults.array(forKey: "outbox") as? [[String: String]] { outbox = o }
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
    }

    // MARK: derived

    var grades: [String] { kind == .boulder ? boulderGrades : routeGrades }
    /// The grades as shown: the climber's grade system from the phone, or V and YDS.
    var labels: [String] { kind == .boulder ? boulderLabels : routeLabels }
    private var boulderLabels: [String] {
        guard let l = context?.boulderLabels, l.count == boulderGrades.count else { return boulderGrades }
        return l
    }
    private var routeLabels: [String] {
        guard let l = context?.routeLabels, l.count == routeGrades.count else { return routeGrades }
        return l
    }
    /// A logged grade (always V or YDS) in the climber's grade system.
    func shown(_ grade: String, boulder: Bool) -> String {
        if boulder { return boulderGrades.firstIndex(of: grade).map { boulderLabels[$0] } ?? grade }
        return routeGrades.firstIndex(of: grade).map { routeLabels[$0] } ?? grade
    }
    var gradeIndex: Int {
        let v = kind == .boulder ? boulderIdx : routeIdx
        return max(0, min(grades.count - 1, Int(v.rounded())))
    }
    var grade: String { grades[gradeIndex] }
    var gradeShown: String { labels[gradeIndex] }
    var accent: Color { kind == .boulder ? Theme.boulder : Theme.route }

    var sessionStart: Date? {
        if let ms = context?.sessionStart { return Date(timeIntervalSince1970: ms / 1000) }
        return localStart
    }
    var sends: Int { (context?.sends ?? 0) + unsynced.filter { $0.isSend }.count }
    var climbs: Int { (context?.climbs ?? 0) + unsynced.count }
    var top: String? {
        var best = context?.top
        for c in unsynced where c.isSend && c.kind == "boulder" {
            let a = boulderGrades.firstIndex(of: c.grade) ?? -1
            let b = best.flatMap { boulderGrades.firstIndex(of: $0) } ?? -1
            if a > b { best = c.grade }
        }
        return best.map { shown($0, boulder: true) }
    }
    var canLog: Bool { context?.hasGym ?? true }
    var gymName: String? { context?.gym }
    var outdoor: Bool { context?.outdoor ?? false }

    // MARK: actions

    func startLog() {
        if !pickedGradeOnce, let ctx = context {
            if let b = ctx.boulderIdx { boulderIdx = Double(b) }
            if let r = ctx.routeIdx { routeIdx = Double(r) }
        }
        path = [.grade]
    }

    /// Move the grade one step (tap on the grade above or below).
    func step(_ d: Int) {
        let n = Double(max(0, min(grades.count - 1, gradeIndex + d)))
        if kind == .boulder { boulderIdx = n } else { routeIdx = n }
        WKInterfaceDevice.current().play(.click)
    }

    func choose(_ o: OutcomeChoice) {
        pickedGradeOnce = true
        if o.askTries {
            tries = o.isSend ? 2 : 1
            path.append(.tries(o))
        } else {
            log(o, attempts: 1)
        }
    }

    func log(_ o: OutcomeChoice, attempts: Int) {
        let c = WatchClimb(id: "w-" + UUID().uuidString.lowercased(), kind: kind.rawValue, grade: grade, outcome: o.key,
                           label: o.label, attempts: max(1, attempts), isSend: o.isSend, at: Date())
        unsynced.append(c)
        if sessionStart == nil { localStart = c.at; defaults.set(c.at, forKey: "localStart") }
        save()
        send(["kind": "climb", "id": c.id, "type": c.kind, "grade": c.grade, "outcome": c.outcome,
              "attempts": String(c.attempts), "at": ISO8601DateFormatter().string(from: c.at)])
        last = c
        WKInterfaceDevice.current().play(o.isSend ? .success : .click)
        path = [.logged]
    }

    func undo() {
        guard let c = last else { return }
        // If the climb is still waiting to be sent, cancel it; otherwise ask the phone to delete it.
        var cancelled = false
        if let i = outbox.firstIndex(where: { $0["id"] == c.id }) { outbox.remove(at: i); cancelled = true }
        if !cancelled, WCSession.isSupported() {
            for t in WCSession.default.outstandingUserInfoTransfers where (t.userInfo["id"] as? String) == c.id {
                t.cancel(); cancelled = true
            }
        }
        if !cancelled { send(["kind": "undo", "id": "u-" + c.id, "target": c.id]) }
        unsynced.removeAll { $0.id == c.id }
        save()
        last = nil
        WKInterfaceDevice.current().play(.click)
        path = []
    }

    func endSession() {
        send(["kind": "end", "id": "e-" + UUID().uuidString.lowercased(), "at": ISO8601DateFormatter().string(from: Date())])
        localStart = nil
        defaults.removeObject(forKey: "localStart")
        WKInterfaceDevice.current().play(.stop)
    }

    /// Queue an item for the iPhone. transferUserInfo is reliable (it survives either app being closed),
    /// but only once the session is active, so anything earlier waits in the outbox.
    private func send(_ item: [String: String]) {
        outbox.append(item)
        flush()
    }

    /// Climbs the phone hasn't confirmed and that aren't on their way: queue them again (the phone ignores duplicates).
    private func requeueUnsynced() {
        guard WCSession.isSupported() else { return }
        let inFlight = Set(WCSession.default.outstandingUserInfoTransfers.compactMap { $0.userInfo["id"] as? String })
        let queued = Set(outbox.compactMap { $0["id"] })
        let f = ISO8601DateFormatter()
        for c in unsynced where !inFlight.contains(c.id) && !queued.contains(c.id) {
            outbox.append(["kind": "climb", "id": c.id, "type": c.kind, "grade": c.grade, "outcome": c.outcome,
                           "attempts": String(c.attempts), "at": f.string(from: c.at)])
        }
    }

    private func flush() {
        guard WCSession.isSupported(), WCSession.default.activationState == .activated, !outbox.isEmpty else { save(); return }
        for item in outbox { WCSession.default.transferUserInfo(item) }
        outbox.removeAll()
        save()
    }

    private func save() {
        if let data = try? JSONEncoder().encode(unsynced) { defaults.set(data, forKey: "unsynced") }
        defaults.set(outbox, forKey: "outbox")
    }

    private func apply(_ ctx: PhoneContext) {
        context = ctx
        let done = Set(ctx.watchIds)
        unsynced.removeAll { done.contains($0.id) }
        if ctx.sessionStart != nil { localStart = nil; defaults.removeObject(forKey: "localStart") }
        save()
    }

    // MARK: WCSessionDelegate

    nonisolated func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        let json = session.receivedApplicationContext["json"] as? String
        Task { @MainActor in
            self.receive(json)
            self.requeueUnsynced()
            self.flush()
        }
    }

    nonisolated func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        let json = applicationContext["json"] as? String
        Task { @MainActor in self.receive(json) }
    }

    private func receive(_ json: String?) {
        guard let json, let data = json.data(using: .utf8), let ctx = try? JSONDecoder().decode(PhoneContext.self, from: data) else { return }
        apply(ctx)
    }
}

enum Theme {
    static let route = Color(red: 198 / 255, green: 244 / 255, blue: 50 / 255)
    static let boulder = Color(red: 1, green: 138 / 255, blue: 61 / 255)
    static let ink = Color(red: 242 / 255, green: 241 / 255, blue: 236 / 255)
    static let muted = Color(red: 154 / 255, green: 156 / 255, blue: 163 / 255)
    static let tile = Color(red: 30 / 255, green: 31 / 255, blue: 35 / 255)
    static let ink2 = Color(red: 17 / 255, green: 18 / 255, blue: 20 / 255)
}
