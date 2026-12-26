import Foundation

/// Everything the pilot can export. Days count from opt-in and seconds count from a game's start,
/// so no field reveals when a couple played.
public struct PilotReport: Codable, Equatable, Sendable {
    public enum Replay: String, Codable, Sendable { case sameDay, laterDay }
    public enum MissionResult: String, Codable, Sendable { case completed, skipped }

    public struct Play: Codable, Equatable, Sendable {
        public let episode: Episode
        public let startDay: Int
        /// Set when an earlier game was finished before this one started.
        public let replay: Replay?
        public internal(set) var firstRevealSeconds: Int?
        public internal(set) var mission: MissionResult?
        public internal(set) var missionSeconds: Int?
        public internal(set) var finishSeconds: Int?
        public internal(set) var finishDay: Int?
        /// The share sheet opened. Whether anyone sent the card is unknown.
        public internal(set) var shareSheetSeconds: Int?
    }

    public let schema: Int
    public let pilotID: UUID
    /// The day of this report. Shows whether the return window has been fully observed.
    public let observedDay: Int
    public let plays: [Play]
    /// Nil until a second finish on another day, or until the seven-day window closes without one.
    public let returnedWithinSevenDays: Bool?
    public let offerDay: Int?
    /// A real sale, cleared by a refund.
    public let purchaseDay: Int?
    /// True only for an unrefunded production purchase at or after an eligible offer.
    public let convertedAfterOffer: Bool
    public let sandboxOfferDay: Int?
    /// Tests checkout only. Never count it as demand.
    public let sandboxPurchaseDay: Int?
}
