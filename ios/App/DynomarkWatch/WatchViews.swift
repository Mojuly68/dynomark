import SwiftUI
import WatchKit

struct RootView: View {
    @EnvironmentObject var m: WatchModel
    @State private var page = 0

    var body: some View {
        NavigationStack(path: $m.path) {
            TabView(selection: $page) {
                SessionPage().tag(0)
                HangPage().tag(1)
            }
            .tabViewStyle(.verticalPage)
            .navigationDestination(for: Route.self) { r in
                switch r {
                case .grade: GradePicker()
                case .outcome: OutcomePicker()
                case .tries(let o): TriesPicker(choice: o)
                case .logged: LoggedView()
                }
            }
        }
        .tint(Theme.route)
    }
}

// MARK: Session

struct SessionPage: View {
    @EnvironmentObject var m: WatchModel
    @State private var confirmEnd = false

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                if let start = m.sessionStart {
                    TimelineView(.periodic(from: .now, by: 1)) { ctx in
                        Text(clock(ctx.date.timeIntervalSince(start)))
                            .font(.system(size: 36, weight: .bold, design: .monospaced))
                            .foregroundStyle(Theme.ink)
                    }
                    HStack(spacing: 4) {
                        Text(m.sends == 1 ? "1 send" : "\(m.sends) sends").foregroundStyle(Theme.muted)
                        if let top = m.top {
                            Text("· top").foregroundStyle(Theme.muted)
                            Text(top).fontWeight(.bold).foregroundStyle(Theme.boulder)
                        }
                    }
                    .font(.system(size: 14))
                } else {
                    Text("Ready").font(.system(size: 30, weight: .heavy)).foregroundStyle(Theme.ink)
                    HStack(spacing: 4) {
                        if m.gymName != nil {
                            Image(systemName: m.outdoor ? "mountain.2.fill" : "mappin.and.ellipse").font(.system(size: 11))
                        }
                        Text(m.gymName ?? "Your first log starts a session")
                    }
                    .font(.system(size: 13)).foregroundStyle(Theme.muted)
                    .multilineTextAlignment(.center)
                }

                if !m.unsynced.isEmpty {
                    Label(m.unsynced.count == 1 ? "1 climb waiting for iPhone" : "\(m.unsynced.count) climbs waiting for iPhone", systemImage: "iphone.radiowaves.left.and.right")
                        .font(.system(size: 12)).foregroundStyle(Theme.muted)
                }

                if m.canLog {
                    Button {
                        m.startLog()
                    } label: {
                        Label("Log climb", systemImage: "plus").font(.system(size: 18, weight: .bold))
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(Theme.route)
                    .foregroundStyle(Theme.ink2)
                } else {
                    Text("Pick your gym or crag in DYNOMARK on your iPhone first.")
                        .font(.system(size: 14)).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
                }

                if m.sessionStart != nil {
                    Button("End session") { confirmEnd = true }
                        .font(.system(size: 15, weight: .semibold))
                }
            }
            .padding(.horizontal, 2)
        }
        .navigationTitle("Session")
        .confirmationDialog("End this session?", isPresented: $confirmEnd) {
            Button("End session", role: .destructive) { m.endSession() }
            Button("Keep going", role: .cancel) {}
        }
    }
}

func clock(_ seconds: TimeInterval) -> String {
    let s = max(0, Int(seconds))
    let h = s / 3600, mm = (s % 3600) / 60, ss = s % 60
    return h > 0 ? String(format: "%d:%02d:%02d", h, mm, ss) : String(format: "%d:%02d", mm, ss)
}

// MARK: Log flow

struct GradePicker: View {
    @EnvironmentObject var m: WatchModel

