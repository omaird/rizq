import ComposableArchitecture
import XCTest
@testable import RIZQ
@testable import RIZQKit

private actor FakeRoutineServer {
  var docs: [String: Routine] = [:]
  var reads = 0
  var writes: [Routine] = []

  func read(_ userId: String) -> Routine? {
    reads += 1
    return docs[userId]
  }

  func write(_ userId: String, _ routine: Routine) {
    writes.append(routine)
    docs[userId] = routine
  }

  func set(_ userId: String, _ routine: Routine) { docs[userId] = routine }
}

final class RoutineSyncTests: XCTestCase {
  private var suiteName = ""
  private var defaults: UserDefaults!
  private var storage: HabitStorage!
  private let server = FakeRoutineServer()

  override func setUp() {
    super.setUp()
    suiteName = "RoutineSyncTests-\(UUID().uuidString)"
    defaults = UserDefaults(suiteName: suiteName)
    storage = HabitStorage(defaults: UserDefaultsService(defaults: defaults))
  }

  override func tearDown() {
    defaults.removePersistentDomain(forName: suiteName)
    defaults = nil
    super.tearDown()
  }

  private func makeSync() -> RoutineSync {
    let server = server
    return RoutineSync(
      storage: storage,
      remote: .init(
        read: { await server.read($0) },
        write: { await server.write($0, $1) }
      ),
      defaults: defaults,
      isPaused: { false }
    )
  }

  /// No server doc: the old local routine is uploaded once, then the flag is set.
  func testFirstSignInUploadsLocalRoutineOnce() async throws {
    try await storage.setActiveJourneyIds([1, 2])
    let sync = makeSync()

    _ = await sync.start(userId: "a")
    let writes = await server.writes
    XCTAssertEqual(writes.map(\.activeJourneyIds), [[1, 2]])
    XCTAssertTrue(defaults.bool(forKey: RoutineSync.migratedKey("a")))
    let reads = await server.reads
    XCTAssertEqual(reads, 1)

    // Same session: no second read.
    _ = await sync.start(userId: "a")
    let readsAfter = await server.reads
    XCTAssertEqual(readsAfter, 1)
  }

  /// A server doc wins over the local routine; nothing is uploaded.
  func testServerDocWins() async throws {
    try await storage.setActiveJourneyIds([9])
    await server.set("a", Routine(activeJourneyIds: [3]))
    let sync = makeSync()

    let changed = await sync.start(userId: "a")

    XCTAssertTrue(changed)
    let local = try await storage.getActiveJourneyIds()
    XCTAssertEqual(local, [3])
    let writes = await server.writes
    XCTAssertTrue(writes.isEmpty)
  }

  /// A second account on the same device does not inherit the first one's routine.
  func testSecondAccountDoesNotInheritRoutine() async throws {
    try await storage.setActiveJourneyIds([1, 2])
    let sync = makeSync()
    _ = await sync.start(userId: "a")
    await sync.stop()

    _ = await sync.start(userId: "b")

    let local = try await storage.getActiveJourneyIds()
    XCTAssertEqual(local, [])
    let docs = await server.docs
    XCTAssertEqual(docs["b"]?.activeJourneyIds, [])
  }

  /// A routine change writes the whole doc once; a completion writes nothing.
  func testChangeWritesWholeDocAndCompletionDoesNot() async throws {
    let sync = makeSync()
    _ = await sync.start(userId: "a")
    let before = await server.writes.count

    try await storage.addJourney(4)
    _ = try await storage.completeHabit("4", xpEarned: 10)

    // The push runs in the background; wait for it.
    for _ in 0..<100 where await server.writes.count == before {
      try await Task.sleep(for: .milliseconds(10))
    }
    let writes = await server.writes
    XCTAssertEqual(writes.count, before + 1)
    XCTAssertEqual(writes.last?.activeJourneyIds, [4])
  }

  /// A failed load never turns into an empty routine that is then written.
  func testChangeBeforeServerLoadIsNotSent() async throws {
    struct Offline: Error {}
    let server = server
    let sync = RoutineSync(
      storage: storage,
      remote: .init(read: { _ in throw Offline() }, write: { await server.write($0, $1) }),
      defaults: defaults,
      isPaused: { false }
    )
    _ = await sync.start(userId: "a")

    try await storage.addJourney(4)

    let writes = await server.writes
    XCTAssertTrue(writes.isEmpty)
  }

  /// A write that never returns (offline) does not block the routine change.
  func testOfflineWriteDoesNotBlockTheChange() async throws {
    let sync = RoutineSync(
      storage: storage,
      remote: .init(
        // A server doc exists, so start makes no write.
        read: { _ in Routine(activeJourneyIds: [1]) },
        // Offline: setData would not resume for a long time.
        write: { _, _ in try await Task.sleep(for: .seconds(3600)) }
      ),
      defaults: defaults,
      isPaused: { false }
    )
    _ = await sync.start(userId: "a")

    try await storage.addJourney(4)  // must return without waiting for the write

    let ids = try await storage.getActiveJourneyIds()
    XCTAssertEqual(ids, [1, 4])
  }

  func testFirestoreShapeRoundTrips() {
    let added = Date(timeIntervalSince1970: 1_764_756_000)
    let routine = Routine(
      activeJourneyIds: [1],
      customHabits: [CustomHabit(id: "u1", duaId: 5, timeSlot: .evening, addedAt: added, sortOrder: 0)]
    )
    var data = routine.firestoreData(userId: "a")
    XCTAssertEqual(Set(data.keys), ["activeJourneyIds", "customHabits", "userId", "updatedAt"])
    let habit = (data["customHabits"] as? [[String: Any]])?.first
    XCTAssertEqual(habit?["addedAt"] as? String, "2025-12-03T10:00:00.000Z")

    data["updatedAt"] = nil
    XCTAssertEqual(Routine.from(firestoreData: data), routine)
    XCTAssertNotNil(Routine.parseISO("2025-12-03T10:00:00Z"))
  }
}
