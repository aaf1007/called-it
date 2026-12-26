import XCTest

@testable import CalledIt
@testable import DateGame

@MainActor
final class PilotMeasurementTests: XCTestCase {
    private func makePilot() -> Pilot {
        let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
        addTeardownBlock { try? FileManager.default.removeItem(at: folder) }
        return Pilot(
            checkpointURL: folder.appending(path: "game.json"),
            measurement: PilotMeasurement(directory: folder.appending(path: "Measurement")),
            store: DateGame.Storefront(client: TestStore()))
    }

    func testResultPreviewIsPrivateUntilTheSheetActuallyOpens() throws {
        let pilot = makePilot()
        try pilot.measurement.optIn()
        pilot.begin()
        XCTAssertEqual(try pilot.measurement.report().plays.count, 1)
        for _ in 1...6 {
            pilot.send(.answer(0))
            pilot.send(.ready)
            pilot.send(.guess(0, doubled: false))
            pilot.send(.reveal)
            pilot.send(.next)
        }
        pilot.showingScorecard = true
        let result = try XCTUnwrap(pilot.measurement.report().plays.first)
        XCTAssertNotNil(result.firstRevealSeconds)
        XCTAssertNotNil(result.finishSeconds)
        XCTAssertNil(result.shareSheetSeconds)
        pilot.measurement.shareSheetOpened(for: try XCTUnwrap(pilot.game))
        pilot.begin(rematch: true)
        let report = try pilot.measurement.report()
        XCTAssertNotNil(report.plays.first?.shareSheetSeconds)
        XCTAssertEqual(report.plays.last?.replay, .sameDay)
        XCTAssertEqual(report.plays.count, 2)
    }

    func testOptingInDuringAnExistingGameStartsWithTheNextGame() throws {
        let pilot = makePilot()
        pilot.begin()
        try pilot.measurement.optIn()
        pilot.send(.answer(0))
        XCTAssertTrue(try pilot.measurement.report().plays.isEmpty)
    }
}
