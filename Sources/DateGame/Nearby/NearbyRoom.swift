import Darwin
import Foundation
import Network

/// Hosts a guest page on the selected Wi-Fi interface. Native WebSocket framing and HTTP
/// have separate ephemeral ports so no request needs to be upgraded by hand.
@MainActor
public final class NearbyRoom {
    public enum Event: Sendable, Equatable {
        case ready(URL)
        case peer(code: String)
        case approved
        case data(Data)
        case left
        case guestLeft
        case ended
        case unavailable
    }

    public enum RoomError: Error { case noWiFi, invalidID }

    private struct Client {
        let connection: NWConnection
        let acceptedAt = ContinuousClock.now
        // A nil deadline marks a retiring socket. It still occupies a slot but can't send us input.
        var deadline: ContinuousClock.Instant?
        private var windowStart: ContinuousClock.Instant
        private var messages = 0

        init(connection: NWConnection) {
            self.connection = connection
            deadline = acceptedAt + .seconds(10)
            windowStart = acceptedAt
        }

        mutating func allowFrame() -> Bool {
            let now = ContinuousClock.now
            if windowStart.duration(to: now) >= .seconds(1) {
                windowStart = now
                messages = 0
            }
            messages += 1
            return messages <= 150
        }
    }

    private static let guestTimeout = Duration.seconds(14)
    private let id: String
    private let page: Data
    private let address: String
    private let http: NWListener
    private let channel: NWListener
    private let notify: @MainActor (Event) -> Void
    private var connections: [ObjectIdentifier: Client] = [:]
    private var guest: NWConnection?
    private var seatKey: String?
    private var approved = false
    private var openedAt: ContinuousClock.Instant?
    private var active = false
    private var invited = false
    private var outgoingBytes = 0
    private var watchdog: Task<Void, Never>?

    public convenience init(id: String, page: Data, notify: @escaping @MainActor (Event) -> Void) throws {
        guard let address = Self.wifiAddress() else { throw RoomError.noWiFi }
        try self.init(id: id, page: page, address: address, notify: notify)
    }

    init(id: String, page: Data, address: String, notify: @escaping @MainActor (Event) -> Void) throws {
        guard Self.isKey(id) else { throw RoomError.invalidID }
        self.id = id
        self.page = page
        self.address = address
        self.notify = notify

        let web = NWParameters.tcp
        web.requiredLocalEndpoint = .hostPort(host: .init(address), port: .any)
        http = try NWListener(using: web)

        let tcp = NWProtocolTCP.Options()
        tcp.noDelay = true
        let socket = NWParameters(tls: nil, tcp: tcp)
        let options = NWProtocolWebSocket.Options()
        options.autoReplyPing = true
        options.maximumMessageSize = 4096
        socket.defaultProtocolStack.applicationProtocols.insert(options, at: 0)
        socket.requiredLocalEndpoint = .hostPort(host: .init(address), port: .any)
        channel = try NWListener(using: socket)
    }

    public func open() {
        guard openedAt == nil else { return }
        openedAt = .now
        active = true
        for listener in [http, channel] {
            let isChannel = listener === channel
            listener.newConnectionHandler = { [weak self] connection in
                MainActor.assumeIsolated {
                    guard let self, self.active else {
                        connection.cancel()
                        return
                    }
                    self.accept(connection, socket: isChannel)
                }
            }
            listener.stateUpdateHandler = { [weak self] state in
                MainActor.assumeIsolated {
                    guard let self, self.active else { return }
                    switch state {
                    case .failed: self.finish(.unavailable)
                    case .ready: self.invite()
                    default: break
                    }
                }
            }
            listener.start(queue: .main)
        }
        watchdog = Task { [weak self] in
            while !Task.isCancelled {
                let nextCheck = ContinuousClock.now + .seconds(3)
                let deadline = self?.connections.values.compactMap(\.deadline).min() ?? nextCheck
                do { try await Task.sleep(until: min(nextCheck, deadline), clock: .continuous) } catch {
                    return
                }
                guard let self, self.active else { return }
                self.expire()
            }
        }
    }

    func expire(at now: ContinuousClock.Instant = .now) {
        guard active, let openedAt else { return }
        let elapsed = openedAt.duration(to: now)
        if !invited && elapsed > .seconds(10) {
            finish(.unavailable)
            return
        }
        if !approved && elapsed >= .seconds(7200) {
            finish(.ended)
            return
        }
        // Only the socket times out after approval. The host keeps the seat until either player ends play.
        for client in connections.values {
            if let deadline = client.deadline, now >= deadline { drop(client.connection) }
        }
    }

    private func invite() {
        // A listener can report port zero while its sibling is already accepting connections.
        guard !invited, let httpPort = http.port, httpPort != .any, let wsPort = channel.port, wsPort != .any,
            let url = URL(string: "http://\(address):\(httpPort.rawValue)/#room=\(id)&ws=\(wsPort.rawValue)")
        else { return }
        invited = true
        notify(.ready(url))
    }

