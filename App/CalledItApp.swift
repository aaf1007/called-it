import DateGame
import SwiftUI

@main
struct CalledItApp: App {
    init() {
        if NSClassFromString("XCTestCase") == nil {
            RecapFiles.cleanUp()
            TogetherFiles.cleanUp()
        }
    }

    var body: some Scene {
        WindowGroup {
            // Hosted unit tests own isolated checkouts, pilot IDs and checkpoints.
            if NSClassFromString("XCTestCase") == nil { LivePilot() }
        }
    }
}

private struct LivePilot: View {
    @State private var pilot = Pilot()

    var body: some View {
        SnoodleRoot(pilot: pilot)
    }
}
