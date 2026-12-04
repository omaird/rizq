// MascotPreviews.swift: Xcode previews of the mascot proof. Nothing in the app uses these yet.
import SwiftUI

#Preview("Morning Warrior, living (eyes A)") {
  MorningWarriorSceneView(size: 320, eyes: .a)
    .padding()
    .background(Color(mascotHex: 0xF5EFE7))
}

#Preview("Morning Warrior, living (eyes B)") {
  MorningWarriorSceneView(size: 320, eyes: .b)
    .padding()
    .background(Color(mascotHex: 0xF5EFE7))
}

#Preview("Still frame and sizes") {
  VStack(spacing: 20) {
    HStack(spacing: 16) {
      MorningWarriorSceneView(size: 160, eyes: .a, frozenAt: MascotMotion.stillMs)
      MorningWarriorSceneView(size: 160, eyes: .b, frozenAt: MascotMotion.stillMs + 17400)
    }
    HStack(spacing: 16) {
      MorningWarriorSceneView(size: 100, frozenAt: 0)
      MorningWarriorSceneView(size: 72, frozenAt: MascotMotion.stillMs)
      MorningWarriorSceneView(size: 56, frozenAt: MascotMotion.stillMs)
    }
  }
  .padding()
  .background(Color(mascotHex: 0xF5EFE7))
}
