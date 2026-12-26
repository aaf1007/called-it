import DateGame
import SwiftUI

@main
struct CalledItApp: App {
    @State private var pilot = Pilot()
    var body: some Scene {
        PilotWindow(pilot: pilot)
    }
}
