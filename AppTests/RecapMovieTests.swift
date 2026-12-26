import AVFoundation
import XCTest

@testable import CalledIt
@testable import DateGame

final class RecapMovieTests: XCTestCase {
    func testTrimmedClipExportsOnlyVisibleFramesWithoutSoundOrLocation() async throws {
        let source = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "Trimmed", withExtension: "mov"))
        let temporary = URL.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: temporary) }
        let files = try RecapFiles(copying: source, in: temporary)
        let movie = RecapMovie(files: files)
        let input = try Data(contentsOf: files.source)
        XCTAssertNotNil(input.range(of: Data("PrivateFixture".utf8)))
        XCTAssertNotNil(input.range(of: Data("+00.0000+000.0000".utf8)))
        XCTAssertEqual(try storedFrames(in: input), 72)
        try await movie.prepare()

        let output = try Data(contentsOf: files.movie)
        XCTAssertNil(output.range(of: Data("PrivateFixture".utf8)))
        XCTAssertNil(output.range(of: Data("+00.0000+000.0000".utf8)))
        let asset = AVURLAsset(url: files.movie)
        let tracks = try await asset.load(.tracks)
        XCTAssertEqual(tracks.map(\.mediaType), [.video])
        let video = try XCTUnwrap(tracks.first)
        let transform = try await video.load(.preferredTransform)
        let size = try await video.load(.naturalSize).applying(transform)
        XCTAssertGreaterThan(abs(size.height), abs(size.width))
        let duration = try await asset.load(.duration)
        XCTAssertEqual(duration.seconds, 1.6, accuracy: 0.04)
        // The source has 24 frames hidden before the visible 48 by a QuickTime edit list.
        XCTAssertEqual(try storedFrames(in: output), 48)
        try checkVisibleColours(in: asset, video: video)
    }

    func testExportAndSourceAreOnlyReadableByThisUser() async throws {
        let source = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "Trimmed", withExtension: "mov"))
        let files = try RecapFiles(copying: source)
        try await RecapMovie(files: files).prepare()
        for file in [files.source, files.movie] {
            let attributes = try FileManager.default.attributesOfItem(atPath: file.path)
            XCTAssertEqual(attributes[.posixPermissions] as? Int, 0o600)
        }
    }

    func testRecapFilesHaveCompleteProtectionWhenLocked() async throws {
        #if targetEnvironment(simulator)
            let probe = URL.temporaryDirectory.appending(path: UUID().uuidString)
            defer { try? FileManager.default.removeItem(at: probe) }
            try Data([42]).write(to: probe, options: .completeFileProtection)
            let control = try FileManager.default.attributesOfItem(atPath: probe.path)
            try XCTSkipIf(
                control[.protectionKey] == nil, "Run locked-file protection checks on a real iPhone.")
        #endif
        let source = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "Trimmed", withExtension: "mov"))
        let files = try RecapFiles(copying: source)
        try await RecapMovie(files: files).prepare()
        for file in [files.source, files.movie] {
            let attributes = try FileManager.default.attributesOfItem(atPath: file.path)
            XCTAssertEqual(
                attributes[.protectionKey] as? FileProtectionType, .complete, file.lastPathComponent)
        }
    }

    func testReceivingPickerCopyDiscardsItAndLeavesTheOriginalIntact() async throws {
        let original = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "Trimmed", withExtension: "mov"))
        let copy = URL.temporaryDirectory.appending(path: UUID().uuidString + ".mov")
        try FileManager.default.copyItem(at: original, to: copy)
        let received = try await RecapMovie.receive(copy, isOriginal: false)
        XCTAssertFalse(FileManager.default.fileExists(atPath: copy.path))
        XCTAssertEqual(try Data(contentsOf: received.files.source), try Data(contentsOf: original))
        _ = try await RecapMovie.receive(original, isOriginal: true)
        XCTAssertTrue(FileManager.default.fileExists(atPath: original.path))
    }

    func testInvalidPickerTransferAlsoGetsDiscarded() async throws {
        let copy = URL.temporaryDirectory.appending(path: UUID().uuidString + ".mov")
        try Data([0]).write(to: copy)
        do {
            _ = try await RecapMovie.receive(copy, isOriginal: false)
            XCTFail("An unreadable selection cannot enter the preview.")
        } catch {
            XCTAssertFalse(FileManager.default.fileExists(atPath: copy.path))
        }
    }

    private func checkVisibleColours(in asset: AVAsset, video: AVAssetTrack) throws {
        let reader = try AVAssetReader(asset: asset)
        let output = AVAssetReaderTrackOutput(
            track: video,
            outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
        reader.add(output)
        XCTAssertTrue(reader.startReading())
        var frames = 0
        while let sample = output.copyNextSampleBuffer() {
            let buffer = try XCTUnwrap(CMSampleBufferGetImageBuffer(sample))
            CVPixelBufferLockBaseAddress(buffer, .readOnly)
            defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
            let pixel = try XCTUnwrap(CVPixelBufferGetBaseAddress(buffer)).assumingMemoryBound(to: UInt8.self)
            XCTAssertGreaterThan(pixel[1], pixel[2], "Frame \(frames) must be green instead of hidden red.")
            frames += 1
        }
        XCTAssertEqual(reader.status, .completed)
        XCTAssertEqual(frames, 48)
    }

    private func storedFrames(in data: Data) throws -> UInt32 {
        // A QuickTime stsz box stores the sample count after its flags and default sample size.
        let marker = try XCTUnwrap(data.range(of: Data("stsz".utf8)))
        let start = marker.upperBound + 8
        let count = try XCTUnwrap(data.dropFirst(start).prefix(4).count == 4 ? data[start..<start + 4] : nil)
        return count.reduce(0) { $0 << 8 | UInt32($1) }
    }
}