    var body: some View {
        let list = m.labels
        let i = m.gradeIndex
        VStack(spacing: 4) {
            Button {
                m.kind = m.kind == .boulder ? .route : .boulder
                WKInterfaceDevice.current().play(.click)
            } label: {
                HStack(spacing: 4) {
                    Text(m.kind == .boulder ? "Boulder" : "Route").fontWeight(.bold)
                    Image(systemName: "arrow.left.arrow.right").font(.system(size: 11))
                }
                .foregroundStyle(m.accent)
            }
            .buttonStyle(.plain)

            Button { m.step(-1) } label: {
                Text(i > 0 ? list[i - 1] : " ").font(.system(size: 18, weight: .semibold)).foregroundStyle(Theme.muted.opacity(0.7))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.plain)
            .disabled(i == 0)
            .accessibilityLabel(i > 0 ? "Grade " + list[i - 1] : "")
            Button {
                m.path.append(.outcome)
            } label: {
                Text(list[i])
                    .font(.system(size: 46, weight: .heavy))
                    .lineLimit(1)
                    .minimumScaleFactor(0.4)
                    .foregroundStyle(m.accent)
                    .frame(maxWidth: .infinity, minHeight: 64)
                    .background(RoundedRectangle(cornerRadius: 16).stroke(m.accent, lineWidth: 2.5))
            }
            .buttonStyle(.plain)
            Button { m.step(1) } label: {
                Text(i < list.count - 1 ? list[i + 1] : " ").font(.system(size: 18, weight: .semibold)).foregroundStyle(Theme.muted.opacity(0.7))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.plain)
            .disabled(i == list.count - 1)
            .accessibilityLabel(i < list.count - 1 ? "Grade " + list[i + 1] : "")
            Text("Turn the crown or tap a grade").font(.system(size: 11)).foregroundStyle(Theme.muted)
        }
        .focusable(true)
        .digitalCrownRotation(m.kind == .boulder ? $m.boulderIdx : $m.routeIdx,
                              from: 0, through: Double(list.count - 1), by: 1,
                              sensitivity: .medium, isContinuous: false, isHapticFeedbackEnabled: true)
        .navigationTitle("Grade")
    }
}

struct OutcomePicker: View {
    @EnvironmentObject var m: WatchModel

    var body: some View {
        let cols = [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)]
        ScrollView {
            LazyVGrid(columns: cols, spacing: 6) {
                ForEach(outcomes(for: m.kind), id: \.self) { o in
                    Button {
                        m.choose(o)
                    } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(o.label).font(.system(size: 16, weight: .heavy)).foregroundStyle(Theme.ink)
                            Text(o.hint).font(.system(size: 11)).foregroundStyle(Theme.muted)
                        }
                        .frame(maxWidth: .infinity, minHeight: 58, alignment: .leading)
                        .padding(.horizontal, 8)
                        .background(RoundedRectangle(cornerRadius: 14).fill(Theme.tile))
                        .overlay(RoundedRectangle(cornerRadius: 14).stroke(o.isSend ? m.accent.opacity(0.6) : Theme.muted.opacity(0.3), lineWidth: 1.5))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .navigationTitle(m.gradeShown)
    }
}

struct TriesPicker: View {
    @EnvironmentObject var m: WatchModel
    let choice: OutcomeChoice

