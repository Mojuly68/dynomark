import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

private let lime = Color(red: 198 / 255, green: 244 / 255, blue: 50 / 255)
private let orange = Color(red: 255 / 255, green: 138 / 255, blue: 61 / 255)
private let ground = Color(red: 17 / 255, green: 18 / 255, blue: 20 / 255)
private let logURL = URL(string: "dynomark://log")!

/// The countdown's range while a rest is running, or nil. One clock reading, so the range can't turn backwards.
private func restRange(_ until: Date?) -> ClosedRange<Date>? {
    let now = Date()
    guard let until, until > now else { return nil }
    return now...until
}

@main
struct DynomarkWidgetBundle: WidgetBundle {
    var body: some Widget {
        WeekWidget()
        SessionLiveActivity()
    }
}

// MARK: Home Screen and Lock Screen widget

struct WeekEntry: TimelineEntry {
    let date: Date
    let snap: Snapshot?
}

struct WeekProvider: TimelineProvider {
    func placeholder(in context: Context) -> WeekEntry { WeekEntry(date: Date(), snap: nil) }
    func getSnapshot(in context: Context, completion: @escaping (WeekEntry) -> Void) {
        completion(WeekEntry(date: Date(), snap: SharedStore.snapshot()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<WeekEntry>) -> Void) {
        let now = Date(), snap = SharedStore.snapshot()
        var entries = [WeekEntry(date: now, snap: snap)]
        // A new week, a new month and the end of a streak all happen without the app being opened.
        if let s = snap {
            let changes = [s.weekAfter(1), s.weekAfter(2), Date(timeIntervalSince1970: s.monthEnd / 1000)]
            entries += changes.filter { $0 > now }.sorted().map { WeekEntry(date: $0, snap: s) }
        }
        completion(Timeline(entries: entries, policy: .never))
    }
}

struct WeekWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "DynomarkWeek", provider: WeekProvider()) { entry in
            WeekView(entry: entry)
                .containerBackground(ground, for: .widget)
                .widgetURL(logURL)
        }
        .configurationDisplayName("This week")
        .description("Your climbing week, and one tap to log a climb.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct WeekView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var rendering
    let entry: WeekEntry

    private var climbs: Int { entry.snap.map { $0.isThisWeek(entry.date) ? $0.weekClimbs : 0 } ?? 0 }
    private var sessions: Int { entry.snap.map { $0.isThisWeek(entry.date) ? $0.weekSessions : 0 } ?? 0 }
    private var climbsText: String { climbs == 1 ? "1 climb" : "\(climbs) climbs" }
    private var sessionsText: String { sessions == 1 ? "1 session" : "\(sessions) sessions" }
    /// Shown only while it can still be kept going: this week or the next.
    private var streak: Int { entry.snap.map { entry.date < $0.weekAfter(2) ? $0.streak : 0 } ?? 0 }
    /// The snapshot, while its "this month" still is this month.
    private var month: Snapshot? { entry.snap.flatMap { entry.date.timeIntervalSince1970 * 1000 < $0.monthEnd ? $0 : nil } }

    var body: some View {
        switch family {
        case .accessoryInline:
            Text("\(climbsText) this week")
        case .accessoryCircular:
            VStack(spacing: 0) {
                Text("\(climbs)").font(.system(size: 22, weight: .black)).minimumScaleFactor(0.6)
                Text("WEEK").font(.system(size: 10, weight: .bold))
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(climbsText) this week")
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Text("DYNOMARK").font(.system(size: 11, weight: .bold))
                Text(climbsText).font(.headline)
                Text("\(sessionsText) this week").font(.caption)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        case .systemMedium:
            HStack(alignment: .bottom, spacing: 16) {
                count
                Spacer(minLength: 0)
                VStack(alignment: .trailing, spacing: 6) {
                    if let s = month, s.topBoulder != "—" || s.topRoute != "—" {
                        Text("Top this month").font(.caption).foregroundStyle(.white.opacity(0.7))
                        HStack(spacing: 10) {
                            if s.topBoulder != "—" { Text(s.topBoulder).foregroundStyle(orange) }
                            if s.topRoute != "—" { Text(s.topRoute).foregroundStyle(lime) }
                        }
                        .font(.system(size: 22, weight: .black))
                    }
                    Spacer(minLength: 0)
                    logPill
                }
            }
        default:
            VStack(alignment: .leading, spacing: 0) {
                count
                Spacer(minLength: 0)
                logPill
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var count: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("\(climbs)").font(.system(size: 44, weight: .black)).foregroundStyle(.white).minimumScaleFactor(0.6)
            Text(climbs == 1 ? "climb this week" : "climbs this week").font(.caption).foregroundStyle(.white.opacity(0.8))
            Text(sessionsText + (streak > 1 ? " · \(streak) wk streak" : "")).font(.caption2).foregroundStyle(.white.opacity(0.65))
        }
    }

    private var logPill: some View {
        Label("Log", systemImage: "plus")
            .font(.system(size: 14, weight: .bold))
            .foregroundStyle(rendering == .fullColor ? Color.black : Color.white)
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(Capsule().fill(rendering == .fullColor ? lime : Color.white.opacity(0.2)))
    }
}

// MARK: Lock Screen session

struct SessionLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: SessionAttributes.self) { context in
            LockScreenView(context: context)
                .activityBackgroundTint(ground)
                .activitySystemActionForegroundColor(lime)
                .widgetURL(logURL)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(context.attributes.gym).font(.caption).lineLimit(1).foregroundStyle(.secondary)
                        Text("\(context.state.climbs) climbs").font(.headline)
                    }
                }
                DynamicIslandExpandedRegion(.trailing) {
                    VStack(alignment: .trailing, spacing: 2) {
                        if let rest = restRange(context.state.restUntil) {
                            Text(timerInterval: rest, countsDown: true).font(.system(.headline, design: .monospaced)).multilineTextAlignment(.trailing).frame(maxWidth: 90).foregroundStyle(orange)
                            Text("rest").font(.caption).foregroundStyle(.secondary)
                        } else {
                            Text(context.attributes.startedAt, style: .timer).font(.system(.headline, design: .monospaced)).multilineTextAlignment(.trailing).frame(maxWidth: 90)
                            if context.state.top != "—" { Text("Top \(context.state.top)").font(.caption).foregroundStyle(orange) }
                        }
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    SessionButtons(state: context.state)
                }
            } compactLeading: {
                Text("\(context.state.climbs)").font(.system(size: 15, weight: .black)).foregroundStyle(lime)
            } compactTrailing: {
                if let rest = restRange(context.state.restUntil) {
                    Text(timerInterval: rest, countsDown: true).monospacedDigit().frame(maxWidth: 44).foregroundStyle(orange)
                } else {
                    Text(context.attributes.startedAt, style: .timer).monospacedDigit().frame(maxWidth: 52)
                }
            } minimal: {
                Text("\(context.state.climbs)").font(.system(size: 14, weight: .black)).foregroundStyle(lime)
            }
            .widgetURL(logURL)
        }
    }
}

