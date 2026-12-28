import SwiftUI

struct ConnectionSettings: View {
    @AppStorage(TogetherStorage.relayKey) private var server = ""
    @State private var editing = ""
    @State private var invalid = false

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            Text("Two phones").titleStyle(.title2, align: .leading)
            Text(
                "Use a trusted Wi-Fi network to play nearby. The other player opens a browser link. Your room and pet stay on the host’s phone."
            )
            .detail(.callout, align: .leading)
            DisclosureGroup("Long-distance play") {
                VStack(alignment: .leading, spacing: 9) {
                    Text(
                        "For different networks, add the HTTPS address of a Called It room server you trust. It can see the game messages while you play. Leave this blank to use Wi-Fi only."
                    )
                    .detail(.callout, align: .leading)
                    TextField("https://", text: $editing)
                        .textContentType(.URL).keyboardType(.URL)
                        .textInputAutocapitalization(.never).autocorrectionDisabled()
                        .textFieldStyle(.roundedBorder)
                        .accessibilityLabel("Room server address")
                        .onChange(of: editing) { invalid = false }
                    if invalid {
                        Text("Use an HTTPS address with no login, path or query.").detail(.footnote)
                    }
                    if editing == server && !server.isEmpty {
                        Text("Online invites enabled").font(.footnote.bold())
                    }
                    HStack {
                        TextLink("Save address") {
                            guard let url = TogetherStorage.server(editing) else {
                                invalid = true
                                return
                            }
                            server = url.absoluteString
                            editing = server
                        }
                        .disabled(editing == server || editing.isEmpty)
                        Spacer()
                        if !server.isEmpty {
                            TextLink("Remove") {
                                server = ""
                                editing = ""
                            }
                        }
                    }
                }
                .padding(.top, 10)
            }
            .font(.headline)
            .onAppear { editing = server }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
