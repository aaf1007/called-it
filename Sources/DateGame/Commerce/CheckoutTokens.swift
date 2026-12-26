import Foundation

/// Correlates an interrupted order with StoreKit's eventual approval. Tokens cannot confer access.
struct CheckoutTokens {
    struct Order: Codable {
        let token: UUID
        let started: Date
    }

    private var tokens: [StoreProduct: Order] = [:]
    private let directory: URL?
    private var file: URL? { directory?.appending(path: "orders.json") }

    init(directory: URL?) {
        self.directory = directory
        if let file, let data = try? Data(contentsOf: file),
            let stored = try? JSONDecoder().decode([StoreProduct: Order].self, from: data)
        {
            tokens = stored
        }
    }

    func start(of product: StoreProduct) -> Date? { tokens[product]?.started }

    subscript(product: StoreProduct) -> UUID? { tokens[product]?.token }

    // Only a new tap updates the consent boundary. A delayed approval keeps its original start.
    mutating func begin(_ product: StoreProduct) -> UUID {
        let token = tokens[product]?.token ?? UUID()
        tokens[product] = Order(token: token, started: Date())
        // If storage is full, verification still works and correlation lasts for this launch.
        try? persist()
        return token
    }

    mutating func clear(_ product: StoreProduct) {
        guard tokens.removeValue(forKey: product) != nil else { return }
        try? persist()
    }

    private func persist() throws {
        guard var directory, let file else { return }
        if tokens.isEmpty {
            try FileManager.default.removeItem(at: file)
            return
        }
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        var attributes = URLResourceValues()
        attributes.isExcludedFromBackup = true
        try directory.setResourceValues(attributes)
        try JSONEncoder().encode(tokens).write(
            to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}
