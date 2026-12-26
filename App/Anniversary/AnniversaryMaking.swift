import DateGame
import SwiftUI

struct MemoryWelcome: View {
    @Binding var date: MemoryDate

    var body: some View {
        Screen {
            Spacer(minLength: 4)
            Illustration(.keepsake, width: 238)
            Text("Make a date about us").titleStyle()
            Text(
                "One of you writes up to six memories. The other guesses each one, then you open it together."
            )
            .detail()
            Text("One answer is enough to try it.").font(.headline).multilineTextAlignment(.center)
            Spacer(minLength: 4)
            Text("Headphones keep spoken answers private. Tap the lock to pause before you pass the phone.")
                .detail(.callout)
            Text(
                "Cards clear when this date or the app closes, or after 24 hours. Original photos stay in Photos."
            )
            .detail(.footnote)
            ActionButton("Write the first card", "pencil") {
                if let first = date.cards.first { date.edit(first.id) }
            }
        }
    }
}

struct MemoryEditor: View {
    static let photoProblem = "That photo didn’t open or is too large. Try another one."

    private enum Field { case question, answer }

    @Binding var date: MemoryDate
    let card: MemoryCard
    @Binding var photoFailed: Bool
    let choosePhoto: () -> Void
    let cancelPhoto: () -> Void
    @FocusState private var focus: Field?

    private var nextCard: MemoryCard? {
        guard let index = date.cards.firstIndex(where: { $0.id == card.id }) else { return nil }
        return date.cards.dropFirst(index + 1).first
    }

    var body: some View {
        Screen(spacing: 20) {
            field("Question", hint: "Ask about a moment you share", text: \.question, id: .question) {
                date.write(question: $0, for: card.id)
            }
            field("Your answer", hint: "Only you see this for now", text: \.answer, id: .answer) {
                date.write(answer: $0, for: card.id)
            }
            photo
            Spacer(minLength: 4)
            Group {
                if let nextCard {
                    ActionButton("Next card", "arrow.right") {
                        focus = nil
                        date.edit(nextCard.id)
                    }
                    TextLink("Preview date", action: preview)
                } else {
                    ActionButton("Preview date", "arrow.right", action: preview)
                }
            }
            .disabled(date.isLoadingPhoto)
        }
    }

    private func preview() {
        focus = nil
        date.preview()
    }

    private func field(
        _ label: String, hint: String, text: KeyPath<MemoryCard, String>, id: Field,
        write: @escaping (String) -> Void
    ) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(label).font(.subheadline.weight(.semibold)).foregroundStyle(Color.mutedInk)
                .accessibilityHidden(true)
            TextField(
                label,
                text: Binding(
                    get: { date.cards.first { $0.id == card.id }?[keyPath: text] ?? "" },
                    set: { value in
                        let lines = value.split(whereSeparator: \.isNewline)
                        write(lines.joined(separator: " "))
                        // A growing text field types Return as a new line. Use it to move on instead.
                        if value.contains(where: \.isNewline) { focus = id == .question ? .answer : nil }
                    }),
                prompt: Text(hint).foregroundStyle(Color.mutedInk),
                axis: .vertical
            )
            .font(.system(id == .question ? .title2 : .title3, design: .rounded, weight: .bold))
            .lineLimit(2...)
            .accessibilityLabel(Text(label))
            .accessibilityHint(Text(hint))
            .focused($focus, equals: id)
            .submitLabel(id == .question ? .next : .done)
            .frame(minHeight: 44)
            Rectangle().fill(focus == id ? Color.toffee : Color.ink.opacity(0.35))
                .frame(height: focus == id ? 2 : 1)
                .accessibilityHidden(true)
        }
        .contentShape(Rectangle())
        .onTapGesture { focus = id }
    }

    @ViewBuilder private var photo: some View {
        if date.isLoadingPhoto {
            ProgressView("Getting your photo…").frame(minHeight: 56)
            TextLink("Cancel photo", action: cancelPhoto)
        } else if let photo = card.photo {
            Polaroid(photo: photo, height: 190)
            LinkRow {
                TextLink("Change photo", action: choosePhoto)
                TextLink("Remove photo") {
                    photoFailed = false
                    date.removePhoto()
                }
            }
        } else {
            ActionButton("Add a photo", "photo", primary: false, action: choosePhoto)
            Text("Optional. It stays hidden until you open the answer together.").detail(.footnote)
        }
        if photoFailed {
            Text(Self.photoProblem).font(.subheadline.weight(.semibold)).foregroundStyle(Color.toffee)
                .multilineTextAlignment(.center)
        }
    }
}

struct MemoryPreview: View {
    @Binding var date: MemoryDate
    @State private var showingAnswers = false
    @State private var confirmingRemoval = false
    @State private var removing: MemoryCard.ID?

    var body: some View {
        Screen {
            Text("Your date so far").titleStyle(.title)
            if !date.cards.isEmpty {
                TextLink(showingAnswers ? "Hide answers" : "Show answers and photos") {
                    showingAnswers.toggle()
                }
            }
            ForEach(Array(date.cards.enumerated()), id: \.element.id) { index, card in
                Rule()
                row(card, number: index + 1)
            }
            Rule()
            if date.canAddCard {
                ActionButton("Add a memory", "plus", primary: false) { date.addCard() }
            }
            Spacer(minLength: 4)
            if date.hasDuplicateQuestions {
                Text("Two cards ask the same question. Change one before you hand over the phone.")
                    .detail(.callout)
            }
            Text("After you hand it over, cards can’t be edited.").detail(.footnote)
            ActionButton("Ready to hand over", "arrow.right") { date.handOff() }
                .disabled(!date.canHandOff)
        }
        .confirmationDialog(
            "Remove this memory?", isPresented: $confirmingRemoval, titleVisibility: .visible
        ) {
            Button("Remove memory", role: .destructive) {
                if let removing { date.removeCard(removing) }
            }
            Button("Keep it", role: .cancel) {}
        }
    }

    private func row(_ card: MemoryCard, number: Int) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(card.question.isEmpty ? "No question yet" : card.question)
                .titleStyle(.title3, align: .leading)
            if showingAnswers {
                if !card.answer.isEmpty { Text(card.answer).font(.body.weight(.medium)) }
                if let photo = card.photo {
                    Polaroid(photo: photo, height: 150).frame(maxWidth: .infinity)
                }
            }
            status(card)
            LinkRow {
                TextLink("Edit") { date.edit(card.id) }
                    .accessibilityLabel("Edit memory \(number)")
                TextLink("Remove") {
                    removing = card.id
                    confirmingRemoval = true
                }
                .accessibilityLabel("Remove memory \(number)")
            }
            .frame(maxWidth: .infinity)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private func status(_ card: MemoryCard) -> some View {
        switch card.readiness {
        case .ready:
            if !showingAnswers {
                Label(
                    card.photo == nil ? "Answer hidden" : "Answer and photo hidden", systemImage: "lock.fill"
                )
                .font(.subheadline.weight(.medium)).foregroundStyle(Color.mutedInk)
            }
        case .blank:
            Text("No answer yet, so this card stays out.").detail(.subheadline, align: .leading)
        case .incomplete:
            Text("Add both a question and an answer, or remove this card.")
                .font(.subheadline.weight(.semibold)).foregroundStyle(Color.toffee)
        }
    }
}

/// Two short actions side by side, stacked when large text needs the room.
private struct LinkRow<Content: View>: View {
    @ViewBuilder var content: () -> Content

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 8, content: content)
            VStack(spacing: 4, content: content)
        }
    }
}