    var body: some View {
        VStack(spacing: 4) {
            Text(choice.isSend ? "Tries to send" : "Tries today").font(.system(size: 14)).foregroundStyle(Theme.muted)
            HStack(spacing: 14) {
                Button { m.tries = max(1, m.tries - 1) } label: { Image(systemName: "minus") }
                    .frame(width: 40)
                Text("\(Int(m.tries))").font(.system(size: 52, weight: .heavy, design: .monospaced)).foregroundStyle(Theme.ink)
                    .frame(minWidth: 60)
                Button { m.tries = min(50, m.tries + 1) } label: { Image(systemName: "plus") }
                    .frame(width: 40)
            }
            Button {
                m.log(choice, attempts: Int(m.tries))
            } label: {
                Text("Log it").font(.system(size: 17, weight: .bold)).frame(maxWidth: .infinity, minHeight: 40)
            }
            .buttonStyle(.borderedProminent)
            .tint(m.accent)
            .foregroundStyle(Theme.ink2)
        }
        .focusable(true)
        .digitalCrownRotation($m.tries, from: 1, through: 50, by: 1, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
        .navigationTitle(m.gradeShown + " · " + choice.label)
    }
}

struct LoggedView: View {
    @EnvironmentObject var m: WatchModel

    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: "checkmark")
                .font(.system(size: 32, weight: .heavy))
                .foregroundStyle(Theme.ink2)
                .frame(width: 66, height: 66)
                .background(Circle().fill(Theme.route))
            if let c = m.last {
                HStack(spacing: 4) {
                    Text(m.shown(c.grade, boulder: c.kind == "boulder")).foregroundStyle(c.kind == "boulder" ? Theme.boulder : Theme.route)
                    Text("· " + c.label + (c.attempts > 1 ? " · \(c.attempts) tries" : "")).foregroundStyle(Theme.ink)
                }
                .font(.system(size: 17, weight: .heavy))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            }
            Text(m.sends == 1 ? "1 send this session" : "\(m.sends) sends this session").font(.system(size: 13)).foregroundStyle(Theme.muted)
            Button("Undo") { m.undo() }
        }
        .navigationBarBackButtonHidden(true)
        .task {
            try? await Task.sleep(nanoseconds: 2_600_000_000)
            if case .logged = m.path.last { m.path = [] }
        }
    }
}

// MARK: Hangboard

struct HangPage: View {
    @EnvironmentObject var m: WatchModel
    @State private var added: Double = 0
    @State private var running = false

    private var step: Double { (m.context?.units ?? "lb") == "kg" ? 1 : 2.5 }
    private var unit: String { m.context?.units ?? "lb" }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Max hangs").font(.system(size: 14)).foregroundStyle(Theme.muted)
            Text("3 × 7 s").font(.system(size: 30, weight: .heavy, design: .monospaced)).foregroundStyle(Theme.ink)
            HStack(spacing: 4) {
                Text((added >= 0 ? "+" : "") + format(added) + " " + unit).fontWeight(.bold).foregroundStyle(Theme.ink)
                if let bw = m.context?.bodyWeight, bw > 0 {
                    Text("· \(Int(((bw + added) / bw * 100).rounded()))% BW").foregroundStyle(Theme.route)
                }
            }
            .font(.system(size: 14))
            Text("Crown: added weight").font(.system(size: 11)).foregroundStyle(Theme.muted)
            Button {
                running = true
            } label: {
                Label("Start", systemImage: "timer").font(.system(size: 17, weight: .bold)).frame(maxWidth: .infinity, minHeight: 40)
            }
            .buttonStyle(.borderedProminent)
            .tint(Theme.route)
            .foregroundStyle(Theme.ink2)
        }
        .focusable(true)
        .digitalCrownRotation($added, from: -40, through: 80, by: step, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
        .navigationTitle("Hang")
        .fullScreenCover(isPresented: $running) {
            HangRun(added: added, unit: unit, bodyWeight: m.context?.bodyWeight) { running = false }
        }
    }
}

func format(_ v: Double) -> String {
    v == v.rounded() ? String(Int(v)) : String(format: "%.1f", v)
}

/// 3 reps: 7 s hang, 2 min rest. Times come from the clock, so the countdown stays right if the screen dims.
/// An extended runtime session ("physical therapy") keeps the app running with the wrist lowered, so the
/// haptics still fire: a tap for each of the last 3 seconds of a hang, and a cue at each hang/rest switch.
final class HangClock: NSObject, ObservableObject, WKExtendedRuntimeSessionDelegate {
    struct Phase: Equatable {
        var rep: Int; var isHang: Bool; var left: Double; var total: Double; var done: Bool
        var key: String { done ? "done" : "\(rep)-\(isHang)" }
    }

