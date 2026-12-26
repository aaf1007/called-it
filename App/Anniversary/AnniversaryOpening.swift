import DateGame
import SwiftUI

struct Polaroid: View {
    let photo: MemoryPhoto
    var height: CGFloat = 280
    var tilt: Double = -2

    var body: some View {
        Image(photo.image, scale: 1, label: Text("Memory photo"))
            .resizable().scaledToFit()
            .accessibilityIgnoresInvertColors()
            .frame(maxHeight: height)
            .padding([.horizontal, .top], 9)
            .padding(.bottom, 26)
            .background {
                Rectangle().fill(.white).shadow(color: Color.toffee.opacity(0.2), radius: 5, y: 3)
            }
            .rotationEffect(.degrees(tilt))
            .padding(.vertical, 6)
    }
}

/// Fixed copy only. Nothing here comes from the cards.
struct MemoryHandoff: View {
    @Binding var date: MemoryDate

    var body: some View {
        Screen(background: .peach) {
            Spacer(minLength: 4)
            Text("Pass the phone").titleStyle()
            Text("Your partner made this date for you. Sit close and look together from here.")
                .font(.body.weight(.medium)).multilineTextAlignment(.center)
            Spacer(minLength: 4)
            Illustration(.catPhone, width: 303)
            Spacer(minLength: 6)
            ActionButton("I’m ready", "arrow.right") { date.ready() }
        }
    }
}

struct MemoryGuess: View {
    @Binding var date: MemoryDate

    var body: some View {
        Screen {
            Spacer(minLength: 4)
            Text(date.question ?? "").titleStyle()
            Spacer(minLength: 4)
            Illustration(.letter, width: 250)
            Text("Share your guess, then open the answer together.").detail()
            Spacer(minLength: 4)
            ActionButton("Open it together", "envelope.open.fill") { date.reveal() }
            TextLink("Skip this memory") { date.skip() }
        }
    }
}

struct MemoryReveal: View {
    @Binding var date: MemoryDate

    var body: some View {
        if let memory = date.revealed {
            Screen {
                Spacer(minLength: 4)
                Text(memory.question).detail(.headline)
                Text(memory.answer).titleStyle()
                    .background { Highlighter().fill(Color.butter) }
                    .padding(.horizontal, 8)
                if let photo = memory.photo {
                    Polaroid(photo: photo).stamp()
                } else {
                    Illustration(.highFive, width: 260).stamp(tilt: 5)
                }
                Spacer(minLength: 4)
                ActionButton("Called it!", "heart.fill") { date.finishReveal(called: true) }
                ActionButton("Not this time", primary: false) { date.finishReveal(called: false) }
            }
        }
    }
}

struct MemoryEnding: View {
    let date: MemoryDate
    let finish: () -> Void
    let startOver: () -> Void

    private var photos: [MemoryPhoto] { Array(date.opened.compactMap(\.photo).prefix(3)) }

    var body: some View {
        Screen {
            Spacer(minLength: 4)
            if photos.isEmpty {
                Illustration(.highFive, width: 270).stamp()
            } else {
                HStack(spacing: -14) {
                    ForEach(photos.indices, id: \.self) { index in
                        Polaroid(photo: photos[index], height: 150, tilt: Double(index * 6 - 6))
                    }
                }
                .stamp()
            }
            Text("Here’s to us!").titleStyle()
            if date.opened.isEmpty {
                Text("Some stories can wait for another day.").detail()
            } else {
                Text("\(date.calledCount) of \(date.opened.count) called.").font(.headline)
                Text("Pick one memory to make again this year.").detail()
            }
            Spacer(minLength: 4)
            Text("Both choices clear these cards. Your original photos stay in Photos.").detail(.footnote)
            ActionButton("Finish and clear", "checkmark", action: finish)
            TextLink("Clear and make another", action: startOver)
        }
    }
}
