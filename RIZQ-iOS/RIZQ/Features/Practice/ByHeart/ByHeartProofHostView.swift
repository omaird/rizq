#if DEBUG
import ComposableArchitecture
import RIZQKit
import SwiftUI

/// Debug only. The real `PracticeView` on dua 3, opened straight from launch
/// (`-byHeartProof YES`) so the By Heart proof can be reviewed without signing
/// in. The user client is the in-memory mock: nothing reaches Firestore.
struct ByHeartProofHostView: View {
  @State private var store = Store(initialState: PracticeFeature.State()) {
    PracticeFeature()
  } withDependencies: {
    $0.firestoreUserClient = .previewValue
  }

  var body: some View {
    PracticeView(store: store)
      .rizqPageBackground()
      .task {
        // The bundled content (content/content.json) carries the real `words`.
        guard store.dua == nil,
              let dua = BundledContentStore().load()?.duas.first(where: { $0.id == ByHeartProof.duaId })
        else { return }
        store.send(.setUserId("by-heart-proof-device-user"))
        store.send(.setDua(dua))
      }
  }
}
#endif
