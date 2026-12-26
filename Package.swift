// swift-tools-version: 6.0
import PackageDescription
let package = Package(
    name: "DateGame",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "DateGame", targets: ["DateGame"])],
    targets: [
        .target(name: "DateGame", resources: [.process("Decks")]),
        .testTarget(name: "DateGameTests", dependencies: ["DateGame"])
    ]
)
