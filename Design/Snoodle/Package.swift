// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "SnoodleUI",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "SnoodleUI", targets: ["SnoodleUI"])],
    targets: [
        .target(name: "SnoodleUI", resources: [.process("Resources")]),
        .testTarget(name: "SnoodleUITests", dependencies: ["SnoodleUI"])
    ]
)
