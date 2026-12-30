import ActivityKit
import AppIntents
import Capacitor
import Foundation
import UIKit
import WidgetKit

/// Capacitor plugin "LiveSession" (src/lib/live.ts): keeps the Lock Screen session and the widget current, and hands over
/// climbs logged from Siri, Shortcuts, the Action button or the Lock Screen. The Lock Screen session needs iOS 17 (the
/// widget extension that draws it does).
@objc(LiveSessionPlugin)
public class LiveSessionPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiveSessionPlugin"
    public let jsName = "LiveSession"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "widget", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "rest", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pending", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ack", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
    ]

    private struct Active: Decodable {
        var id: String
        var gym: String
        var startedAt: Double
        var climbs: Int
        var sends: Int
        var top: String
        var last: LastClimb?
    }

    override public func load() {
        NotificationCenter.default.addObserver(forName: .dynomarkQuickLog, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("inbox", data: [:])
        }
    }

    /// `json`: the running session, or absent when there is none.
    @objc func update(_ call: CAPPluginCall) {
        guard #available(iOS 17.0, *) else { call.resolve(); return }
        let active = call.getString("json").flatMap { try? JSONDecoder().decode(Active.self, from: Data($0.utf8)) }
        Task { @MainActor in
            await Self.apply(active)
            call.resolve()
        }
    }

    @available(iOS 17.0, *)
    @MainActor
    private static func apply(_ a: Active?) async {
        for old in Activity<SessionAttributes>.activities where old.attributes.sessionId != a?.id {
            await old.end(nil, dismissalPolicy: .immediate)
        }
        guard let a else { return }
        let stale = Date(timeIntervalSince1970: a.startedAt / 1000).addingTimeInterval(8 * 3600)
        // Read again: ending the old ones takes a moment, and another call may have started this one meanwhile.
        let current = Activity<SessionAttributes>.activities.first { $0.attributes.sessionId == a.id }
        let state = SessionAttributes.ContentState(climbs: a.climbs, sends: a.sends, top: a.top, last: a.last, restUntil: current?.content.state.restUntil)
        if let current {
            // A quick log that the web side hasn't saved yet must not be taken off the count again.
            if SharedStore.pending().isEmpty { await current.update(ActivityContent(state: state, staleDate: stale)) }
            return
        }
        guard ActivityAuthorizationInfo().areActivitiesEnabled, UIApplication.shared.applicationState == .active, stale > Date() else { return }
        let attributes = SessionAttributes(sessionId: a.id, gym: a.gym, startedAt: Date(timeIntervalSince1970: a.startedAt / 1000))
        _ = try? Activity.request(attributes: attributes, content: ActivityContent(state: state, staleDate: stale), pushType: nil)
    }

    @objc func widget(_ call: CAPPluginCall) {
        if let json = call.getString("json"), (try? JSONDecoder().decode(Snapshot.self, from: Data(json.utf8))) != nil {
            SharedStore.saveSnapshot(Data(json.utf8))
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve()
    }

    /// The rest countdown from Train, shown on the Lock Screen too. 0 = stopped.
    @objc func rest(_ call: CAPPluginCall) {
        guard #available(iOS 17.0, *) else { call.resolve(); return }
        let seconds = call.getDouble("seconds") ?? 0
        Task {
            await LiveSession.rest(until: seconds > 0 ? Date().addingTimeInterval(seconds) : nil)
            call.resolve()
        }
    }

    @objc func pending(_ call: CAPPluginCall) { call.resolve(["items": SharedStore.pending()]) }

    @objc func ack(_ call: CAPPluginCall) {
        SharedStore.ack((call.getArray("ids") ?? []).compactMap { $0 as? String })
        call.resolve()
    }

    @objc func status(_ call: CAPPluginCall) {
        if #available(iOS 17.0, *) {
            call.resolve(["supported": true, "enabled": ActivityAuthorizationInfo().areActivitiesEnabled])
        } else {
            call.resolve(["supported": false, "enabled": false])
        }
    }
}

// MARK: Siri, Shortcuts and the Action button. App target only, so they always run inside the app.

@available(iOS 16.0, *)
enum ClimbResult: String, AppEnum {
    case flash, sent, notSent
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Result"
    static let caseDisplayRepresentations: [ClimbResult: DisplayRepresentation] = [.flash: "Flash", .sent: "Sent", .notSent: "Not sent yet"]
}

/// The grades the climber sees, from the widget snapshot (V0 to V11 before the app has written one).
@available(iOS 16.0, *)
struct GradeOptions: DynamicOptionsProvider {
    struct Choice { let label: String; let type: String; let grade: String }

    static func all() -> [Choice] {
        let s = SharedStore.snapshot()
        let boulders = s?.boulderGrades ?? (0...11).map { "V\($0)" }
        let routes = s?.routeGrades ?? []
        let bl = s?.boulderLabels ?? boulders, rl = s?.routeLabels ?? routes
        let both = Set(bl).intersection(rl)
        var out: [Choice] = []
        var seen = Set<String>()
        func add(_ labels: [String], _ grades: [String], _ type: String) {
            for (l, g) in zip(labels, grades) {
                let name = both.contains(l) ? l + " " + type : l
                if seen.insert(name).inserted { out.append(Choice(label: name, type: type, grade: g)) }
            }
        }
        add(bl, boulders, "boulder")
        add(rl, routes, "route")
        return out
    }

    func results() async throws -> [String] { GradeOptions.all().map { $0.label } }
}

/// "Log a climb". Saved to the log when DYNOMARK next runs, with the time it was said.
@available(iOS 16.0, *)
struct LogClimbIntent: AppIntent {
    static let title: LocalizedStringResource = "Log a climb"
    static let description: IntentDescription? = IntentDescription("Adds a climb to your DYNOMARK log at your current gym.")

    @Parameter(title: "Grade", optionsProvider: GradeOptions())
    var grade: String

    @Parameter(title: "Result", default: .flash)
    var result: ClimbResult

    static var parameterSummary: some ParameterSummary {
        Summary("Log \(\.$grade) \(\.$result)")
    }

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let want = grade.trimmingCharacters(in: .whitespaces)
        let all = GradeOptions.all()
        guard let c = all.first(where: { $0.label == want }) ?? all.first(where: { $0.label.lowercased() == want.lowercased() }) else {
            return .result(dialog: "I don't know that grade. Pick one from the list.")
        }
        if SharedStore.snapshot()?.hasGym != true {
            return .result(dialog: "Open DYNOMARK and choose your gym first.")
        }
        let outcome = result == .flash ? "flash" : result == .notSent ? "project" : (c.type == "route" ? "redpoint" : "sent")
        let attempts = result == .sent ? 2 : 1
        SharedStore.log(type: c.type, grade: c.grade, outcome: outcome, attempts: attempts)
        let label = result == .flash ? "flash" : result == .sent ? "sent" : "attempt"
        if #available(iOS 16.2, *) {
            await LiveSession.bump(LastClimb(type: c.type, grade: c.grade, outcome: outcome, attempts: attempts, label: c.label + " " + label.capitalized), sent: result != .notSent)
        }
        return .result(dialog: "Logged \(c.label) \(label).")
    }
}

/// Siri phrases and the app's tile in Shortcuts and the Action button settings.
@available(iOS 17.0, *)
struct DynomarkShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: LogClimbIntent(),
            phrases: ["Log a climb in \(.applicationName)", "Log a climb with \(.applicationName)", "Add a climb to \(.applicationName)"],
            shortTitle: "Log a climb",
            systemImageName: "plus.circle.fill"
        )
    }
}
