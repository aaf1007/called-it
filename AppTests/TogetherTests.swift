import WebKit
import XCTest

@testable import CalledIt
@testable import DateGame

@MainActor
final class TogetherTests: XCTestCase {
    private func folder() throws -> URL {
        let directory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        addTeardownBlock { try? FileManager.default.removeItem(at: directory) }
        return directory
    }

    private func bootstrap(_ script: String) throws -> [String: Any] {
        let start = "window.calledItLaunch="
        XCTAssertTrue(script.hasPrefix(start))
        let json = Data(script.dropFirst(start.count).dropLast().utf8)
        return try XCTUnwrap(JSONSerialization.jsonObject(with: json) as? [String: Any])
    }

    func testOneLandingSpotForEveryGameAndNoMissingArtwork() throws {
        let library = GameCollection.allCases.flatMap { section in
            [section.featured].compactMap { $0 } + section.games
        }
        XCTAssertEqual(library.count, 13)
        XCTAssertEqual(Set(library), Set(TogetherGame.allCases))
        let assets = ["OurPlace", "Skyward", "Picnic", "Fireflies", "MovieNight", "SillyFive"]
        for asset in assets {
            XCTAssertNotNil(UIImage(named: asset), asset)
        }
        XCTAssertNotNil(Bundle.main.object(forInfoDictionaryKey: "NSLocalNetworkUsageDescription"))
    }

    func testGuestBundleHasAllGamesAndNoClassicOrPaidPrompts() async throws {
        let path = try XCTUnwrap(Bundle.main.url(forResource: "Together", withExtension: "html"))
        let source = try String(contentsOf: path, encoding: .utf8)
        XCTAssertTrue(source.contains("Content-Security-Policy"))
        for deck in try Episode.allCases.map(Deck.load) {
            for prompt in deck.prompts { XCTAssertFalse(source.contains(prompt.question)) }
        }
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let web = WKWebView(frame: CGRect(x: 0, y: 0, width: 375, height: 710), configuration: config)
        let helper = NavigationObserver()
        web.navigationDelegate = helper
        let installed = expectation(description: "Guest page loaded")
        helper.finished = { installed.fulfill() }
        web.loadHTMLString(source, baseURL: nil)
        await fulfillment(of: [installed], timeout: 25)
        let rendered = try await web.evaluateJavaScript(
            "Array.from(document.querySelectorAll('.game-cover strong'), e => e.textContent)")
        let titles = try XCTUnwrap(rendered as? [String])
        XCTAssertEqual(Set(titles), Set(TogetherGame.allCases.map(\.title)))
        let art = try await web.evaluateJavaScript(
            "Array.from(document.images).every(i => i.naturalWidth > 0)")
        XCTAssertEqual(art as? Bool, true)
        let failures = try await web.callAsyncJavaScript(
            """
            const failed = []
            for (const [name, url] of Object.entries(window.calledItArt)) {
                const image = new Image()
                image.src = url
                try { await image.decode() } catch { failed.push(name) }
            }
            return failed
            """, arguments: [:], contentWorld: .page)
        XCTAssertEqual(failures as? [String], [])
    }

