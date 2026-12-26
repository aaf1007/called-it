import AVFoundation
import CoreTransferable
import DateGame
import OSLog
import UniformTypeIdentifiers

struct RecapMovie: Sendable {
    let files: RecapFiles

    enum Failure: Error { case invalidMovie, tooLong, exportFailed }

    // Photos wraps thrown import errors. Carry validation failures through a successful transfer
    // so players can distinguish an overlong clip from a download or storage problem.
    struct Selection: Transferable {
        let result: Result<RecapMovie, Failure>

        init(receiving url: URL, isOriginal: Bool) async throws {
            do {
                result = .success(try await RecapMovie.receive(url, isOriginal: isOriginal))
            } catch let failure as Failure {
                result = .failure(failure)
            }
        }

        static var transferRepresentation: some TransferRepresentation {
            FileRepresentation(importedContentType: .movie) { received in
                try await Selection(receiving: received.file, isOriginal: received.isOriginalFile)
            }
        }
    }

    static func receive(_ url: URL, isOriginal: Bool) async throws -> RecapMovie {
        defer {
            if !isOriginal { discardPickerCopy(at: url) }
        }
        // Reject long selections before allocating space for a second copy.
        _ = try await video(at: url)
        try Task.checkCancellation()
        return try RecapMovie(files: RecapFiles(copying: url))
    }

    private static func discardPickerCopy(at url: URL) {
        do {
            guard try url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true else { return }
            try FileManager.default.removeItem(at: url)
        } catch CocoaError.fileReadNoSuchFile, CocoaError.fileNoSuchFile {
            // The picker reclaimed its transfer.
        } catch {
            Logger().error("Unable to remove the temporary video transfer.")
        }
    }

    private static func video(at url: URL) async throws -> (AVURLAsset, AVAssetTrack, CMTimeRange) {
        guard url.isFileURL else { throw Failure.invalidMovie }
        let asset = AVURLAsset(
            url: url,
            options: [
                AVURLAssetPreferPreciseDurationAndTimingKey: true,
                AVURLAssetReferenceRestrictionsKey: AVAssetReferenceRestrictions.forbidAll.rawValue,
            ])
        let tracks = try await asset.loadTracks(withMediaType: .video)
        guard tracks.count == 1, let video = tracks.first, try await asset.load(.isPlayable) else {
            throw Failure.invalidMovie
        }
        let range = try await video.load(.timeRange)
        let seconds = range.duration.seconds
        // Ignore audio padding and allow a rounding frame on input only.
        guard range.isValid, seconds.isFinite, seconds > 0 else { throw Failure.invalidMovie }
        guard seconds <= 15.05 else { throw Failure.tooLong }
        let limit = CMTime(seconds: 15, preferredTimescale: 600)
        return (asset, video, CMTimeRange(start: range.start, duration: min(range.duration, limit)))
    }

    func prepare() async throws {
        let (source, video, range) = try await Self.video(at: files.source)
        defer { withExtendedLifetime(source) {} }
        let composition = AVMutableComposition()
        guard
            let clean = composition.addMutableTrack(
                withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)
        else { throw Failure.invalidMovie }

        // A passthrough export keeps samples hidden by a non-keyframe trim.
        // Encode only the visible video, without audio or timed metadata tracks.
        try clean.insertTimeRange(range, of: video, at: .zero)
        guard
            let export = AVAssetExportSession(
                asset: composition, presetName: AVAssetExportPresetHighestQuality),
            export.supportedFileTypes.contains(.mov)
        else { throw Failure.exportFailed }
        // Even the highest-quality preset can silently pass through matching codecs.
        // A video composition forces a fresh sequence of displayed frames.
        export.videoComposition = try await renderedFrames(of: video, on: clean, duration: range.duration)
        export.metadata = []
        export.metadataItemFilter = .forSharing()
        export.directoryForTemporaryFiles = files.movie.deletingLastPathComponent()
        try Task.checkCancellation()
        do {
            try await export.export(to: files.movie, as: .mov)
        } catch is CancellationError {
            throw CancellationError()
        } catch {
            throw Failure.exportFailed
        }
        try Task.checkCancellation()
        try FileManager.default.setAttributes(
            [.posixPermissions: 0o600, .protectionKey: FileProtectionType.complete],
            ofItemAtPath: files.movie.path)
        let (result, _, _) = try await Self.video(at: files.movie)
        let duration = try await result.load(.duration)
        guard RecapSession.accepts(seconds: duration.seconds), try await result.load(.tracks).count == 1
        else {
            throw Failure.exportFailed
        }
    }

    private func renderedFrames(
        of video: AVAssetTrack, on track: AVCompositionTrack, duration: CMTime
    ) async throws -> AVVideoComposition {
        let (size, transform) = try await video.load(.naturalSize, .preferredTransform)
        let bounds = CGRect(origin: .zero, size: size).applying(transform)
        guard bounds.width >= 2, bounds.height >= 2 else { throw Failure.invalidMovie }
        let scale = min(1, 1920 / max(bounds.width, bounds.height))
        let orientation =
            transform
            .concatenating(CGAffineTransform(translationX: -bounds.minX, y: -bounds.minY))
            .concatenating(CGAffineTransform(scaleX: scale, y: scale))
        let layer = AVMutableVideoCompositionLayerInstruction(assetTrack: track)
        layer.setTransform(orientation, at: .zero)
        let instruction = AVMutableVideoCompositionInstruction()
        instruction.timeRange = CMTimeRange(start: .zero, duration: duration)
        instruction.layerInstructions = [layer]
        let composition = AVMutableVideoComposition()
        composition.instructions = [instruction]
        composition.frameDuration = CMTime(value: 1, timescale: 30)
        composition.renderSize = CGSize(
            width: max(2, floor(bounds.width * scale / 2) * 2),
            height: max(2, floor(bounds.height * scale / 2) * 2))
        return composition
    }
}
