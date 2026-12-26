import Foundation

/// Correlates an interrupted order with StoreKit's eventual approval. Tokens cannot confer access.
struct CheckoutTokens {
    private var tokens: [StoreProduct: UUID] = [:]
    private let directory: URL?
    private var file: URL? { directory?.appending(path: "orders.json") }

    init(directory: URL?) {
        self.directory = directory
        if let file, let data = try? Data(contentsOf: file),
            let stored = try? JSONDecoder().decode([StoreProduct: UUID].self, from: data)
        {
            tokens = stored
        }
    }

    subscript(product: StoreProduct) -> UUID? {
        get { tokens[product] }
        set {
            guard tokens[product] != newValue else { return }
            tokens[product] = newValue
            // If storage is full, verification still works and correlation lasts for this launch.
            try? persist()
        }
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