    func testMovieImportDoesNotExposeOriginalNamesOrDeleteAnotherSelection() throws {
        let source = try XCTUnwrap(Bundle.main.url(forResource: "Together", withExtension: "html"))
        let temporary = try folder()
        var files: TogetherFiles? = try TogetherFiles(page: source, root: temporary)
        let directory = try XCTUnwrap(files?.directory)
        let original = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "TooLong", withExtension: "mov"))
        let chosen = temporary.appending(path: "Our-private-file.mov")
        let manager = FileManager.default
        try manager.copyItem(at: original, to: chosen)
        let first = try XCTUnwrap(files?.importMovie(pickerCopy: chosen))
        XCTAssertFalse(first.contains("private"))
        let firstURL = directory.appending(path: first)
        XCTAssertEqual(try Data(contentsOf: firstURL), try Data(contentsOf: original))
        try manager.copyItem(at: original, to: chosen)
        let second = try XCTUnwrap(files?.importMovie(pickerCopy: chosen))
        XCTAssertNotEqual(first, second)
        XCTAssertFalse(manager.fileExists(atPath: firstURL.path))
        files?.removeMovie(named: first)
        let secondURL = directory.appending(path: second)
        XCTAssertTrue(manager.fileExists(atPath: secondURL.path))
        files?.removeMovie(named: second)
        XCTAssertFalse(manager.fileExists(atPath: secondURL.path))
        XCTAssertThrowsError(try files?.importMovie(pickerCopy: source))
        XCTAssertTrue(manager.fileExists(atPath: source.path))
        files = nil
        XCTAssertFalse(manager.fileExists(atPath: directory.path))
    }

    func testNativeMovieNightDecodesTheLocalSelectionAndReleasesIt() async throws {
        let source = try XCTUnwrap(Bundle.main.url(forResource: "Together", withExtension: "html"))
        let temporary = try folder()
        let files = try TogetherFiles(page: source, root: temporary)
        let synthetic = try XCTUnwrap(
            Bundle(for: Self.self).url(forResource: "TooLong", withExtension: "mov"))
        let copy = temporary.appending(path: "Fixture.mov")
        try FileManager.default.copyItem(at: synthetic, to: copy)
        let name = try files.importMovie(pickerCopy: copy)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlineMediaPlayback = true
        let observer = NavigationObserver()
        let controller = config.userContentController
        controller.add(observer, name: "together")
        defer { controller.removeScriptMessageHandler(forName: "together") }
        controller.addUserScript(
            WKUserScript(
                source: "window.calledItLaunch={selected:'movie',progress:{}}",
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let web = WKWebView(frame: CGRect(x: 0, y: 0, width: 375, height: 710), configuration: config)
        let scene = try XCTUnwrap(
            UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.rootViewController = UIViewController()
        window.rootViewController?.view.addSubview(web)
        window.isHidden = false
        defer { window.isHidden = true }
        let loaded = expectation(description: "Movie Night client loaded")
        let chosen = expectation(description: "File picker requested")
        let released = expectation(description: "Movie released on leaving")
        observer.finished = { loaded.fulfill() }
        observer.onMessage = { packet in
            switch packet["t"] as? String {
            case "chooseMovie": chosen.fulfill()
            case "removeMovie":
                XCTAssertEqual(packet["name"] as? String, name)
                files.removeMovie(named: name)
                released.fulfill()
            default: break
            }
        }
        web.navigationDelegate = observer
        web.loadFileURL(files.document, allowingReadAccessTo: files.directory)
        await fulfillment(of: [loaded], timeout: 20)
        let result = try await web.evaluateJavaScript(
            """
            document.querySelector('.mode-picker .cta').click()
            document.querySelector('.movie-source button').click()
            document.querySelectorAll('input[type=file]').length
            """)
        XCTAssertEqual(result as? Int, 0)
        await fulfillment(of: [chosen], timeout: 5)
        let played = try await web.callAsyncJavaScript(
            """
            const movie = document.querySelector('video')
            window.receiveFromPhone({ t: 'movie', name })
            return await new Promise(resolve => {
                const events = []
                for (const event of ['loadedmetadata', 'error', 'play', 'pause', 'waiting', 'ended']) {
                    movie.addEventListener(event, () => events.push(event))
                }
                const cutoff = setTimeout(() => resolve(JSON.stringify({
                    events, ready: movie.readyState, network: movie.networkState, time: movie.currentTime,
                    hidden: document.hidden, duration: movie.duration, error: movie.error?.code,
                    note: document.querySelector('.movie-night').innerText
                })), 9000)
                movie.addEventListener('loadedmetadata', () => {
                    queueMicrotask(() => document.querySelector('.movie-controls .cta')?.click())
                })
                movie.addEventListener('timeupdate', () => {
                    if (movie.currentTime > .1 && !movie.paused) {
                        clearTimeout(cutoff)
                        resolve('playing')
                    }
                })
            })
            """, arguments: ["name": name], contentWorld: .page)
        XCTAssertEqual(played as? String, "playing")
        _ = try await web.evaluateJavaScript(
            """
            document.querySelector('[aria-label="Leave game"]').click()
            document.querySelector('#curtains .cta').click()
            """)
        await fulfillment(of: [released], timeout: 5)
        XCTAssertFalse(FileManager.default.fileExists(atPath: files.directory.appending(path: name).path))
    }

    func testRoomAndGameProgressRoundTripAndBadSavesDoNotReplaceProgress() throws {
        let file = try folder().appending(path: "home.json")
        let suite = "TogetherTests-" + UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        defaults.set(4, forKey: TogetherStorage.gardenKey)
        defaults.set(2, forKey: TogetherStorage.routeKey)
        var room: [String: Any] = [
            "version": 1, "night": true, "decor": ["Sofa": 2], "layout": [:],
            "players": [], "pet": ["name": "Ginger"],
        ]
        try TogetherStorage.saveRoom(room, to: file)
        let data = try Data(contentsOf: file)
        let resource = try file.resourceValues(forKeys: [.isExcludedFromBackupKey])
        XCTAssertEqual(resource.isExcludedFromBackup, true)
        room["answer"] = 3
        XCTAssertThrowsError(try TogetherStorage.saveRoom(room, to: file))
        room.removeValue(forKey: "answer")
        room["pet"] = String(repeating: "A", count: 16500)
        XCTAssertThrowsError(try TogetherStorage.saveRoom(room, to: file))
        XCTAssertEqual(data, try Data(contentsOf: file))
        let value = try bootstrap(
            TogetherStorage.launchScript(
                .init(.room), roomFile: file, relay: "http://example.test", defaults: defaults))
        XCTAssertNil(value["players"])
        XCTAssertNil(value["date"])
        XCTAssertNil(value["relay"])
        let progress = try XCTUnwrap(value["progress"] as? [String: Any])
        XCTAssertEqual((progress["lights"] as? [String: Int])?["nextGarden"], 4)
        XCTAssertEqual((progress["climb"] as? [String: Int])?["nextRoute"], 2)
        let contents = try XCTUnwrap(progress["room"] as? [String: Any])
        XCTAssertEqual((contents["pet"] as? [String: String])?["name"], "Ginger")
    }

    func testOnlineAddressIsOptionalAndRequiresATrustedHTTPSOrigin() {
        for sample in [
            "", "ws://host", "http://host", "ftp://host", "https://", "https://a:b@host",
            "https://host/a", "https://host?room=x", "https://host/#code", "https://host:0/",
            "https://host:65536/",
        ] {
            XCTAssertNil(TogetherStorage.server(sample), sample)
        }
        XCTAssertEqual(TogetherStorage.server("  https://rooms.example:8443/ ")?.port, 8443)
        XCTAssertEqual(TogetherStorage.server("https://example.test")?.host, "example.test")
        for address in ["https://Play.Example.com", "HTTPS://PLAY.Example.com:443/"] {
            let saved = TogetherStorage.server(address)
            XCTAssertEqual(saved?.scheme, "https")
            XCTAssertEqual(saved?.host, "play.example.com")
            XCTAssertNil(saved?.port)
        }
    }

    func testOnlyEarnedDecorationsCanBeDisplayedAndSaved() throws {
        let file = try folder().appending(path: "our-place.json")
        var room: [String: Any] = [
            "version": 1, "night": false, "decor": [:], "layout": [:], "players": [], "pet": NSNull(),
            "keepsakes": ["lantern", "heart"], "displayed": NSNull(),
        ]
        try TogetherStorage.saveRoom(room, to: file)
        room["displayed"] = "heart"
        try TogetherStorage.saveRoom(room, to: file)
        let saved = try Data(contentsOf: file)
        for invalid in [["star"], ["heart", "heart"], ["heart", "answer"], []] {
            room["keepsakes"] = invalid
            XCTAssertThrowsError(try TogetherStorage.saveRoom(room, to: file))
            XCTAssertEqual(try Data(contentsOf: file), saved)
        }
    }

    func testClassicBridgeLoadsOnlyChosenDeckAndRequiresPackAccessAtLaunch() async throws {
        let root = try folder()
        let client = TestStore()
        let pilot = Pilot(checkpointURL: root.appending(path: "test.json"), store: .init(client: client))
        pilot.setUp(.quick)
        pilot.names[.a] = "She said “Hi”"
        pilot.names[.b] = "Sam"
        pilot.page = .home
        pilot.setUp(.quick)
        XCTAssertEqual(pilot.name(.b), "Sam")
        pilot.inviteToDate()
        let launch = try XCTUnwrap(pilot.together)
        let value = try bootstrap(
            TogetherStorage.launchScript(
                launch, roomFile: root.appending(path: "nothing"), relay: "https://example.test"))
        XCTAssertEqual(value["players"] as? [String], ["She said “Hi”", "Sam"])
        let date = try XCTUnwrap(value["date"] as? [String: Any])
        XCTAssertEqual(date["id"] as? String, "quick")
        XCTAssertEqual((date["prompts"] as? [Any])?.count, 24)
        XCTAssertEqual(value["relay"] as? String, "https://example.test")
        pilot.together = nil
        pilot.selection = .remix
        pilot.inviteToDate()
        XCTAssertNil(pilot.together)
        XCTAssertTrue(pilot.showingPack)
        await client.update(client.verified(.dates))
        pilot.setUp(.remix)
        pilot.inviteToDate()
        XCTAssertEqual(pilot.together?.date?.id, .remix)
        pilot.together = nil
        await client.update(client.verified(.dates, signedAt: 2, revoked: true))
        pilot.inviteToDate()
        XCTAssertNil(pilot.together)
    }
}

@MainActor
private final class NavigationObserver: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
    var onMessage: (([String: Any]) -> Void)?
    func userContentController(
        _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
    ) {
        if let packet = message.body as? [String: Any] { onMessage?(packet) }
    }

    var finished: (() -> Void)?
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { finished?() }
}
