import XCTest

@testable import CalledIt

@MainActor
final class SnoodleStorageTests: XCTestCase {
    func testOnlyConfiguredOriginsCanIssueAnInvite() throws {
        let first = SnoodleSite(configured: "HTTPS://Play.Example.COM:443/")
        let key = String(repeating: "r", count: 43)
        XCTAssertEqual(try first.invitation(key).absoluteString, "https://play.example.com/invite#" + key)
        XCTAssertEqual(SnoodleSite(configured: "play.example.com").origin, first.origin)
        for value in [
            "http://example.com", "file:///tmp/server", "https://user@example.com",
            "https://example.com/invite", "https://example.com?next=other", "https://test.co/#",
            "https://example.com:0", "https://example.com:65536", "https:///bad", " ",
        ] {
            #if DEBUG && targetEnvironment(simulator)
                if value == " " { continue }
            #endif
            XCTAssertNil(SnoodleSite(configured: value).origin, value)
        }
        for invalid in [key + "A", String(key.dropFirst()), "?" + String(key.dropFirst()), key + "/"] {
            XCTAssertThrowsError(try first.invitation(invalid))
        }
    }

    func testInvalidSaveWillNotReplaceWorkingFile() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = SnoodleFiles(base: folder)
        let empty = try await store.read()
        XCTAssertNil(empty)
        let initial = #"{"draft":{"name":"Sam ☀️"},"preferences":{}}"#
        try await store.save(initial)
        do {
            try await store.save("{}")
            XCTFail("A partial save was accepted")
        } catch SnoodleError.invalidRequest {}
        let loaded = try await SnoodleFiles(base: folder).read()
        XCTAssertEqual(loaded, initial)
        let directory = folder.appending(path: "Snoodle")
        let values = try directory.resourceValues(forKeys: [.isExcludedFromBackupKey])
        XCTAssertEqual(values.isExcludedFromBackup, true)
    }

    func testHomeIsProtectedWhilePhoneIsLocked() async throws {
        #if targetEnvironment(simulator)
            throw XCTSkip("Only a physical iPhone reports file protection classes.")
        #else
            let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
            defer { try? FileManager.default.removeItem(at: folder) }
            try await SnoodleFiles(base: folder).save(#"{"draft":{},"preferences":{}}"#)
            let attributes = try FileManager.default.attributesOfItem(
                atPath: folder.appending(path: "Snoodle/home.json").path)
            XCTAssertEqual(attributes[.protectionKey] as? FileProtectionType, .complete)
        #endif
    }

    func testKeychainSeparatesOriginsAndReplacesARevokedSignIn() throws {
        let service = "SnoodleTests." + UUID().uuidString
        let a = SnoodleCredential(
            site: try XCTUnwrap(URL(string: "https://a.example.test")), service: service)
        let b = SnoodleCredential(
            site: try XCTUnwrap(URL(string: "https://b.example.test")), service: service)
        defer { try? a.remove() }
        try a.store(String(repeating: "f", count: 43))
        XCTAssertNil(try b.read())
        let next = String(repeating: "g", count: 43)
        try a.store(next)
        XCTAssertEqual(try a.read(), next)
        try a.remove()
        XCTAssertNil(try a.read())
    }
}
