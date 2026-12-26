import Foundation
import OSLog

/// The picker owns the original. Only files in this transfer's directory are ours to remove.
public final class RecapFiles: Sendable {
    public let source: URL
    public let movie: URL
    private let directory: URL

    private static func root(in temporaryDirectory: URL) -> URL {
        temporaryDirectory.appending(path: "CalledItRecaps", directoryHint: .isDirectory)
    }

    public static func cleanUp(in temporaryDirectory: URL = .temporaryDirectory) {
        removeCopies(at: root(in: temporaryDirectory))
    }

    public init(copying original: URL, in temporaryDirectory: URL = .temporaryDirectory) throws {
        directory = Self.root(in: temporaryDirectory).appending(
            path: UUID().uuidString, directoryHint: .isDirectory)
        source = directory.appending(path: "selection.mov")
        movie = directory.appending(path: "Recap.mov")

        let manager = FileManager.default
        var attributes: [FileAttributeKey: Any] = [.posixPermissions: 0o700]
        #if os(iOS)
            attributes[.protectionKey] = FileProtectionType.complete
        #endif
        try manager.createDirectory(at: directory, withIntermediateDirectories: true, attributes: attributes)
        do {
            // Copy bytes only, leaving the original's name and extended attributes behind.
            let input = try FileHandle(forReadingFrom: original)
            defer { try? input.close() }
            attributes[.posixPermissions] = 0o600
            guard manager.createFile(atPath: source.path, contents: nil, attributes: attributes) else {
                throw CocoaError(.fileWriteUnknown)
            }
            let output = try FileHandle(forWritingTo: source)
            defer { try? output.close() }
            // FileHandle can keep each read buffer alive until the picker callback returns.
            while let chunk = try autoreleasepool(invoking: { try input.read(upToCount: 1024 * 1024) }) {
                try Task.checkCancellation()
                try output.write(contentsOf: chunk)
            }
        } catch {
            discard()
            throw error
        }
    }

    func discard() {
        Self.removeCopies(at: directory)
    }

    private static func removeCopies(at url: URL) {
        do {
            try FileManager.default.removeItem(at: url)
        } catch CocoaError.fileNoSuchFile, CocoaError.fileReadNoSuchFile {
            // Discard, deinit and the launch sweep can all clean the same transfer.
        } catch {
            Logger().error("Recap cleanup failed. The next launch will retry.")
        }
    }

    // A cancelled picker transfer may never reach the session.
    deinit { discard() }
}
