// Needs Xcode 27.3 or later for XCUIDevice.hinge.
import XCTest

/// Opens the iPhone Duo simulator with DYNOMARK running and checks the page gets the size the layout was made for.
/// The sample climber and the "duo-probe" label come from scripts/duo-check-seed.mjs (test build only).
final class DuoCheckTests: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "com.studiovektor.dynomark")

    override func setUp() { continueAfterFailure = true }
    override func tearDown() {
        app.terminate()
        XCUIDevice.shared.orientation = .portrait
        XCUIDevice.shared.hinge?.angle = 0
        sleep(3)
    }

    private func shot(_ name: String) {
        let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        picture.name = name
        picture.lifetime = .keepAlways
        add(picture)
    }

    /// What the page itself measured: "duo-probe 951x669 t0 r84 b34 l0 sideways".
    private func probe(_ place: String) -> String {
        let match = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'duo-probe'")).firstMatch
        XCTAssertTrue(match.waitForExistence(timeout: 30), "\(place): the page did not load")
        print("===DUO \(place) | \(match.label) | window \(app.windows.firstMatch.frame)")
        return match.label
    }

    @MainActor
    func testShutThenOpen() throws {
        let hinge = try XCTUnwrap(XCUIDevice.shared.hinge, "Run this on an iPhone Duo simulator.")
        hinge.angle = 0
        app.launch()
        XCTAssertTrue(app.links["Progress"].waitForExistence(timeout: 60))
        sleep(2)
        XCTAssertTrue(probe("shut").contains("466x678"), "cover screen size")
        shot("00-shut")

        hinge.angle = .pi
        sleep(5)
        let open = probe("open")
        XCTAssertTrue(open.contains("951x669"), "the app does not fill the open screen: \(open)")
        XCTAssertTrue(open.contains("r84"), "no clock margin on the right: \(open)")
        XCTAssertTrue(open.hasSuffix("sideways"), "the Duo layout did not switch on: \(open)")
        shot("01-open-home")

        for (name, link) in [("02-open-log", "Log a climb"), ("03-open-progress", "Progress"), ("04-open-projects", "Projects"), ("05-open-train", "Train")] {
            let tab = app.links[link].firstMatch
            guard tab.waitForExistence(timeout: 10) else { XCTFail("no \(link) tab"); continue }
            tab.tap()
            sleep(3)
            shot(name)
        }

        app.links["Projects"].firstMatch.tap()
        let new = app.buttons["New project"].firstMatch
        if new.waitForExistence(timeout: 10) { new.tap(); sleep(2); shot("06-open-pop-up") } else { XCTFail("no New project button") }
    }

    /// The eight App Store screens, opened by the invisible "duo-go" buttons of the test build.
    /// store/make-duo-screenshots.mjs turns them into the store pictures.
    @MainActor
    func testStoreScreens() throws {
        let hinge = try XCTUnwrap(XCUIDevice.shared.hinge, "Run this on an iPhone Duo simulator.")
        app.launch()
        hinge.angle = .pi
        sleep(4)
        // What must be on each screen before its picture is taken.
        let screens = [("home", "Start session"), ("log", "Finish session"), ("progress", "Progress"), ("projects", "New project"),
                       ("training", "Empty workout"), ("find", "Filters"), ("crew", "Turn on"), ("gyms", "Add gym")]
        for (index, (name, landmark)) in screens.enumerated() {
            let go = app.buttons["duo-go " + name].firstMatch
            guard go.waitForExistence(timeout: 20) else { XCTFail("no button for \(name)"); continue }
            go.tap()
            let mark = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", landmark)).firstMatch
            XCTAssertTrue(mark.waitForExistence(timeout: 20), "\(name): \(landmark) is missing")
            sleep(name == "gyms" ? 6 : 4)
            XCTAssertTrue(probe("store \(name)").hasPrefix("duo-probe 951x669"))
            shot("2\(index + 1)-store-\(name)")
        }
    }

    /// The simulator may keep the open screen sideways, so this only records what it shows.
    @MainActor
    func testTurnedUpright() throws {
        let hinge = try XCTUnwrap(XCUIDevice.shared.hinge, "Run this on an iPhone Duo simulator.")
        app.launch()
        hinge.angle = .pi
        sleep(4)
        for (name, turn) in [("10-turned-portrait", UIDeviceOrientation.portrait), ("11-turned-left", .landscapeLeft), ("12-turned-right", .landscapeRight)] {
            XCUIDevice.shared.orientation = turn
            sleep(4)
            _ = probe(name)
            shot(name)
        }
    }
}
