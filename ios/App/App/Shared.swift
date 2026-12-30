import ActivityKit
import AppIntents
import Foundation
import WidgetKit

// Compiled into the app and into the widget extension (DynomarkWidgets): what both need to know about the current
// session, plus the Lock Screen buttons. Siri, Shortcuts and the Action button live in LiveSessionPlugin.swift (app only).

/// The small store both share. The app's web side (src/lib/live.ts) writes it; quick logs wait here until the app has saved them.
enum SharedStore {
    static let group = "group.com.studiovektor.dynomark"
    private static let inboxKey = "quick.inbox"
    private static let snapKey = "widget.snapshot"
    private static let lock = NSLock()

    static var defaults: UserDefaults? { UserDefaults(suiteName: group) }

    static func pending() -> [[String: Any]] {
        (defaults?.array(forKey: inboxKey) as? [[String: Any]]) ?? []
    }

    static func add(_ item: [String: Any]) {
        lock.lock(); defer { lock.unlock() }
        var all = pending()
        all.append(item)
        defaults?.set(all, forKey: inboxKey)
        NotificationCenter.default.post(name: .dynomarkQuickLog, object: nil)
    }

    static func ack(_ ids: [String]) {
        lock.lock(); defer { lock.unlock() }
        defaults?.set(pending().filter { !ids.contains(($0["id"] as? String) ?? "") }, forKey: inboxKey)
    }

    static func saveSnapshot(_ data: Data) { defaults?.set(data, forKey: snapKey) }
    static func snapshot() -> Snapshot? {
        guard let d = defaults?.data(forKey: snapKey) else { return nil }
        return try? JSONDecoder().decode(Snapshot.self, from: d)
    }

    static func log(type: String, grade: String, outcome: String, attempts: Int) {
        add([
            "id": "q-" + UUID().uuidString,
            "kind": "climb",
            "type": type,
            "grade": grade,
            "outcome": outcome,
            "attempts": attempts,
            "at": ISO8601DateFormatter().string(from: Date()),
        ])
        countOnWidget()
    }

    /// The widget counts the climb straight away; the app writes exact numbers when it next runs.
    private static func countOnWidget() {
        guard var s = snapshot() else { return }
        let now = Date()
        if !s.isThisWeek(now) {
            guard let monday = Calendar(identifier: .iso8601).dateInterval(of: .weekOfYear, for: now)?.start else { return }
            s.weekStart = monday.timeIntervalSince1970 * 1000
            s.weekClimbs = 0
            s.weekSessions = 0
        }
        s.weekClimbs += 1
        s.weekSessions = max(s.weekSessions, 1)
        if let data = try? JSONEncoder().encode(s) { saveSnapshot(data) }
        WidgetCenter.shared.reloadAllTimelines()
    }
}

extension Notification.Name {
    static let dynomarkQuickLog = Notification.Name("dynomark.quicklog")
}

struct LastClimb: Codable, Hashable {
    var type: String
    /// V or YDS, as stored.
    var grade: String
    var outcome: String
    var attempts: Int
    /// "V5 Flash", in the climber's grade system.
    var label: String
}

/// What the Home Screen widget shows.
struct Snapshot: Codable {
    var weekStart: Double
    var weekClimbs: Int
    var weekSessions: Int
    var streak: Int
    var topBoulder: String
    var topRoute: String
    /// When "this month" stops being true for the two top grades.
    var monthEnd: Double
    var hasGym: Bool
    /// Grades as the climber sees them, easiest first, next to the stored V and YDS grades.
    var boulderLabels: [String]
    var routeLabels: [String]
    var boulderGrades: [String]
    var routeGrades: [String]

    /// The numbers are for one week; a later week starts at zero.
    func isThisWeek(_ now: Date) -> Bool {
        now < weekAfter(1)
    }

    func weekAfter(_ n: Int) -> Date {
        Date(timeIntervalSince1970: weekStart / 1000).addingTimeInterval(Double(n) * 7 * 86400)
    }
}

@available(iOS 16.2, *)
struct SessionAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var climbs: Int
        var sends: Int
        var top: String
        var last: LastClimb?
        var restUntil: Date?
    }
    var sessionId: String
    var gym: String
    var startedAt: Date
}

// MARK: Lock Screen buttons

@available(iOS 17.0, *)
struct StartRestIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Start a rest"
    static let isDiscoverable: Bool = false

    @Parameter(title: "Minutes", default: 3)
    var minutes: Int

    init() {}
    init(minutes: Int) { self.minutes = minutes }

    func perform() async throws -> some IntentResult {
        await LiveSession.rest(until: minutes > 0 ? Date().addingTimeInterval(Double(minutes) * 60) : nil)
        return .result()
    }
}

@available(iOS 17.0, *)
struct RepeatLastIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Log the last climb again"
    static let isDiscoverable: Bool = false

    init() {}

    func perform() async throws -> some IntentResult {
        await LiveSession.repeatLast()
        return .result()
    }
}

/// Changes to the running Lock Screen session that don't need the web side.
@available(iOS 16.2, *)
enum LiveSession {
    private static func change(_ f: (inout SessionAttributes.ContentState) -> Void) async {
        for a in Activity<SessionAttributes>.activities {
            var s = a.content.state
            f(&s)
            await a.update(ActivityContent(state: s, staleDate: a.content.staleDate))
        }
    }

    static func rest(until: Date?) async { await change { $0.restUntil = until } }

    static func bump(_ c: LastClimb, sent: Bool) async {
        await change { s in
            s.climbs += 1
            if sent { s.sends += 1 }
            s.last = c
        }
    }

    static func repeatLast() async {
        guard let a = Activity<SessionAttributes>.activities.first, let c = a.content.state.last else { return }
        SharedStore.log(type: c.type, grade: c.grade, outcome: c.outcome, attempts: c.attempts)
        await bump(c, sent: c.outcome != "project")
    }
}