    public func close() {
        guard active else { return }
        active = false
        watchdog?.cancel()
        watchdog = nil
        http.cancel()
        channel.cancel()
        if let guest {
            connections[ObjectIdentifier(guest)] = nil
            retire(guest, reason: .closed)
        }
        guest = nil
        seatKey = nil
        approved = false
        for client in connections.values { client.connection.cancel() }
        connections.removeAll()
    }

    private enum Departure: String { case closed, full }

    // Tell the browser when retrying would be pointless. A plain TCP close is also
    // what the guest sees when Wi-Fi drops, so it would otherwise keep reconnecting.
    private func retire(_ connection: NWConnection, reason: Departure) {
        connections[ObjectIdentifier(connection)]?.deadline = nil
        let metadata = NWProtocolWebSocket.Metadata(opcode: .text)
        let context = NWConnection.ContentContext(identifier: "depart", metadata: [metadata])
        let frame = Data(#"{"t":"ended","reason":"\#(reason.rawValue)"}"#.utf8)
        connection.send(
            content: frame, contentContext: context, isComplete: true,
            completion: .contentProcessed { _ in connection.cancel() })
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak connection] in connection?.cancel() }
    }

    private func finish(_ result: Event) {
        close()
        notify(result)
    }

    private func accept(_ connection: NWConnection, socket: Bool) {
        expire()
        guard active, connections.count < 10 else {
            connection.cancel()
            return
        }
        connections[ObjectIdentifier(connection)] = Client(connection: connection)
        connection.stateUpdateHandler = { [weak self, weak connection] state in
            MainActor.assumeIsolated {
                guard let connection else { return }
                switch state {
                case .failed, .cancelled: self?.drop(connection)
                default: break
                }
            }
        }
        connection.start(queue: .main)
        if socket { listen(connection) } else { receiveHTTP(connection) }
    }

    private func isLive(_ connection: NWConnection) -> Bool {
        guard let deadline = connections[ObjectIdentifier(connection)]?.deadline else { return false }
        // A callback can arrive between watchdog ticks, especially when the phone wakes.
        guard .now < deadline else {
            drop(connection)
            return false
        }
        return true
    }

    private func drop(_ connection: NWConnection) {
        guard connections.removeValue(forKey: ObjectIdentifier(connection)) != nil else { return }
        connection.cancel()
        if guest === connection {
            guest = nil
            if !approved { seatKey = nil }
            notify(.left)
        }
    }

    private func receiveHTTP(_ connection: NWConnection, prefix: Data = Data()) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 8192) {
            [weak self, weak connection] data, _, done, error in
            MainActor.assumeIsolated {
                guard let self, let connection, self.isLive(connection) else { return }
                guard let data, !data.isEmpty, prefix.count + data.count <= 16384, error == nil
                else {
                    self.drop(connection)
                    return
                }
                let input = prefix + data
                guard input.range(of: Data("\r\n\r\n".utf8)) != nil else {
                    if done { self.drop(connection) } else { self.receiveHTTP(connection, prefix: input) }
                    return
                }
                let request = String(decoding: input, as: UTF8.self).components(separatedBy: "\r\n")
                let method = request.first?.components(separatedBy: " ")
                let host = self.address + ":" + String(self.http.port?.rawValue ?? 0)
                let allowed =
                    method?.count == 3 && method?[1] == "/"
                    && (method?[0] == "GET" || method?[0] == "HEAD")
                    && request.contains { $0.lowercased() == "host: " + host }
                let body = allowed ? self.page : Data()
                let status = allowed ? "200 OK" : "404 Not Found"
                let headers = [
                    "HTTP/1.1 " + status, "Content-Type: text/html; charset=utf-8", "Cache-Control: no-store",
                    "X-Content-Type-Options: nosniff", "Referrer-Policy: no-referrer",
                    "X-Frame-Options: DENY",
                    "Content-Length: \(body.count)", "Connection: close", "", "",
                ].joined(separator: "\r\n")
                self.sendHTTP(
                    Data(headers.utf8), then: method?[0] == "HEAD" ? Data() : body, over: connection)
            }
        }
    }

    // Keep only one chunk in flight and renew the stall timeout as the page drains to TCP.
    private func sendHTTP(_ chunk: Data, then remaining: Data, over connection: NWConnection) {
        connections[ObjectIdentifier(connection)]?.deadline = .now + .seconds(30)
        connection.send(
            content: chunk, contentContext: remaining.isEmpty ? .finalMessage : .defaultMessage,
            isComplete: true,
            completion: .contentProcessed { [weak self, weak connection] error in
                MainActor.assumeIsolated {
                    guard let self, let connection, self.isLive(connection) else { return }
                    guard error == nil, !remaining.isEmpty else {
                        self.drop(connection)
                        return
                    }
                    let next = remaining.prefix(64 * 1024)
                    self.sendHTTP(next, then: remaining.dropFirst(next.count), over: connection)
                }
            })
    }

    private func listen(_ connection: NWConnection) {
        connection.receiveMessage { [weak self, weak connection] content, context, _, error in
            MainActor.assumeIsolated {
                guard let self, let connection, self.isLive(connection) else { return }
                guard error == nil, self.connections[ObjectIdentifier(connection)]?.allowFrame() == true,
                    let metadata = context?.protocolMetadata(definition: NWProtocolWebSocket.definition)
                        as? NWProtocolWebSocket.Metadata
                else {
                    self.drop(connection)
                    return
                }
                // Network responds to control pings. They don't count as a hello or an app heartbeat.
                if metadata.opcode == .ping || metadata.opcode == .pong {
                    self.listen(connection)
                    return
                }
                guard metadata.opcode == .text, let data = content, data.count <= 4096,
                    let packet = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
                else {
                    self.drop(connection)
                    return
                }
                if self.guest === connection {
                    self.receive(packet, from: connection)
                } else {
                    self.admit(packet, from: connection)
                }
                if self.active && self.guest === connection { self.listen(connection) }
            }
        }
    }

    private static func isKey(_ value: String) -> Bool {
        value.utf8.count == 32 && value.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }
    }

    private func admit(_ hello: [String: Any], from connection: NWConnection) {
        guard hello["role"] as? String == "guest", hello["version"] as? Int == 1,
            hello["id"] as? String == id, let key = hello["key"] as? String,
            Self.isKey(key), key != id
        else {
            drop(connection)
            return
        }
        guard seatKey == nil || seatKey == key else {
            retire(connection, reason: .full)
            return
        }
        if let previous = guest {
            // Overlapping reconnects can deliver their hellos out of order. Keep the newer
            // socket and stop the other's retry loop without announcing a departure.
            guard let current = connections[ObjectIdentifier(previous)],
                let incoming = connections[ObjectIdentifier(connection)],
                current.acceptedAt < incoming.acceptedAt
            else {
                retire(connection, reason: .closed)
                return
            }
            retire(previous, reason: .closed)
        }
        guest = connection
        seatKey = key
        connections[ObjectIdentifier(connection)]?.deadline = .now + Self.guestTimeout
        outgoingBytes = 0
        let code = key.suffix(4).uppercased()
        write(Data(#"{"t":"ready"}"#.utf8))
        write(Data(#"{"t":"peer","code":"\#(code)"}"#.utf8))
        notify(.peer(code: code))
    }

    private func receive(_ packet: [String: Any], from connection: NWConnection) {
        connections[ObjectIdentifier(connection)]?.deadline = .now + Self.guestTimeout
        switch packet["t"] as? String {
        case "data":
            guard approved, let value = packet["data"] as? [String: Any],
                let encoded = try? JSONSerialization.data(withJSONObject: value)
            else { return }
            notify(.data(encoded))
        case "end":
            if approved { finish(.guestLeft) } else { drop(connection) }
        case "ping": write(Data(#"{"t":"pong"}"#.utf8))
        default: return
        }
    }

    public func approve(code: String) {
        guard !approved else { return }
        expire()
        guard active, guest != nil, seatKey?.suffix(4).uppercased() == code else { return }
        approved = true
        notify(.approved)
    }

    public func send(_ data: Data) {
        guard approved, data.count < 96 * 1024 else { return }
        write(Data(#"{"t":"data","data":"#.utf8) + data + Data("}".utf8))
    }

    private func write(_ frame: Data) {
        guard let guest else { return }
        guard outgoingBytes + frame.count <= 512 * 1024 else {
            drop(guest)
            return
        }
        let metadata = NWProtocolWebSocket.Metadata(opcode: .text)
        let context = NWConnection.ContentContext(identifier: "room", metadata: [metadata])
        outgoingBytes += frame.count
        guest.send(
            content: frame, contentContext: context, isComplete: true,
            completion: .contentProcessed { [weak self, weak guest] error in
                MainActor.assumeIsolated {
                    guard let self, let guest, self.guest === guest else { return }
                    self.outgoingBytes -= frame.count
                    if error != nil { self.drop(guest) }
                }
            })
    }

    private static func wifiAddress() -> String? {
        var first: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&first) == 0, let first else { return nil }
        defer { freeifaddrs(first) }
        var candidate: String?
        for cursor in sequence(first: first, next: { $0.pointee.ifa_next }) {
            let entry = cursor.pointee
            let name = String(cString: entry.ifa_name)
            guard name.hasPrefix("en"), let address = entry.ifa_addr,
                address.pointee.sa_family == AF_INET,
                (entry.ifa_flags & UInt32(IFF_UP | IFF_RUNNING)) == UInt32(IFF_UP | IFF_RUNNING)
            else { continue }
            var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard
                getnameinfo(
                    address, socklen_t(address.pointee.sa_len), &host, socklen_t(host.count),
                    nil, 0, NI_NUMERICHOST) == 0
            else { continue }
            let ip = String(
                decoding: host.prefix(while: { $0 != 0 }).map(UInt8.init(bitPattern:)), as: UTF8.self)
            if name == "en0" { return ip }
            candidate = ip
        }
        return candidate
    }
}
