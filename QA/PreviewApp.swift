import SwiftUI

@testable import DateGame

#if !DEBUG || !targetEnvironment(simulator)
    #error("The checkout preview runs only in Debug on the iOS Simulator.")
#endif

@main
struct PreviewApp: App {
    @State private var pilot = Pilot(store: DateGame.Storefront(client: PreviewClient()))

    init() {
        RecapFiles.cleanUp()
        TogetherFiles.cleanUp()
    }

    var body: some Scene {
        WindowGroup { PilotWindow(pilot: pilot) }
    }
}
