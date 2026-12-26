import AVFoundation
import Testing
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
        try await checkVisibleColours(in: asset)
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

    func testLongClipReturnsATrimRequestThroughThePickerInsteadOfATransferFailure() async throws {
        let input = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "TooLong", withExtension: "mov"))
        let copy = URL.temporaryDirectory.appending(path: UUID().uuidString + ".mov")
        try FileManager.default.copyItem(at: input, to: copy)
        let selection = try await RecapMovie.Selection(receiving: copy, isOriginal: false)
        guard case .failure(.tooLong) = selection.result else {
            return XCTFail("A 17-second selection should ask for a shorter trim.")
        }
        XCTAssertFalse(FileManager.default.fileExists(atPath: copy.path))
        XCTAssertTrue(FileManager.default.fileExists(atPath: input.path))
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

    private func checkVisibleColours(in asset: AVAsset) async throws {
        let frames = AVAssetImageGenerator(asset: asset)
        frames.requestedTimeToleranceBefore = .zero
        frames.requestedTimeToleranceAfter = .zero
        let times = (0..<48).map { CMTime(value: Int64($0), timescale: 30) }
        let context = try XCTUnwrap(
            CGContext(
                data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        )
        let pixel = try XCTUnwrap(context.data).assumingMemoryBound(to: UInt8.self)
        var decoded = 0
        for await frame in frames.images(for: times) {
            let image = try frame.image
            XCTAssertEqual(try frame.actualTime, frame.requestedTime)
            let patch = try XCTUnwrap(image.cropping(to: CGRect(x: 0, y: 0, width: 4, height: 4)))
            context.draw(patch, in: CGRect(x: 0, y: 0, width: 1, height: 1))
            XCTAssertGreaterThan(pixel[1], pixel[0], "Frame \(decoded) contains hidden red.")
            decoded += 1
        }
        XCTAssertEqual(decoded, times.count)
    }

    private func storedFrames(in data: Data) throws -> UInt32 {
        // A QuickTime stsz box stores the sample count after its flags and default sample size.
        let marker = try XCTUnwrap(data.range(of: Data("stsz".utf8)))
        let start = marker.upperBound + 8
        let count = try XCTUnwrap(data.dropFirst(start).prefix(4).count == 4 ? data[start..<start + 4] : nil)
        return count.reduce(0) { $0 << 8 | UInt32($1) }
    }
}
@Suite(.serialized)
struct RecapOrientationTests {
    @Test(arguments: [(0, 0.20, 0.25), (90, 0.25, 0.80), (180, 0.80, 0.75), (270, 0.75, 0.20)])
    func honoursTheCameraRotationAndTrimsTheExtraFrame(degrees: Int, x: Double, y: Double) async throws {
        let bundle = Bundle(for: RecapMovieTests.self)
        let source = try #require(bundle.url(forResource: "Turn\(degrees)", withExtension: "mov"))
        let files = try RecapFiles(copying: source)
        let original = try await AVURLAsset(url: files.source).load(.duration)
        #expect(original.seconds > 15)
        try await RecapMovie(files: files).prepare()

        let movie = AVURLAsset(url: files.movie)
        let duration = try await movie.load(.duration)
        #expect(duration == CMTime(seconds: 15, preferredTimescale: 600))
        let generator = AVAssetImageGenerator(asset: movie)
        generator.appliesPreferredTrackTransform = true
        let (frame, _) = try await generator.image(at: .zero)
        #expect((frame.height > frame.width) == (degrees % 180 == 90))
        // An off-centre white mark must land in the correct corner on screen.
        #expect(try isWhite(frame, x: x, y: y))
        #expect(try !isWhite(frame, x: 1 - x, y: y))
        #expect(try !isWhite(frame, x: x, y: 1 - y))
    }

    private func isWhite(_ frame: CGImage, x: Double, y: Double) throws -> Bool {
        let corner = CGRect(x: x * Double(frame.width), y: y * Double(frame.height), width: 1, height: 1)
        let pixel = try #require(frame.cropping(to: corner))
        let context = try #require(
            CGContext(
                data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 1,
                space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue))
        context.draw(pixel, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        return try #require(context.data).load(as: UInt8.self) > 200
    }
}
