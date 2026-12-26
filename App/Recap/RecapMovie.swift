import AVFoundation
import CoreTransferable
import DateGame
import UniformTypeIdentifiers

struct RecapMovie: Transferable {
    let files: RecapFiles

    enum Failure: Error { case invalidMovie }

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(importedContentType: .movie) { received in
            // Reject long selections before allocating space for a second copy.
            _ = try await validatedAsset(at: received.file)
            try Task.checkCancellation()
            return try RecapMovie(files: RecapFiles(copying: received.file))
        }
    }

    private static func validatedAsset(at url: URL) async throws -> AVURLAsset {
        guard url.isFileURL else { throw Failure.invalidMovie }
        let asset = AVURLAsset(
            url: url,
            options: [
                AVURLAssetPreferPreciseDurationAndTimingKey: true,
                AVURLAssetReferenceRestrictionsKey: AVAssetReferenceRestrictions.forbidAll.rawValue,
            ])
        let duration = try await asset.load(.duration)
        guard RecapSession.accepts(seconds: duration.seconds),
            try await asset.load(.isPlayable)
        else { throw Failure.invalidMovie }
        return asset
    }

    func prepare() async throws {
        let source = try await Self.validatedAsset(at: files.source)
        let tracks = try await source.loadTracks(withMediaType: .video)
        let composition = AVMutableComposition()
        guard tracks.count == 1, let video = tracks.first,
            let clean = composition.addMutableTrack(
                withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)
        else { throw Failure.invalidMovie }

        // Pass through the original frames and orientation only. No sound, timed
        // metadata tracks, camera location, title or source filename go to sharing.
        let range = try await video.load(.timeRange)
        guard RecapSession.accepts(seconds: range.duration.seconds) else { throw Failure.invalidMovie }
        try clean.insertTimeRange(range, of: video, at: .zero)
        clean.preferredTransform = try await video.load(.preferredTransform)
        guard
            let export = AVAssetExportSession(asset: composition, presetName: AVAssetExportPresetPassthrough),
            export.supportedFileTypes.contains(.mov)
        else { throw Failure.invalidMovie }
        export.metadata = []
        export.metadataItemFilter = .forSharing()
        export.directoryForTemporaryFiles = files.movie.deletingLastPathComponent()
        export.outputURL = files.movie
        export.outputFileType = .mov
        try Task.checkCancellation()
        await withTaskCancellationHandler {
            await export.export()
        } onCancel: {
            export.cancelExport()
        }
        try Task.checkCancellation()
        guard export.status == .completed else { throw Failure.invalidMovie }
        let result = try await Self.validatedAsset(at: files.movie)
        let outputTracks = try await result.load(.tracks)
        guard outputTracks.count == 1, outputTracks.first?.mediaType == .video else {
            throw Failure.invalidMovie
        }
    }
}
