import AppIntents
import Foundation

struct SendSnoodleHug: AppIntent {
    static let title: LocalizedStringResource = "Send a hug"
    static let isDiscoverable = false
    static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

    @Parameter(title: "Apartment link") var connectionID: String
    @Parameter(title: "Valid until") var expiresAt: Date

    init() {}

    init(snapshot: SnoodleWidgetSnapshot) {
        connectionID = snapshot.connectionID.uuidString
        expiresAt = snapshot.expiresAt
    }

    func perform() async throws -> some IntentResult {
        await SnoodleWidgetStore.sendHug(connectionID: connectionID, expiresAt: expiresAt)
        return .result()
    }
}
