import Foundation

public struct MemoryCard: Identifiable, Sendable {
    public enum Readiness: Sendable { case blank, incomplete, ready }

    static let questionLimit = 140
    static let answerLimit = 280

    public let id = UUID()
    public internal(set) var question: String
    public internal(set) var answer = ""
    public internal(set) var photo: MemoryPhoto?

    /// An unanswered prompt is blank. Anything half-written needs attention before it can be played.
    public var readiness: Readiness {
        let hasQuestion = !question.trimmed.isEmpty
        let hasAnswer = !answer.trimmed.isEmpty
        if hasQuestion && hasAnswer { return .ready }
        return hasAnswer || photo != nil ? .incomplete : .blank
    }
}

/// One partner's memory cards, from writing them to opening them together. Never written to disk.
public struct MemoryDate: Sendable {
    public enum Stage: Hashable, Sendable {
        case welcome
        case edit(MemoryCard.ID)
        case preview, handoff, guess, reveal, ending
    }

    /// Ties a loading photo to the card that asked for it.
    public struct PhotoRequest: Sendable {
        fileprivate let id = UUID()
        fileprivate let card: MemoryCard.ID
    }

    public static let cardLimit = 6
    private static let starters = [
        "Which ordinary day with you would I happily live again?",
        "What little thing do you do that always makes me smile?",
        "Which meal of ours would I order again tonight?",
        "Where was I when I realised I really liked you?",
        "What do we still laugh about that nobody else would get?",
        "What should we do together again next year?",
    ]

    public private(set) var stage = Stage.welcome
    /// Empty once the phone is handed over, so no later screen can read an unopened answer.
    public private(set) var cards = starters.prefix(3).map { MemoryCard(question: $0) }
    private var sealed: [MemoryCard] = []
    public private(set) var photoRequest: PhotoRequest?

    public private(set) var total = 0
    public private(set) var openedCount = 0
    public private(set) var keepsakes: [MemoryPhoto] = []
    public private(set) var calledCount = 0

    public let expiresAt: Date

    public init(now: Date = Date()) {
        expiresAt = now.addingTimeInterval(86_400)
    }

    @discardableResult
    public mutating func expire(at now: Date) -> Bool {
        guard now >= expiresAt else { return false }
        self = MemoryDate(now: now)
        return true
    }

    // MARK: Making the date

    public var canAddCard: Bool { stage == .preview && cards.count < Self.cardLimit }
    public var isLoadingPhoto: Bool { photoRequest != nil }
    public var hasDuplicateQuestions: Bool {
        let questions = cards.filter { $0.readiness == .ready }.map {
            $0.question.split(whereSeparator: \.isWhitespace).joined(separator: " ").lowercased()
        }
        return Set(questions).count != questions.count
    }

    public var canHandOff: Bool {
        stage == .preview && cards.contains { $0.readiness == .ready }
            && !cards.contains { $0.readiness == .incomplete } && !hasDuplicateQuestions
    }

    public var isDrafting: Bool {
        switch stage {
        case .welcome, .edit, .preview: true
        default: false
        }
    }

    private var editedIndex: Int? {
        guard case .edit(let id) = stage else { return nil }
        return cards.firstIndex { $0.id == id }
    }

    public mutating func edit(_ id: MemoryCard.ID) {
        guard isDrafting, !isLoadingPhoto, cards.contains(where: { $0.id == id }) else { return }
        stage = .edit(id)
    }

    /// Return through the preview so resuming cannot immediately expose an answer or photo.
    public mutating func hideEditor() {
        guard case .edit = stage else { return }
        photoRequest = nil
        stage = .preview
    }

    public mutating func preview() {
        guard isDrafting, !isLoadingPhoto else { return }
        stage = .preview
    }

    // Text names its card because a field can commit after the editor has moved on.
    public mutating func write(question: String, for id: MemoryCard.ID) {
        guard let index = cards.firstIndex(where: { $0.id == id }) else { return }
        cards[index].question = String(question.prefix(MemoryCard.questionLimit))
    }

    public mutating func write(answer: String, for id: MemoryCard.ID) {
        guard let index = cards.firstIndex(where: { $0.id == id }) else { return }
        cards[index].answer = String(answer.prefix(MemoryCard.answerLimit))
    }

    public mutating func addCard() {
        guard canAddCard else { return }
        let used = Set(cards.map(\.question))
        let card = MemoryCard(question: Self.starters.first { !used.contains($0) } ?? "")
        cards.append(card)
        stage = .edit(card.id)
    }

    public mutating func removeCard(_ id: MemoryCard.ID) {
        guard stage == .preview else { return }
        cards.removeAll { $0.id == id }
    }

    // MARK: Photos

    public mutating func requestPhoto() -> PhotoRequest? {
        guard let editedIndex else { return nil }
        let request = PhotoRequest(card: cards[editedIndex].id)
        photoRequest = request
        return request
    }

    /// Late results from replaced, cancelled or discarded requests are ignored.
    public mutating func attach(_ photo: MemoryPhoto, for request: PhotoRequest) {
        guard photoRequest?.id == request.id,
            let index = cards.firstIndex(where: { $0.id == request.card })
        else { return }
        cards[index].photo = photo
        photoRequest = nil
    }

    public mutating func cancelPhoto(_ request: PhotoRequest) {
        guard photoRequest?.id == request.id else { return }
        photoRequest = nil
    }

    public mutating func removePhoto() {
        guard let editedIndex else { return }
        photoRequest = nil
        cards[editedIndex].photo = nil
    }

    // MARK: Playing together

    public var position: Int { total - sealed.count + 1 }
    public var question: String? {
        stage == .guess || stage == .reveal ? sealed.first?.question : nil
    }
    public var revealed: MemoryCard? { stage == .reveal ? sealed.first : nil }

    public mutating func handOff() {
        guard canHandOff else { return }
        sealed = cards.filter { $0.readiness == .ready }.map { card in
            var card = card
            card.question = card.question.trimmed
            card.answer = card.answer.trimmed
            return card
        }
        total = sealed.count
        cards = []
        stage = .handoff
    }

    public mutating func ready() {
        guard stage == .handoff else { return }
        stage = .guess
    }

    public mutating func reveal() {
        guard stage == .guess else { return }
        stage = .reveal
    }

    public mutating func skip() {
        guard stage == .guess else { return }
        sealed.removeFirst()
        advance()
    }

    public mutating func finishReveal(called: Bool) {
        guard stage == .reveal else { return }
        let card = sealed.removeFirst()
        if let photo = card.photo, keepsakes.count < 3 { keepsakes.append(photo) }
        openedCount += 1
        if called { calledCount += 1 }
        advance()
    }

    private mutating func advance() {
        stage = sealed.isEmpty ? .ending : .guess
    }
}

extension String {
    fileprivate var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}
