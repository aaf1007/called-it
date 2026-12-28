import Foundation
import Network
import Testing

@testable import DateGame

@Suite(.timeLimit(.minutes(1)))
@MainActor
struct NearbyRoomTests {
    let roomID = String(repeating: "a", count: 32)
    let key = String(repeating: "b", count: 32)

    private func openRoom(page: Data = Data()) async throws -> (
        NearbyRoom, URL, AsyncStream<NearbyRoom.Event>
    ) {
        let (events, observer) = AsyncStream.makeStream(of: NearbyRoom.Event.self)
        var stream = events.makeAsyncIterator()
        let room = try NearbyRoom(id: roomID, page: page, address: "127.0.0.1") { observer.yield($0) }
        room.open()
        guard case .ready(let link) = await stream.next() else {
            room.close()
            throw TestError.listenersFailed
        }
        return (room, link, events)
    }

    private func hello(key: String) -> URLSessionWebSocketTask.Message {
        .string(#"{"version":1,"role":"guest","id":"\#(roomID)","key":"\#(key)"}"#)
    }

    private func socket(at link: URL, key: String? = nil) async throws -> URLSessionWebSocketTask {
        let fragment = try #require(URLComponents(url: link, resolvingAgainstBaseURL: false)?.fragment)
        let port = try #require(fragment.components(separatedBy: "ws=").last.flatMap(Int.init))
        let url = try #require(URL(string: "ws://127.0.0.1:\(port)/rooms"))
        var request = URLRequest(url: url, timeoutInterval: 5)
        request.setValue("http://127.0.0.1:\(try #require(link.port))", forHTTPHeaderField: "Origin")
        let task = URLSession.shared.webSocketTask(with: request)
        task.resume()
        if let key {
            try await task.send(hello(key: key))
        } else {
            // Complete the transport handshake without claiming the seat yet.
            try await withCheckedThrowingContinuation { (result: CheckedContinuation<Void, any Error>) in
                task.sendPing { error in
                    if let error { result.resume(throwing: error) } else { result.resume() }
                }
            }
        }
        return task
    }

    private func read(_ socket: URLSessionWebSocketTask) async throws -> [String: Any] {
        guard case .string(let message) = try await socket.receive() else {
            throw TestError.nonText
        }
        return try #require(JSONSerialization.jsonObject(with: Data(message.utf8)) as? [String: Any])
    }

    @Test func servesGuestPageAndHeaders() async throws {
        let page = Data(repeating: 65, count: 2_700_123)
        let (room, link, _) = try await openRoom(page: page)
        defer { room.close() }
        #expect(link.fragment?.contains(roomID) == true)
        let (body, response) = try await URLSession.shared.data(from: link)
        #expect(body == page)
        #expect((response as? HTTPURLResponse)?.statusCode == 200)
        var request = URLRequest(url: link)
        request.httpMethod = "HEAD"
        let (empty, headers) = try await URLSession.shared.data(for: request)
        #expect(empty.isEmpty)
        #expect((headers as? HTTPURLResponse)?.statusCode == 200)
        #expect(headers.expectedContentLength == page.count)
        let (_, missing) = try await URLSession.shared.data(from: link.appending(path: "other"))
        #expect((missing as? HTTPURLResponse)?.statusCode == 404)
    }

    @Test(arguments: [11, 31])
    func pageTransferHasItsOwnStallTimeout(_ seconds: Int) async throws {
        let page = Data(repeating: 66, count: 2_700_123)
        let (room, link, _) = try await openRoom(page: page)
        defer { room.close() }
        let port = try #require(link.port)
        let endpoint = try #require(NWEndpoint.Port(rawValue: UInt16(port)))
        let client = NWConnection(host: "127.0.0.1", port: endpoint, using: .tcp)
        defer { client.cancel() }
        client.start(queue: .main)
        let request = "GET / HTTP/1.1\r\nHost: 127.0.0.1:\(port)\r\n\r\n"
        client.send(content: Data(request.utf8), completion: .idempotent)

        // Pause at the first response bytes, while the large body is still being sent.
        var response = Data()
        while true {
            let (bytes, done): (Data, Bool) = try await withCheckedThrowingContinuation { result in
                client.receive(minimumIncompleteLength: 1, maximumLength: 65536) { bytes, _, done, error in
                    if let error {
                        result.resume(throwing: error)
                    } else {
                        result.resume(returning: (bytes ?? Data(), done))
                    }
                }
            }
            if response.isEmpty { room.expire(at: .now + .seconds(seconds)) }
            response.append(bytes)
            if done { break }
        }
        let separator = try #require(response.range(of: Data("\r\n\r\n".utf8)))
        let body = response[separator.upperBound...]
        if seconds == 11 {
            #expect(body == page)
        } else {
            #expect(body.count < page.count)
        }
    }

    @Test func webSocketMustSendHelloWithinTenSeconds() async throws {
        let (room, link, _) = try await openRoom()
        defer { room.close() }
        let client = try await socket(at: link)
        defer { client.cancel() }
        room.expire(at: .now + .seconds(11))
        await #expect(throws: (any Error).self) { _ = try await client.receive() }
    }

    enum Departure: CaseIterable {
        case disconnect, inactivity, leave
    }

    @Test(arguments: [Departure.disconnect, .inactivity])
    func approvedSeatSurvivesLongSleep(_ departure: Departure) async throws {
        let (room, link, events) = try await openRoom()
        var stream = events.makeAsyncIterator()
        defer { room.close() }
        let first = try await socket(at: link, key: key)
        defer { first.cancel() }
        let setup = try await read(first)
        #expect(setup["t"] as? String == "ready")
        let welcome = try await read(first)
        #expect(welcome["code"] as? String == "BBBB")
        #expect(await stream.next() == .peer(code: "BBBB"))
        room.approve(code: "BBBB")
        #expect(await stream.next() == .approved)
        try await first.send(.string(#"{"t":"data","data":{"pick":1}}"#))
        #expect(await stream.next() == .data(Data(#"{"pick":1}"#.utf8)))
        room.send(Data(#"{"reveal":1}"#.utf8))
        let answer = try await read(first)
        #expect((answer["data"] as? [String: Int])?["reveal"] == 1)
        let third = try await socket(at: link, key: String(repeating: "c", count: 32))
        defer { third.cancel() }
        let refusal = try await read(third)
        #expect(refusal["t"] as? String == "ended")
        #expect(refusal["reason"] as? String == "full")
        await #expect(throws: (any Error).self) { _ = try await third.receive() }
        if departure == .inactivity {
            room.expire(at: .now + .seconds(15))
        } else {
            first.cancel(with: .goingAway, reason: nil)
        }
        #expect(await stream.next() == .left)
        room.expire(at: .now + .seconds(6 * 60))
        room.expire(at: .now + .seconds(3 * 60 * 60))

        // Even a matching four-character code cannot claim an approved seat.
        let other = try await socket(at: link, key: String(repeating: "c", count: 28) + "bbbb")
        defer { other.cancel() }
        let denied = try await read(other)
        #expect(denied["reason"] as? String == "full")
        let second = try await socket(at: link, key: key)
        defer { second.cancel() }
        #expect(await stream.next() == .peer(code: "BBBB"))
        try await second.send(.string(#"{"t":"data","data":{"pick":2}}"#))
        #expect(await stream.next() == .data(Data(#"{"pick":2}"#.utf8)))
        try await second.send(.string(#"{"t":"end"}"#))
        #expect(await stream.next() == .guestLeft)
    }

    @Test(arguments: Departure.allCases)
    func unapprovedGuestCanRescan(_ departure: Departure) async throws {
        let (room, link, events) = try await openRoom()
        var stream = events.makeAsyncIterator()
        defer { room.close() }
        let first = try await socket(at: link, key: key)
        defer { first.cancel() }
        _ = try await read(first)
        _ = try await read(first)
        #expect(await stream.next() == .peer(code: "BBBB"))
        room.approve(code: "CCCC")
        room.send(Data(#"{"private":1}"#.utf8))
        try await first.send(.string(#"{"t":"data","data":{"pick":0}}"#))
        try await first.send(.string(#"{"t":"ping"}"#))
        let reply = try await read(first)
        #expect(reply["t"] as? String == "pong")
        switch departure {
        case .leave:
            try await first.send(.string(#"{"t":"end"}"#))
        case .disconnect:
            first.cancel(with: .goingAway, reason: nil)
        case .inactivity:
            room.expire(at: .now + .seconds(15))
        }
        #expect(await stream.next() == .left)
        let second = try await socket(at: link, key: String(repeating: "c", count: 32))
        defer { second.cancel() }
        #expect(await stream.next() == .peer(code: "CCCC"))
        room.approve(code: "BBBB")
        room.approve(code: "CCCC")
        #expect(await stream.next() == .approved)
        try await second.send(.string(#"{"t":"data","data":{"pick":1}}"#))
        #expect(await stream.next() == .data(Data(#"{"pick":1}"#.utf8)))
    }

    @Test func sameKeyReplacementRetiresOldSocketWithoutLosingTheGuest() async throws {
        let (room, link, events) = try await openRoom()
        var stream = events.makeAsyncIterator()
        defer { room.close() }
        let old = try await socket(at: link, key: key)
        defer { old.cancel() }
        _ = try await read(old)
        _ = try await read(old)
        #expect(await stream.next() == .peer(code: "BBBB"))
        room.approve(code: "BBBB")
        #expect(await stream.next() == .approved)

        let current = try await socket(at: link, key: key)
        defer { current.cancel() }
        #expect(await stream.next() == .peer(code: "BBBB"))
        let retired = try await read(old)
        #expect(retired["t"] as? String == "ended")
        #expect(retired["reason"] as? String == "closed")
        await #expect(throws: (any Error).self) { _ = try await old.receive() }
        try await current.send(.string(#"{"t":"data","data":{"pick":3}}"#))
        #expect(await stream.next() == .data(Data(#"{"pick":3}"#.utf8)))
        try await current.send(.string(#"{"t":"end"}"#))
        #expect(await stream.next() == .guestLeft)
    }

    @Test func lateHelloCannotEvictANewerConnection() async throws {
        let (room, link, events) = try await openRoom()
        var stream = events.makeAsyncIterator()
        defer { room.close() }
        let slow = try await socket(at: link)
        defer { slow.cancel() }
        let current = try await socket(at: link, key: key)
        defer { current.cancel() }
        #expect(await stream.next() == .peer(code: "BBBB"))
        room.approve(code: "BBBB")
        #expect(await stream.next() == .approved)

        try await slow.send(hello(key: key))
        let response = try await read(slow)
        try #require(response["t"] as? String == "ended")
        try await current.send(.string(#"{"t":"end"}"#))
        #expect(await stream.next() == .guestLeft)
    }

    @Test func pendingGuestCannotExtendAnUnusedInvite() async throws {
        let (room, link, events) = try await openRoom()
        var stream = events.makeAsyncIterator()
        defer { room.close() }
        let guest = try await socket(at: link, key: key)
        defer { guest.cancel() }
        #expect(await stream.next() == .peer(code: "BBBB"))
        room.expire(at: .now + .seconds(2 * 60 * 60))
        #expect(await stream.next() == .ended)
    }

    @Test func closingTheHostLetsTheGuestStopReconnecting() async throws {
        let (room, link, _) = try await openRoom()
        defer { room.close() }
        let guest = try await socket(at: link, key: String(repeating: "c", count: 32))
        defer { guest.cancel() }
        _ = try await read(guest)
        _ = try await read(guest)
        room.close()
        let packet = try await read(guest)
        #expect(packet["t"] as? String == "ended")
        #expect(packet["reason"] as? String == "closed")
    }

    private enum TestError: Error {
        case listenersFailed, nonText
    }
}