struct LockScreenView: View {
    let context: ActivityViewContext<SessionAttributes>

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                Text(context.attributes.gym).font(.subheadline.weight(.semibold)).lineLimit(1)
                Spacer(minLength: 8)
                if context.isStale {
                    Text("Open to finish").font(.subheadline).foregroundStyle(.white.opacity(0.7))
                } else {
                    Text(context.attributes.startedAt, style: .timer).font(.system(.subheadline, design: .monospaced)).multilineTextAlignment(.trailing).frame(maxWidth: 90)
                }
            }
            HStack(alignment: .bottom, spacing: 18) {
                stat("\(context.state.climbs)", "climbs", .white)
                stat("\(context.state.sends)", "sends", lime)
                if context.state.top != "—" { stat(context.state.top, "top", orange) }
                Spacer(minLength: 0)
                if let rest = restRange(context.state.restUntil) {
                    VStack(alignment: .trailing, spacing: 0) {
                        Text(timerInterval: rest, countsDown: true).font(.system(size: 28, weight: .black)).monospacedDigit().multilineTextAlignment(.trailing).frame(maxWidth: 92)
                        Text("rest").font(.caption).foregroundStyle(.white.opacity(0.75))
                    }
                }
            }
            SessionButtons(state: context.state)
        }
        .padding(14)
        .foregroundStyle(.white)
    }

    private func stat(_ v: String, _ l: String, _ c: Color) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(v).font(.system(size: 28, weight: .black)).foregroundStyle(c)
            Text(l).font(.caption).foregroundStyle(.white.opacity(0.75))
        }
        .accessibilityElement(children: .combine)
    }
}

struct SessionButtons: View {
    let state: SessionAttributes.ContentState

    var body: some View {
        HStack(spacing: 10) {
            if let last = state.last {
                Button(intent: RepeatLastIntent()) {
                    Label(last.label, systemImage: "plus").lineLimit(1).frame(maxWidth: .infinity)
                }
                .tint(lime)
                .accessibilityLabel("Log \(last.label) again")
            }
            if let until = state.restUntil, until > Date() {
                Button(intent: StartRestIntent(minutes: 0)) { Text("Stop rest").frame(maxWidth: .infinity) }.tint(.white)
            } else {
                Button(intent: StartRestIntent(minutes: 3)) { Text("Rest 3:00").frame(maxWidth: .infinity) }.tint(.white)
            }
        }
        .font(.subheadline.weight(.semibold))
        .buttonStyle(.bordered)
    }
}
