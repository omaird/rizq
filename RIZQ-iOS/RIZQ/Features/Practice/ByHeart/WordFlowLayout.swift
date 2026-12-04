import SwiftUI

/// Wraps whole words into centred lines, right to left: the first word is the
/// rightmost word of line 1. A word is never split. Line breaks depend only on
/// word widths, and By Heart never changes a word's width, so lines never jump.
///
/// It places words from the right edge itself, so put it in a left-to-right
/// environment (SwiftUI would otherwise mirror the placement a second time).
struct WordFlowLayout: Layout {
  var spacing: CGFloat = 7
  var lineSpacing: CGFloat = 12

  private struct Line {
    var indices: [Int] = []
    var width: CGFloat = 0
    var height: CGFloat = 0
  }

  private func lines(for subviews: Subviews, maxWidth: CGFloat) -> [Line] {
    var lines: [Line] = []
    var current = Line()
    for index in subviews.indices {
      let size = subviews[index].sizeThatFits(.unspecified)
      let needed = current.indices.isEmpty ? size.width : current.width + spacing + size.width
      if needed > maxWidth, !current.indices.isEmpty {
        lines.append(current)
        current = Line()
      }
      current.width = current.indices.isEmpty ? size.width : current.width + spacing + size.width
      current.height = max(current.height, size.height)
      current.indices.append(index)
    }
    if !current.indices.isEmpty { lines.append(current) }
    return lines
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let maxWidth = proposal.width ?? .infinity
    let lines = lines(for: subviews, maxWidth: maxWidth)
    let height = lines.reduce(0) { $0 + $1.height } + lineSpacing * CGFloat(max(lines.count - 1, 0))
    let widest = lines.map(\.width).max() ?? 0
    return CGSize(width: proposal.width ?? widest, height: height)
  }

  func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
    var y = bounds.minY
    for line in lines(for: subviews, maxWidth: bounds.width) {
      // Centre the line, then lay words from its right edge toward the left.
      var x = bounds.maxX - (bounds.width - line.width) / 2
      for index in line.indices {
        let size = subviews[index].sizeThatFits(.unspecified)
        x -= size.width
        subviews[index].place(
          at: CGPoint(x: x, y: y + (line.height - size.height) / 2),
          proposal: ProposedViewSize(size)
        )
        x -= spacing
      }
      y += line.height + lineSpacing
    }
  }
}
