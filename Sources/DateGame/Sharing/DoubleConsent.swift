import Foundation

/// Create a separate gate for each preview. A request belongs to one player and one attempt.
public struct DoubleConsent: Sendable {
    public struct Request: Equatable, Sendable {
        public let player: Player
        fileprivate let attempt: UUID
    }

    public enum Decision: Sendable {
        case ignored, handoff, authorized
    }

    public private(set) var request: Request? = Request(player: .a, attempt: UUID())

    public init() {}

    public mutating func approve(_ approval: Request) -> Decision {
        guard approval == request else { return .ignored }
        if approval.player == .a {
            request = Request(player: .b, attempt: approval.attempt)
            return .handoff
        }
        request = nil
        return .authorized
    }

    public mutating func reset() {
        self = DoubleConsent()
    }
}
