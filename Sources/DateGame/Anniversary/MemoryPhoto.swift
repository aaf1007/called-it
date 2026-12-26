import CoreGraphics
import CoreTransferable
import Foundation
import ImageIO

public enum MemoryPhotoError: Error {
    case unreadable, tooLarge, cleanupFailed
}

/// A screen-sized copy of one chosen photo, kept in memory without its location or camera details.
public struct MemoryPhoto: Sendable {
    static let longestEdge = 1_200
    static let byteLimit = 80_000_000
    static let pixelLimit = 100_000_000

    public let image: CGImage

    init(image: CGImage) { self.image = image }

    init(contentsOf url: URL) throws {
        guard let bytes = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize else {
            throw MemoryPhotoError.unreadable
        }
        guard bytes <= Self.byteLimit else { throw MemoryPhotoError.tooLarge }

        // Read the dimensions first so an enormous canvas is never decoded.
        let uncached = [kCGImageSourceShouldCache: false] as CFDictionary
        guard let source = CGImageSourceCreateWithURL(url as CFURL, uncached),
            let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, uncached) as? [CFString: Any],
            let width = properties[kCGImagePropertyPixelWidth] as? Int,
            let height = properties[kCGImagePropertyPixelHeight] as? Int
        else { throw MemoryPhotoError.unreadable }
        let (pixels, overflow) = width.multipliedReportingOverflow(by: height)
        guard !overflow, pixels <= Self.pixelLimit else { throw MemoryPhotoError.tooLarge }

        let options =
            [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceShouldCacheImmediately: true,
                kCGImageSourceThumbnailMaxPixelSize: Self.longestEdge,
            ] as CFDictionary
        guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options) else {
            throw MemoryPhotoError.unreadable
        }
        self.image = image
    }

    /// Reads a transferred photo without leaving its temporary copy behind.
    init(receiving file: URL, isOriginal: Bool) throws {
        let decoded = Result { try MemoryPhoto(contentsOf: file) }
        if !isOriginal {
            do {
                guard try file.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true else {
                    throw MemoryPhotoError.unreadable
                }
                try FileManager.default.removeItem(at: file)
            } catch CocoaError.fileNoSuchFile, CocoaError.fileReadNoSuchFile {
                // A provider may already have reclaimed its temporary file.
            } catch {
                throw MemoryPhotoError.cleanupFailed
            }
        }
        self = try decoded.get()
    }
}

extension MemoryPhoto: Transferable {
    public static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(importedContentType: .image) { received in
            try MemoryPhoto(receiving: received.file, isOriginal: received.isOriginalFile)
        }
    }
}
