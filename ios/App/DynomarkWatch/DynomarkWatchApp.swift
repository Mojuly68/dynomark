import SwiftUI

/// DYNOMARK for Apple Watch: log a climb in three taps, see today's session, run max hangs.
/// Climbs go to the iPhone app (WatchConnectivity), which keeps the log.
@main
struct DynomarkWatchApp: App {
    @StateObject private var model = WatchModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
        }
    }
}
