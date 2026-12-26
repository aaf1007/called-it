import AVFoundation
import Combine
import SwiftUI

struct RecapPreview: View {
    let movie: URL
    let onPlay: () -> Void
    let onEnd: () -> Void
    let onFailure: () -> Void

    @State private var surface: MovieSurface?
    @State private var playing = false
    @State private var finished = false

    var body: some View {
        ZStack {
            if let surface { SurfaceView(surface: surface) }
        }
        .frame(maxWidth: .infinity)
        .containerRelativeFrame(.vertical) { height, _ in min(740, max(290, height - 216)) }
        .background(.black)
        .clipShape(RoundedRectangle(cornerRadius: 18))
        .accessibilityElement()
        .accessibilityLabel("Private video preview, no sound")
        .onAppear {
            let screen = MovieSurface()
            screen.load(movie)
            surface = screen
        }
        .onDisappear {
            surface?.stop()
            surface = nil
        }
        if let surface, let item = surface.player.currentItem {
            ActionButton(buttonTitle, playing ? "pause.fill" : "play.fill", primary: false) {
                if playing {
                    surface.player.pause()
                } else {
                    if finished {
                        surface.player.seek(to: .zero)
                        finished = false
                    }
                    onPlay()
                    surface.player.play()
                }
            }
            .onReceive(surface.player.publisher(for: \.timeControlStatus).receive(on: DispatchQueue.main)) {
                playing = $0 != .paused
            }
            .onReceive(item.publisher(for: \.status).receive(on: DispatchQueue.main)) { status in
                if status == .failed { onFailure() }
            }
            .onReceive(
                NotificationCenter.default.publisher(
                    for: AVPlayerItem.failedToPlayToEndTimeNotification, object: item
                )
                .receive(on: DispatchQueue.main)
            ) { _ in
                onFailure()
            }
            .onReceive(
                NotificationCenter.default.publisher(
                    for: AVPlayerItem.didPlayToEndTimeNotification, object: item
                )
                .receive(on: DispatchQueue.main)
            ) { _ in
                guard surface.video.isReadyForDisplay else { return onFailure() }
                playing = false
                finished = true
                onEnd()
            }
        }
    }

    private var buttonTitle: String {
        if playing { return "Pause" }
        return finished ? "Watch again" : "Play preview"
    }
}

// A bare layer provides no system share menu, picture-in-picture or transport controls.
private final class MovieSurface: UIView {
    override class var layerClass: AnyClass { AVPlayerLayer.self }
    var video: AVPlayerLayer { layer as! AVPlayerLayer }
    let player = AVPlayer()

    func load(_ url: URL) {
        player.isMuted = true
        player.allowsExternalPlayback = false
        player.audiovisualBackgroundPlaybackPolicy = .pauses
        video.player = player
        player.replaceCurrentItem(with: AVPlayerItem(url: url))
    }

    func stop() {
        player.pause()
        video.player = nil
        player.replaceCurrentItem(with: nil)
    }
}

private struct SurfaceView: UIViewRepresentable {
    let surface: MovieSurface
    func makeUIView(context: Context) -> MovieSurface { surface }
    func updateUIView(_ view: MovieSurface, context: Context) {}
}
