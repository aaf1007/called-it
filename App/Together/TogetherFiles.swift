import Foundation
import UniformTypeIdentifiers

/// WebKit may read only this session's bundled client and its one local playback copy.
/// The data served to a guest comes directly from the app bundle.
final class TogetherFiles {
    private static let root = URL.temporaryDirectory.appending(
        path: "CalledItMovieNight", directoryHint: .isDirectory)
    let directory: URL
    let document: URL
    private var movie: URL?

    init(page: URL, root: URL = TogetherFiles.root) throws {
        directory = root.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        document = directory.appending(path: "Together.html")
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        do {
            try FileManager.default.copyItem(at: page, to: document)
        } catch {
            try? FileManager.default.removeItem(at: directory)
            throw error
        }
    }

    deinit { try? FileManager.default.removeItem(at: directory) }

    /// The document picker is in import mode. Consume only its disposable copy.
    func importMovie(pickerCopy copy: URL) throws -> String {
        let manager = FileManager.default
        let ext = copy.pathExtension.lowercased()
        guard let type = UTType(filenameExtension: ext), type.conforms(to: .movie),
            let suffix = type.preferredFilenameExtension,
            try copy.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true
        else { throw CocoaError(.fileReadUnsupportedScheme) }
        let target = directory.appending(path: UUID().uuidString).appendingPathExtension(suffix)
        try manager.moveItem(at: copy, to: target)
        do {
            try manager.setAttributes(
                [.protectionKey: FileProtectionType.complete], ofItemAtPath: target.path)
        } catch {
            try? manager.removeItem(at: target)
            throw error
        }
        if let movie { try? manager.removeItem(at: movie) }
        movie = target
        return target.lastPathComponent
    }

    func removeMovie(named name: String) {
        guard let movie, movie.lastPathComponent == name else { return }
        try? FileManager.default.removeItem(at: movie)
        self.movie = nil
    }

    static func cleanUp() {
        // A process killed during playback cannot run its normal teardown.
        try? FileManager.default.removeItem(at: root)
    }
}
