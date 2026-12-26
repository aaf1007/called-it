import CoreGraphics
import Foundation
import ImageIO
import Testing
import UniformTypeIdentifiers

@testable import DateGame

private func withPhotoFile<Result>(_ data: Data, _ body: (URL) throws -> Result) throws -> Result {
    let url = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    try data.write(to: url)
    defer { try? FileManager.default.removeItem(at: url) }
    return try body(url)
}

private func encodedPhoto(width: Int, height: Int, orientation: Int = 1) throws -> Data {
    let context = try #require(
        CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue))
    let data = NSMutableData()
    let destination = try #require(
        CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil))
    CGImageDestinationAddImage(
        destination, try #require(context.makeImage()),
        [kCGImagePropertyOrientation: orientation] as CFDictionary)
    #expect(CGImageDestinationFinalize(destination))
    return data as Data
}

@Test func largePhotoIsDownsampled() throws {
    let photo = try withPhotoFile(encodedPhoto(width: 4_000, height: 3_000), MemoryPhoto.init(contentsOf:))
    #expect(photo.image.width == MemoryPhoto.longestEdge)
    #expect(photo.image.height == MemoryPhoto.longestEdge * 3 / 4)
}

@Test func smallPhotoIsNotEnlarged() throws {
    let photo = try withPhotoFile(encodedPhoto(width: 40, height: 30), MemoryPhoto.init(contentsOf:))
    #expect(photo.image.width == 40 && photo.image.height == 30)
}

@Test func sidewaysPhotoIsTurnedUpright() throws {
    let data = try encodedPhoto(width: 400, height: 300, orientation: 6)
    let photo = try withPhotoFile(data, MemoryPhoto.init(contentsOf:))
    #expect(photo.image.width == 300 && photo.image.height == 400)
}

@Test func unreadablePhotoIsRejected() throws {
    #expect(throws: MemoryPhotoError.unreadable) {
        try withPhotoFile(Data("not a photo".utf8), MemoryPhoto.init(contentsOf:))
    }
}

@Test func missingPhotoIsRejected() {
    #expect(throws: MemoryPhotoError.unreadable) {
        try MemoryPhoto(contentsOf: URL(filePath: "/missing-photo"))
    }
}

@Test func oversizedFileIsRejectedBeforeDecoding() throws {
    #expect(throws: MemoryPhotoError.tooLarge) {
        try withPhotoFile(Data(count: MemoryPhoto.byteLimit + 1), MemoryPhoto.init(contentsOf:))
    }
}

@Test func enormousCanvasIsRejectedBeforeDecoding() throws {
    let data = try encodedPhoto(width: 12_500, height: 8_200)
    #expect(data.count < MemoryPhoto.byteLimit)
    #expect(throws: MemoryPhotoError.tooLarge) {
        try withPhotoFile(data, MemoryPhoto.init(contentsOf:))
    }
}

@Test(arguments: [true, false])
func onlyTemporaryCopiesAreDeleted(isOriginal: Bool) throws {
    try withPhotoFile(encodedPhoto(width: 40, height: 30)) { file in
        _ = try MemoryPhoto(receiving: file, isOriginal: isOriginal)
        #expect(FileManager.default.fileExists(atPath: file.path) == isOriginal)
    }
}

@Test func unreadableTemporaryCopyIsStillDeleted() throws {
    try withPhotoFile(Data("not a photo".utf8)) { file in
        #expect(throws: MemoryPhotoError.unreadable) { try MemoryPhoto(receiving: file, isOriginal: false) }
        #expect(!FileManager.default.fileExists(atPath: file.path))
    }
}
