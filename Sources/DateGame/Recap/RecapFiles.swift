import Foundation

/// The picker owns the original. Only files in this transfer's directory are ours to remove.
public final class RecapFiles: Sendable {
    public let source: URL
    public let movie: URL
    private let directory: URL

    private static func root(in temporaryDirectory: URL) -> URL {
        temporaryDirectory.appending(path: "CalledItRecaps", directoryHint: .isDirectory)
    }

    public static func cleanUp(in temporaryDirectory: URL = .temporaryDirectory) {
        try? FileManager.default.removeItem(at: root(in: temporaryDirectory))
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
            guard manager.createFile(atPath: source.path, contents: nil) else {
                throw CocoaError(.fileWriteUnknown)
            }
            let output = try FileHandle(forWritingTo: source)
            defer { try? output.close() }
            while let chunk = try input.read(upToCount: 1024 * 1024) {
                try Task.checkCancellation()
                try output.write(contentsOf: chunk)
            }
        } catch {
            discard()
            throw error
        }
    }

    func discard() {
        try? FileManager.default.removeItem(at: directory)
    }

    // A cancelled picker transfer may never reach the session.
    deinit { discard() }
}
