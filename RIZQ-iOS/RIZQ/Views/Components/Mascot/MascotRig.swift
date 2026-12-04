// MascotRig.swift: draws the RIZQ mascot into a SwiftUI `GraphicsContext`, part by part.
//
// The mirror of `src/components/mascot/Mascot.tsx` + `rig.ts`. Back to front: shadow, body (with
// chin shade, belly and side lines), head (gloss, eyes, mouth), then the two arms on top. An arm
// is an upper arm and a forearm that share one round elbow, with a fist at the end. The arms are
// drawn in two passes (all outlines, then all fills), so no joint ever shows a seam.
//
// Every part is drawn in its own copy of the context, moved to its pivot first. The context it
// receives has the mascot's frame: the centre of the head is (0, 0) and y grows down.
import SwiftUI

enum MascotRig {
  private typealias B = MascotBuild

  // MARK: - Paths

  /// Rows of numbers → a path: 2 = move (first) or line, 4 = quad, 6 = cubic.
  static func path(_ rows: MascotPathRows, close: Bool = true) -> Path {
    var path = Path()
    for (i, r) in rows.enumerated() {
      switch r.count {
      case 2:
        if i == 0 { path.move(to: CGPoint(x: r[0], y: r[1])) } else { path.addLine(to: CGPoint(x: r[0], y: r[1])) }
      case 4:
        path.addQuadCurve(to: CGPoint(x: r[2], y: r[3]), control: CGPoint(x: r[0], y: r[1]))
      case 6:
        path.addCurve(to: CGPoint(x: r[4], y: r[5]), control1: CGPoint(x: r[0], y: r[1]), control2: CGPoint(x: r[2], y: r[3]))
      default:
        break
      }
    }
    if close { path.closeSubpath() }
    return path
  }

  private static let bodyPath = path(MascotShapes.bodyPath)
  private static let bodyLine = path(MascotShapes.bodyLine, close: false)
  private static let fistPath = path(MascotShapes.fistPath)
  private static let fistLines = MascotShapes.fistLines.map { path($0, close: false) }

