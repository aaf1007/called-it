import CoreGraphics
import Foundation
import Testing

@testable import DateGame

private func makePhoto() throws -> MemoryPhoto {
    let context = try #require(
        CGContext(
            data: nil, width: 2, height: 2, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
    return MemoryPhoto(image: try #require(context.makeImage()))
}

private func startPhoto(_ date: inout MemoryDate) throws -> MemoryDate.PhotoRequest {
    let request = date.requestPhoto()
    return try #require(request)
}

/// Answers the first `count` starter cards and opens the preview.
private func previewedDate(answering count: Int) -> MemoryDate {
    var date = MemoryDate()
    for index in 0..<count {
        date.edit(date.cards[index].id)
        date.write(answer: "Answer \(index + 1)", for: date.cards[index].id)
    }
    date.preview()
    return date
}

@Test func startersAreEditableAndNeverAnswered() {
    var date = MemoryDate()
    #expect(date.stage == .welcome)
    #expect(date.cards.count == 3)
    #expect(date.cards.allSatisfy { !$0.question.isEmpty && $0.answer.isEmpty && $0.photo == nil })

    let first = date.cards[0].id
    date.edit(first)
    date.write(question: "Where did we get lost?", for: first)
    date.write(answer: "Kyoto", for: first)
    #expect(date.stage == .edit(first))
    #expect(date.cards[0].question == "Where did we get lost?")
    #expect(date.cards[0].answer == "Kyoto")
}

@Test func addingStopsAtSixDistinctQuestions() {
    var date = previewedDate(answering: 0)
    for _ in 0..<5 {
        date.addCard()
        date.preview()
    }
    #expect(date.cards.count == MemoryDate.cardLimit)
    #expect(Set(date.cards.map(\.question)).count == MemoryDate.cardLimit)
    #expect(!date.canAddCard)
    #expect(date.stage == .preview)
}

@Test func addedCardOpensForEditing() {
    var date = previewedDate(answering: 1)
    date.addCard()
    #expect(date.cards.count == 4)
    #expect(date.stage == .edit(date.cards[3].id))
}

@Test func longTextIsCapped() {
    var date = MemoryDate()
    date.edit(date.cards[0].id)
    date.write(question: String(repeating: "q", count: 1_000), for: date.cards[0].id)
    date.write(answer: String(repeating: "a", count: 1_000), for: date.cards[0].id)
    #expect(date.cards[0].question.count == MemoryCard.questionLimit)
    #expect(date.cards[0].answer.count == MemoryCard.answerLimit)
}

@Test(arguments: [false, true])
func aQuestionAndAnswerAreReadyWithOrWithoutAPhoto(_ hasPhoto: Bool) throws {
    let card = MemoryCard(question: "Where?", answer: "Home", photo: hasPhoto ? try makePhoto() : nil)
    #expect(card.readiness == .ready)
}

@Test(arguments: [("Where?", " \n"), ("", "")])
func anUnansweredCardWithoutAPhotoIsBlank(question: String, answer: String) {
    #expect(MemoryCard(question: question, answer: answer).readiness == .blank)
}

@Test func aPhotoWithoutAnAnswerNeedsEditing() throws {
    let card = MemoryCard(question: "Where?", answer: "", photo: try makePhoto())
    #expect(card.readiness == .incomplete)
}

@Test func anAnswerWithoutAQuestionNeedsEditing() {
    #expect(MemoryCard(question: " ", answer: "Home").readiness == .incomplete)
}

@Test func pausingADraftReturnsToTheHiddenPreviewAndPreservesTheAnswer() throws {
    var date = previewedDate(answering: 1)
    date.edit(date.cards[0].id)
    let old = try startPhoto(&date)
    date.hideEditor()
    date.attach(try makePhoto(), for: old)
    #expect(date.stage == .preview)
    #expect(date.cards[0].answer == "Answer 1")
    #expect(date.cards[0].photo == nil)
    #expect(!date.isLoadingPhoto)
}

@Test func hidingTheEditorCannotReopenASealedDate() {
    var date = previewedDate(answering: 1)
    date.handOff()
    date.ready()
    date.hideEditor()
    #expect(date.stage == .guess)
    #expect(date.revealed == nil)
}

@Test func blankDateCannotBeHandedOver() {
    var date = previewedDate(answering: 0)
    #expect(!date.canHandOff)
    date.handOff()
    #expect(date.stage == .preview)
}

@Test func partlyFilledCardBlocksHandoffInsteadOfDisappearing() {
    var date = previewedDate(answering: 2)
    #expect(date.canHandOff)
    date.edit(date.cards[1].id)
    date.write(question: "", for: date.cards[1].id)
    date.preview()
    #expect(!date.canHandOff)
    date.removeCard(date.cards[1].id)
    #expect(date.canHandOff)
}

@Test func handoffAndGuessExposeNoAnswers() throws {
    var date = previewedDate(answering: 1)
    let photo = try makePhoto()
    date.edit(date.cards[0].id)
    let request = try startPhoto(&date)
    date.attach(photo, for: request)
    date.preview()

    date.handOff()
    #expect(date.stage == .handoff)
    #expect(date.cards.isEmpty)
    #expect(date.question == nil)
    #expect(date.revealed == nil)

    date.ready()
    #expect(date.stage == .guess)
    #expect(date.question?.isEmpty == false)
    #expect(date.cards.isEmpty)
    #expect(date.revealed == nil)

    date.reveal()
    #expect(date.stage == .reveal)
    #expect(date.revealed?.answer == "Answer 1")
    #expect(date.revealed?.photo?.image === photo.image)
}

@Test func handedOverDateCannotBeReopenedForEditing() {
    var date = previewedDate(answering: 1)
    let card = date.cards[0].id
    date.handOff()
    date.edit(card)
    date.preview()
    date.addCard()
    date.write(answer: "Changed", for: card)
    #expect(date.stage == .handoff)
    #expect(date.cards.isEmpty)
}

@Test func blankCardsStayOutAndEachRevealCountsOnce() {
    var date = previewedDate(answering: 2)
    date.handOff()
    date.ready()
    #expect(date.total == 2 && date.position == 1)
    date.finishReveal(called: true)
    #expect(date.stage == .guess)

    date.reveal()
    date.finishReveal(called: true)
    date.finishReveal(called: true)
    #expect(date.position == 2)
    #expect(date.revealed == nil)

    date.reveal()
    date.finishReveal(called: false)
    #expect(date.stage == .ending)
    #expect(date.calledCount == 1)
    #expect(date.openedCount == 2)
    #expect(date.revealed == nil)
}

@Test func skippedMemoryIsNeverRevealed() {
    var date = previewedDate(answering: 2)
    date.handOff()
    date.ready()
    date.skip()
    #expect(date.position == 2)
    date.reveal()
    date.skip()
    #expect(date.stage == .reveal)
    date.finishReveal(called: true)
    #expect(date.stage == .ending)
    #expect(date.openedCount == 1)
    #expect(date.calledCount == 1)
}

@Test func surroundingWhitespaceIsRemovedForPlay() {
    var date = MemoryDate()
    date.edit(date.cards[0].id)
    date.write(answer: "  The lake \n", for: date.cards[0].id)
    date.preview()
    date.handOff()
    date.ready()
    date.reveal()
    #expect(date.revealed?.answer == "The lake")
}

@Test func cancelledPhotoKeepsTheCurrentOne() throws {
    var date = MemoryDate()
    let first = try makePhoto()
    date.edit(date.cards[0].id)
    let request = try startPhoto(&date)
    date.attach(first, for: request)

    let replacement = try startPhoto(&date)
    date.cancelPhoto(replacement)
    date.attach(try makePhoto(), for: replacement)
    #expect(date.cards[0].photo?.image === first.image)

    date.removePhoto()
    #expect(date.cards[0].photo == nil)
}

@Test func newestPhotoRequestWins() throws {
    var date = MemoryDate()
    date.edit(date.cards[0].id)
    let stale = try startPhoto(&date)
    let current = try startPhoto(&date)
    date.attach(try makePhoto(), for: stale)
    #expect(date.cards[0].photo == nil)
    // A late failure must not cancel the photo that replaced it.
    date.cancelPhoto(stale)
    #expect(date.isLoadingPhoto)

    let photo = try makePhoto()
    date.attach(photo, for: current)
    #expect(date.cards[0].photo?.image === photo.image)
    #expect(!date.isLoadingPhoto)
}

@Test func editorWaitsForAPhotoBeforeMovingOn() throws {
    var date = MemoryDate()
    let first = date.cards[0].id
    date.edit(first)
    let request = try startPhoto(&date)
    date.preview()
    date.edit(date.cards[1].id)
    #expect(date.stage == .edit(first))
    date.cancelPhoto(request)
    date.preview()
    #expect(date.stage == .preview)
}

@Test func latePhotoCannotReachAFreshDate() throws {
    var date = MemoryDate()
    date.edit(date.cards[0].id)
    let request = try startPhoto(&date)
    date = MemoryDate()
    date.attach(try makePhoto(), for: request)
    #expect(date.cards.allSatisfy { $0.photo == nil })
}

@Test func lateTextStaysOnTheCardItWasTypedInto() {
    var date = MemoryDate()
    let first = date.cards[0].id
    date.edit(first)
    date.edit(date.cards[1].id)
    date.write(answer: "Late autocorrect", for: first)
    #expect(date.cards.map(\.answer) == ["Late autocorrect", "", ""])

    date.preview()
    date.handOff()
    date.write(answer: "Too late", for: first)
    date.ready()
    date.reveal()
    #expect(date.revealed?.answer == "Late autocorrect")
}

@Test func closedEditorCannotAcceptALatePhotoAfterRemoval() throws {
    var date = MemoryDate()
    date.edit(date.cards[0].id)
    let request = try startPhoto(&date)
    date.removePhoto()
    date.attach(try makePhoto(), for: request)
    #expect(date.cards[0].photo == nil)
    #expect(!date.isLoadingPhoto)
}

@Test func duplicateEditedQuestionsNeedAttentionBeforeSealing() {
    var date = previewedDate(answering: 2)
    let copy = "  " + date.cards[0].question.uppercased() + "  "
    date.write(question: copy, for: date.cards[1].id)
    #expect(!date.canHandOff)
    date.handOff()
    #expect(date.stage == .preview)
}

@Test func handedOverDateCannotAddCards() {
    var date = previewedDate(answering: 1)
    date.handOff()
    #expect(!date.canAddCard)
}

@Test(arguments: [false, true])
func privateDraftsAndSealedMemoriesExpireAfterADay(sealed: Bool) throws {
    let start = Date(timeIntervalSince1970: 1234)
    var date = MemoryDate(now: start)
    let first = date.cards[0].id
    date.edit(first)
    date.write(answer: "Private memory", for: first)
    let request = try startPhoto(&date)
    date.attach(try makePhoto(), for: request)
    if sealed {
        date.preview()
        date.handOff()
        date.ready()
        date.reveal()
    }
    let early = date.expire(at: start.addingTimeInterval(86_399))
    let onTime = date.expire(at: start.addingTimeInterval(86_400))
    #expect(!early)
    #expect(onTime)
    #expect(date.stage == .welcome)
    #expect(date.cards.allSatisfy { $0.photo == nil && $0.answer.isEmpty })
    #expect(date.revealed == nil)
    #expect(date.total == 0)
    #expect(date.question == nil)
}
@Test func endingRetainsOnlyThreeOpenedPhotos() throws {
    var date = previewedDate(answering: 3)
    date.addCard()
    let last = try #require(date.cards.last)
    date.write(answer: "One more", for: last.id)
    for card in date.cards {
        date.edit(card.id)
        let request = try startPhoto(&date)
        date.attach(try makePhoto(), for: request)
    }
    date.preview()
    date.handOff()
    date.ready()
    for _ in 1...4 {
        date.reveal()
        date.finishReveal(called: true)
    }
    #expect(date.stage == .ending)
    #expect(date.keepsakes.count == 3)
    #expect(date.openedCount == 4)
    #expect(date.cards.isEmpty && date.revealed == nil)
}
