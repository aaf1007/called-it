import DateGame
import SwiftUI
import UniformTypeIdentifiers

struct SettingsScreen: View {
    @Environment(Pilot.self) private var pilot
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @State private var consent = DoubleConsent()
    @State private var approving = false
    @State private var erasing = false
    @State private var export: PilotDocument?
    @State private var exporting = false
    @State private var errorMessage: String?
    @AccessibilityFocusState private var approvalFocused: Bool

    private var measurement: PilotMeasurement { pilot.measurement }

    var body: some View {
        Screen(spacing: 15) {
            if approving {
                approval
            } else {
                VStack(alignment: .leading, spacing: 10) {
                    Text("On this phone").titleStyle(.title2, align: .leading)
                    Text(
                        "Play on one phone offline. Classic dates save for 24 hours without player nicknames or private picks. The host’s phone saves your home, pet name, keepsakes, next garden and climbing route."
                    )
                    .detail(.callout, align: .leading)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                RestoreButton()
                Rule()
                ConnectionSettings()
                Rule()
                VStack(alignment: .leading, spacing: 10) {
                    Text("Optional pilot data").titleStyle(.title2, align: .leading)
                    Text(measurement.isEnabled ? "On" : "Off")
                        .font(.headline).padding(.horizontal, 6)
                        .background { Highlighter().fill(measurement.isEnabled ? Color.butter : .periwinkle) }
                    dataDescription
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                dataControls
                Spacer(minLength: 4)
            }
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack {
                Text("Settings").titleStyle(.title2, align: .leading)
                Spacer()
                IconButton("Close settings", "xmark") { dismiss() }
            }
            .padding(.leading, 25).padding(.trailing, 12).padding(.vertical, 8)
            .background(Color.paper)
        }
        .theme()
        .onChange(of: phase) { _, newPhase in
            if newPhase != .active { cancelApproval() }
        }
        .confirmationDialog(
            "Turn off and erase pilot data?", isPresented: $erasing, titleVisibility: .visible
        ) {
            Button("Turn off and erase", role: .destructive) { erase() }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(
                "This removes the pilot ID and all recorded events from this app. Your games and purchases stay available. Any files you exported stay where you saved them."
            )
        }
        .alert(
            "Pilot data",
            isPresented: Binding(
                get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })
        ) {
            Button("OK") {}
        } message: {
            Text(errorMessage ?? "")
        }
        .fileExporter(
            isPresented: $exporting, document: export,
            contentType: .json, defaultFilename: "Called It pilot"
        ) { result in
            export = nil
            if case .failure(let error) = result, (error as? CocoaError)?.code != .userCancelled {
                errorMessage = "The report couldn’t be saved. Try a different folder."
            }
        }
    }

    @ViewBuilder private var dataDescription: some View {
        Text(
            "With both players’ OK, count starts, reveal times, missions, finishes, replays, share sheet openings and pack offers, sales and refunds."
        )
        .detail(.callout, align: .leading)
        Text(
            "A random pilot ID links the games on this phone. No names, answers, photos or clips. Data stays here until you erase it unless you choose to export a copy."
        )
        .detail(.callout, align: .leading)
    }

    @ViewBuilder private var dataControls: some View {
        if measurement.needsErasure {
            Text("Recording stopped. Some data is still on this phone.").detail(.callout)
            ActionButton("Retry erasing pilot data", primary: false) { erase() }
        } else if measurement.isEnabled {
            ActionButton("Save report to Files", "arrow.down.doc", primary: false) {
                do {
                    export = try PilotDocument(data: measurement.exportJSON())
                    exporting = true
                } catch {
                    errorMessage = "The report is unavailable. Check that pilot data is on."
                }
            }
            TextLink("Turn off and erase pilot data") { erasing = true }
        } else {
            ActionButton("Review together", "arrow.right", primary: false) { approving = true }
        }
    }

    @ViewBuilder private var approval: some View {
        let request = consent.request
        let player = request?.player ?? .a
        Spacer(minLength: 6)
        Illustration(player.hello, width: 138)
        Text(player == .a ? "Player A, join the pilot?" : "Pass to Player B")
            .titleStyle(.title)
            .accessibilityFocused($approvalFocused)
        VStack(alignment: .leading, spacing: 12) { dataDescription }
        Text("Optional for all games. Either person can turn it off and erase the record at any time.")
            .detail(.callout, align: .leading)
        Spacer(minLength: 6)
        ActionButton(player == .a ? "Player A · I agree" : "Player A agreed", "checkmark") {
            approve(request, from: .a)
        }
        .disabled(player != .a)
        ActionButton("Player B · I agree", "checkmark") { approve(request, from: .b) }
            .disabled(player != .b)
        TextLink("Keep it off", action: cancelApproval)
    }

    private func approve(_ request: DoubleConsent.Request?, from player: Player) {
        guard phase == .active, let request, request.player == player else { return }
        switch consent.approve(request) {
        case .ignored: return
        case .handoff: approvalFocused = true
        case .authorized:
            do { try measurement.optIn() } catch {
                errorMessage = "Pilot data couldn’t be turned on. You can still play."
            }
            cancelApproval()
        }
    }

    private func cancelApproval() {
        approving = false
        consent.reset()
    }

    private func erase() {
        export = nil
        do { try measurement.optOut() } catch {
            errorMessage = "Recording has stopped. Retry to finish erasing the data."
        }
    }
}

private struct PilotDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    let data: Data

    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws { throw CocoaError(.fileReadUnsupportedScheme) }

    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}