  private static func circle(_ cx: Double, _ cy: Double, _ r: Double) -> Path {
    Path(ellipseIn: CGRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2))
  }

  private static func ellipse(_ cx: Double, _ cy: Double, _ rx: Double, _ ry: Double) -> Path {
    Path(ellipseIn: CGRect(x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2))
  }

  private static func pill(cx: Double, cy: Double, w: Double, h: Double) -> Path {
    Path(roundedRect: CGRect(x: cx - w / 2, y: cy - h / 2, width: w, height: h), cornerRadius: min(w, h) / 2)
  }

  private static func clamp01(_ v: Double) -> Double { min(1, max(0, v)) }

  // MARK: - Shading

  private static let headStops = Gradient(stops: [
    .init(color: MascotInk.skinLight, location: 0.04),
    .init(color: MascotInk.skin, location: 0.25),
    .init(color: MascotInk.skinLow, location: 0.58),
    .init(color: MascotInk.skinDeep, location: 0.78),
    .init(color: MascotInk.skinEdge, location: 0.92),
  ])

  /// The head's skin gradient. `centre` is its centre in the frame being drawn in.
  private static func skin(centre: CGPoint = CGPoint(x: 0, y: -75)) -> GraphicsContext.Shading {
    .radialGradient(headStops, center: centre, startRadius: 0, endRadius: 140)
  }

  /// A soft round patch that fades to nothing at its edge (the belly, the chin shade).
  private static func softPatch(_ context: GraphicsContext, cx: Double, cy: Double, rx: Double, ry: Double, stops: [Gradient.Stop]) {
    var c = context
    c.translateBy(x: cx, y: cy)
    c.scaleBy(x: rx, y: ry)
    c.fill(circle(0, 0, 1), with: .radialGradient(Gradient(stops: stops), center: .zero, startRadius: 0, endRadius: 1))
  }

  // MARK: - The eyes and the mouth

  /// The happy arc of one eye, in face units. `lid` squeezes it flat (the blink of option A).
  private static func eyeArc(side: Double, pose: MascotPose, slide: Double) -> Path {
    let cx = side * B.eyeDX + pose.lookX * slide
    let y = B.eyeY + 3 + 2 * pose.lid + pose.lookY * slide
    let rise = (B.arcRiseCalm + (B.arcRise - B.arcRiseCalm) * pose.cheek) * (1 - 0.72 * pose.lid)
    var arc = Path()
    arc.move(to: CGPoint(x: cx - B.arcHalf, y: y))
    arc.addQuadCurve(to: CGPoint(x: cx + B.arcHalf, y: y), control: CGPoint(x: cx, y: y - 2 * rise))
    return arc
  }

  private static var arcStyle: StrokeStyle { StrokeStyle(lineWidth: B.arcWidth, lineCap: .round) }

  /// Option B: a white pill, a pupil that slides inside it, and skin that slides over it.
  /// The skin is clipped 1 unit larger than the white all round, so no ring shows when it closes.
  private static func drawOpenEye(_ context: GraphicsContext, side: Double, pose: MascotPose, skinCentre: CGPoint) {
    let cx = side * B.eyeDX, cy = B.eyeY + 1, w = B.eyeW, h = B.eyeH
    let lidH = h + 4
    let top = cy - h / 2 - 2

    context.fill(pill(cx: cx, cy: cy, w: w, h: h), with: .color(MascotInk.eyeWhite))
    context.drawLayer { c in
      c.clip(to: pill(cx: cx, cy: cy, w: w, h: h))
      let pupil = CGRect(x: cx + pose.lookX - B.pupilW / 2, y: cy - h / 2 + B.pupilTop + pose.lookY, width: B.pupilW, height: B.pupilH)
      c.fill(Path(roundedRect: pupil, cornerRadius: B.pupilW / 2), with: .color(MascotInk.pupil))
      c.fill(circle(cx + pose.lookX - B.pupilW * 0.2, cy - h / 2 + B.pupilTop + pose.lookY + B.shine + 1.6, B.shine),
             with: .color(MascotInk.eyeWhite))
    }
    context.drawLayer { c in
      c.clip(to: pill(cx: cx, cy: cy, w: w + 2, h: h + 2))
      let fill = skin(centre: skinCentre)
      c.fill(Path(CGRect(x: cx - w / 2 - 2, y: top, width: w + 4, height: pose.lid * lidH)), with: fill)
      c.fill(Path(CGRect(x: cx - w / 2 - 2, y: cy + h / 2 + 2 - pose.cheek * lidH, width: w + 4, height: pose.cheek * lidH)), with: fill)
      let lashOn = clamp01(pose.lid / 0.06) * clamp01((0.95 - pose.lid) / 0.08)
      if lashOn > 0 {
        let y = top + pose.lid * lidH
        var lash = Path()
        lash.move(to: CGPoint(x: cx - w / 2 - 2, y: y))
        lash.addLine(to: CGPoint(x: cx + w / 2 + 2, y: y))
        c.stroke(lash, with: .color(MascotInk.line.opacity(lashOn)), lineWidth: B.arcWidth * 0.6)
      }
    }
    let happyOn = clamp01((pose.cheek - 0.86) / 0.14)
    let closedOn = clamp01((pose.lid - 0.88) / 0.12) * (1 - happyOn)
    if closedOn > 0 {
      var closed = Path()
      closed.move(to: CGPoint(x: cx - B.arcHalf * 0.8, y: cy))
      closed.addQuadCurve(to: CGPoint(x: cx + B.arcHalf * 0.8, y: cy), control: CGPoint(x: cx, y: cy + 6))
      context.stroke(closed, with: .color(MascotInk.line.opacity(closedOn)), style: arcStyle)
    }
    if happyOn > 0 {
      var happy = pose
      happy.lid = 0
      happy.cheek = 1
      context.stroke(eyeArc(side: side, pose: happy, slide: 0), with: .color(MascotInk.line.opacity(happyOn)), style: arcStyle)
    }
  }

  /// The mouth, in face units: a smile line that opens into a D. It never fully closes.
  private static func drawMouth(_ context: GraphicsContext, pose: MascotPose) {
    let half = B.mouthW * pose.mouthW / 2
    let x0 = B.mouthX - half, x1 = B.mouthX + half, y = B.mouthY
    let depth = pose.mouth
    // A closed mouth curves more (a smile); an open one has a flatter upper lip.
    let dip = B.mouthDip + 3 * (1 - clamp01(depth / 20))
    let bottom = y + dip + depth
    var mouth = Path()
    mouth.move(to: CGPoint(x: x0, y: y))
    mouth.addQuadCurve(to: CGPoint(x: x1, y: y), control: CGPoint(x: B.mouthX, y: y + 2 * dip))
    mouth.addQuadCurve(to: CGPoint(x: B.mouthX, y: bottom), control: CGPoint(x: x1 + 2, y: bottom))
    mouth.addQuadCurve(to: CGPoint(x: x0, y: y), control: CGPoint(x: x0 - 2, y: bottom))
    mouth.closeSubpath()
    context.fill(mouth, with: .color(MascotInk.mouth))
    context.stroke(mouth, with: .color(MascotInk.line), style: StrokeStyle(lineWidth: B.mouthLine, lineCap: .round, lineJoin: .round))

    // The tongue is two lobes that overlap, so its top edge dips in the middle.
    let rx = min(depth * 0.55, half * 0.6)
    let ry = rx * 0.62
    let tx = B.mouthX + 1, ty = bottom - ry * 0.45
    context.drawLayer { c in
      c.clip(to: mouth)
      c.fill(ellipse(tx - rx * 0.42, ty, rx * 0.7, ry), with: .color(MascotInk.tongue))
      c.fill(ellipse(tx + rx * 0.42, ty + ry * 0.08, rx * 0.7, ry), with: .color(MascotInk.tongue))
    }
  }

  // MARK: - The arms

  /// One arm, one pass. A capsule is drawn hanging down; turning it by -side * a swings it
  /// outward and up. The arm fades into the body at the shoulder: first its fill, then its outline.
  private static func drawArm(_ context: GraphicsContext, side: Double, arm: MascotArmPose, outline: Bool) {
    let shoulder = side < 0 ? CGPoint(x: B.shoulderLX, y: B.shoulderLY) : CGPoint(x: B.shoulderRX, y: B.shoulderRY)
    let width = outline ? B.armW + B.outlineW * 2 : B.armW
    let style = StrokeStyle(lineWidth: width, lineCap: .round)

    var upper = context
    upper.translateBy(x: shoulder.x, y: shoulder.y)
    upper.rotate(by: .degrees(-side * arm.a))
    var upperLine = Path()
    upperLine.move(to: .zero)
    upperLine.addLine(to: CGPoint(x: 0, y: B.upper))
    if outline {
      upper.stroke(upperLine, with: .linearGradient(
        Gradient(colors: [MascotInk.outline.opacity(0), MascotInk.outline]),
        startPoint: CGPoint(x: 0, y: B.upper * B.rootLineFrom), endPoint: CGPoint(x: 0, y: B.upper * B.rootLineTo)), style: style)
    } else {
      upper.stroke(upperLine, with: .linearGradient(
        Gradient(stops: [
          .init(color: MascotInk.armRoot.opacity(0), location: 0),
          .init(color: MascotInk.armRoot, location: B.rootFill),
          .init(color: MascotInk.arm, location: 1),
        ]),
        startPoint: .zero, endPoint: CGPoint(x: 0, y: B.upper)), style: style)
    }

    var fore = upper
    fore.translateBy(x: 0, y: B.upper)
    fore.rotate(by: .degrees(-side * arm.e))
    var foreLine = Path()
    foreLine.move(to: .zero)
    foreLine.addLine(to: CGPoint(x: 0, y: B.fore))
    fore.stroke(foreLine, with: .color(outline ? MascotInk.outline : MascotInk.arm), style: style)

    // The fist is drawn for an inner side of +x; the left arm mirrors it.
    var fist = fore
    fist.translateBy(x: 0, y: B.fore)
    fist.rotate(by: .degrees(-side * arm.wrist))
    fist.scaleBy(x: side * B.fistScale, y: B.fistScale)
    if outline {
      fist.fill(fistPath, with: .color(MascotInk.outline))
      fist.stroke(fistPath, with: .color(MascotInk.outline), style: StrokeStyle(lineWidth: B.outlineW * 2, lineJoin: .round))
    } else {
      fist.fill(fistPath, with: .color(MascotInk.fist))
      for line in fistLines {
        fist.stroke(line, with: .color(MascotInk.outline), style: StrokeStyle(lineWidth: B.outlineW * 0.9, lineCap: .round))
      }
    }
  }

  // MARK: - The whole mascot

  /// Draws the mascot in one pose. `context` must already sit in the mascot's frame.
  static func draw(_ context: GraphicsContext, pose: MascotPose, eyes: MascotEyes) {
    let sx = 1 / pow(pose.sy, 0.6) // keep the volume when the height changes
    let rise = (B.hipY - B.neckY) * (pose.sy - 1)

    // The shadow stays on the floor and shrinks as the body rises.
    var shadow = context
    shadow.translateBy(x: B.hipX, y: B.shadowY)
    let k = max(0.2, 1 - pose.lift / B.shadowHeight)
    shadow.scaleBy(x: k, y: k)
    shadow.fill(ellipse(0, 0, B.shadowW / 2, B.shadowH / 2), with: .color(MascotInk.shadow.opacity(0.22)))

    // The rig: the weight shifts sideways and the body leans around the hip.
    var rig = context
    rig.translateBy(x: pose.shift, y: -pose.lift)
    rig.translateBy(x: B.hipX, y: B.hipY)
    rig.rotate(by: .degrees(pose.lean))
    rig.translateBy(x: -B.hipX, y: -B.hipY)

    // The body squashes and breathes around the hip.
    var body = rig
    body.translateBy(x: B.hipX, y: B.hipY)
    body.scaleBy(x: sx, y: pose.sy)
    body.translateBy(x: -B.hipX, y: -B.hipY)
    body.fill(bodyPath, with: .radialGradient(
      Gradient(stops: [
        .init(color: MascotInk.bodyLight, location: 0.08),
        .init(color: MascotInk.body, location: 0.4),
        .init(color: MascotInk.bodyDeep, location: 0.63),
        .init(color: MascotInk.bodyShade, location: 1),
      ]),
      center: CGPoint(x: 70, y: 170), startRadius: 0, endRadius: 190))
    softPatch(body, cx: B.chinX, cy: B.chinY, rx: B.chinRX, ry: B.chinRY, stops: [
      .init(color: MascotInk.chin.opacity(0.4), location: 0),
      .init(color: MascotInk.chin.opacity(0), location: 1),
    ])
    softPatch(body, cx: B.bellyX, cy: B.bellyY, rx: B.bellyRX, ry: B.bellyRY, stops: [
      .init(color: MascotInk.belly.opacity(0.7), location: 0),
      .init(color: MascotInk.belly.opacity(0.45), location: 0.8),
      .init(color: MascotInk.belly.opacity(0), location: 1),
    ])
    body.stroke(bodyLine, with: .color(MascotInk.outline), style: StrokeStyle(lineWidth: B.outlineW, lineCap: .round))

    // Everything above the hip rides up when the body stretches.
    var upper = rig
    upper.translateBy(x: 0, y: -rise)

    // The head tilts around the point where it meets the body.
    var head = upper
    head.translateBy(x: B.neckX, y: B.neckY)
    head.rotate(by: .degrees(pose.headTilt))
    head.translateBy(x: -B.neckX, y: -B.neckY)
    head.fill(circle(0, 0, B.headR), with: skin())
    head.fill(circle(0, 0, B.headR), with: .radialGradient(
      Gradient(stops: [
        .init(color: MascotInk.rim.opacity(0), location: 0.9),
        .init(color: MascotInk.rim.opacity(0.55), location: 1),
      ]),
      center: .zero, startRadius: 0, endRadius: B.headR))

    // The gloss slides against a head turn; the face slides with it.
    var gloss = head
    gloss.translateBy(x: -pose.yaw * B.glossSlide, y: 0)
    gloss.opacity = 0.62
    var glossPill = gloss
    glossPill.translateBy(x: B.glossX, y: B.glossY)
    glossPill.rotate(by: .degrees(B.glossAngle))
    glossPill.fill(pill(cx: 0, cy: 0, w: B.glossLen, h: B.glossW), with: .color(MascotInk.gloss))
    gloss.fill(circle(B.glossDotX, B.glossDotY, B.glossDotR), with: .color(MascotInk.gloss))

    let faceX = B.faceX + pose.yaw * B.yawSlide
    var face = head
    face.translateBy(x: faceX, y: B.faceY)
    face.rotate(by: .degrees(B.faceTilt))
    switch eyes {
    case .a:
      face.stroke(eyeArc(side: -1, pose: pose, slide: 0.35), with: .color(MascotInk.line), style: arcStyle)
      face.stroke(eyeArc(side: 1, pose: pose, slide: 0.35), with: .color(MascotInk.line), style: arcStyle)
    case .b:
      // The head's skin gradient, seen from inside the face frame (for the lids).
      let tilt = -B.faceTilt * .pi / 180
      let dx = 0 - faceX, dy = -75 - B.faceY
      let skinCentre = CGPoint(x: dx * cos(tilt) - dy * sin(tilt), y: dx * sin(tilt) + dy * cos(tilt))
      drawOpenEye(face, side: -1, pose: pose, skinCentre: skinCentre)
      drawOpenEye(face, side: 1, pose: pose, skinCentre: skinCentre)
    }
    drawMouth(face, pose: pose)

    // The arms, on top of the head: every outline first, then every fill.
    drawArm(upper, side: -1, arm: pose.armL, outline: true)
    drawArm(upper, side: 1, arm: pose.armR, outline: true)
    drawArm(upper, side: -1, arm: pose.armL, outline: false)
    drawArm(upper, side: 1, arm: pose.armR, outline: false)
  }
}