    let hang: TimeInterval = 7
    let rest: TimeInterval = 120
    let reps = 3
    @Published private(set) var phase = Phase(rep: 1, isHang: true, left: 7, total: 7, done: false)
    private var start = Date()
    private var timer: Timer?
    private var runtime: WKExtendedRuntimeSession?
    private var lastKey = ""
    private var lastTick = -1

    func begin() {
        start = Date()
        lastKey = ""
        lastTick = -1
        let s = WKExtendedRuntimeSession()
        s.delegate = self
        s.start()
        runtime = s
        WKInterfaceDevice.current().play(.start)
        timer?.invalidate()
        let t = Timer(timeInterval: 0.2, repeats: true) { [weak self] _ in self?.tick() }
        RunLoop.main.add(t, forMode: .common)
        timer = t
        tick()
    }

    func stop() {
        timer?.invalidate()
        timer = nil
        runtime?.invalidate()
        runtime = nil
    }

    private func tick() {
        let p = state(at: Date())
        phase = p
        if p.key != lastKey {
            if !lastKey.isEmpty { WKInterfaceDevice.current().play(p.done ? .success : (p.isHang ? .start : .stop)) }
            lastKey = p.key
            lastTick = -1
        }
        if p.isHang && !p.done {
            let s = Int(p.left.rounded(.up))
            if s <= 3 && s >= 1 && s != lastTick { lastTick = s; if s < 3 || p.left < 2.9 { WKInterfaceDevice.current().play(.click) } }
        }
        if p.done { stop() }
    }

    func state(at now: Date) -> Phase {
        var t = now.timeIntervalSince(start)
        for r in 1...reps {
            if t < hang { return Phase(rep: r, isHang: true, left: hang - t, total: hang, done: false) }
            t -= hang
            if r == reps { break }
            if t < rest { return Phase(rep: r, isHang: false, left: rest - t, total: rest, done: false) }
            t -= rest
        }
        return Phase(rep: reps, isHang: false, left: 0, total: 1, done: true)
    }

    func extendedRuntimeSession(_ extendedRuntimeSession: WKExtendedRuntimeSession, didInvalidateWith reason: WKExtendedRuntimeSessionInvalidationReason, error: Error?) {}
    func extendedRuntimeSessionDidStart(_ extendedRuntimeSession: WKExtendedRuntimeSession) {}
    func extendedRuntimeSessionWillExpire(_ extendedRuntimeSession: WKExtendedRuntimeSession) {}
}

struct HangRun: View {
    let added: Double
    let unit: String
    let bodyWeight: Double?
    let close: () -> Void
    @StateObject private var hangClock = HangClock()

    var body: some View {
        let s = hangClock.phase
        VStack(spacing: 6) {
            Text(s.done ? "Done" : "Rep \(s.rep) of \(hangClock.reps)").font(.system(size: 13)).foregroundStyle(Theme.muted)
            ZStack {
                Circle().stroke(Theme.tile, lineWidth: 8)
                Circle().trim(from: 0, to: s.done ? 1 : s.left / s.total)
                    .stroke(s.isHang ? Theme.route : Theme.boulder, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                VStack(spacing: 0) {
                    Text(s.done ? "✓" : (s.isHang ? "\(Int(s.left.rounded(.up)))" : clock(s.left.rounded(.up))))
                        .font(.system(size: s.isHang ? 46 : 32, weight: .heavy, design: .monospaced))
                        .foregroundStyle(Theme.ink)
                    Text(s.done ? "Nice work" : (s.isHang ? "HANG" : "REST"))
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(s.isHang ? Theme.route : Theme.boulder)
                }
            }
            .frame(width: 118, height: 118)
            Text((added >= 0 ? "+" : "") + format(added) + " " + unit).font(.system(size: 13, weight: .bold)).foregroundStyle(Theme.ink)
            Button(s.done ? "Close" : "Stop") { hangClock.stop(); close() }
        }
        .onAppear { hangClock.begin() }
        .onDisappear { hangClock.stop() }
    }
}
