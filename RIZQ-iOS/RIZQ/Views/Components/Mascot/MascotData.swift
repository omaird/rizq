// MascotData.swift: every number of the mascot rig and of the Morning Warrior scene.
//
// GENERATED from `src/components/mascot/mascotData.ts` by `docs/design/mascot/tools/gen-swift-data.mjs`.
// Do not edit by hand: change the TypeScript file, then run the script. Web and iOS share
// this one set of data, so a pose or a colour is the same on both.
//
// Units: the scene is a 400 x 400 box. The mascot has its own frame: the centre of its head is
// (0, 0) and y grows down. Times are in ms. Angles are in degrees.
import SwiftUI

extension Color {
  /// A colour from 0xRRGGBB. Kept here so the mascot files need nothing but SwiftUI.
  init(mascotHex hex: UInt32) {
    self.init(
      .sRGB,
      red: Double((hex >> 16) & 0xFF) / 255,
      green: Double((hex >> 8) & 0xFF) / 255,
      blue: Double(hex & 0xFF) / 255,
      opacity: 1
    )
  }
}

enum MascotInk {
  static let outline = Color(mascotHex: 0xB06705)
  static let rim = Color(mascotHex: 0xCD8936)
  static let skinLight = Color(mascotHex: 0xFAD182)
  static let skin = Color(mascotHex: 0xEEBB63)
  static let skinLow = Color(mascotHex: 0xE1A54C)
  static let skinDeep = Color(mascotHex: 0xD9993F)
  static let skinEdge = Color(mascotHex: 0xD08F36)
  static let bodyLight = Color(mascotHex: 0xE8B058)
  static let body = Color(mascotHex: 0xDE9F45)
  static let bodyDeep = Color(mascotHex: 0xD4913A)
  static let bodyShade = Color(mascotHex: 0xCC8A30)
  static let chin = Color(mascotHex: 0xC98528)
  static let belly = Color(mascotHex: 0xF0BC66)
  static let armRoot = Color(mascotHex: 0xD9973B)
  static let arm = Color(mascotHex: 0xE3A64D)
  static let fist = Color(mascotHex: 0xE6AB52)
  static let gloss = Color(mascotHex: 0xFCE3B4)
  static let line = Color(mascotHex: 0x4E240A)
  static let mouth = Color(mascotHex: 0x5F2B13)
  static let tongue = Color(mascotHex: 0xD58C6E)
  static let tongueShade = Color(mascotHex: 0xB96D51)
  static let eyeWhite = Color(mascotHex: 0xFFFDF8)
  static let pupil = Color(mascotHex: 0x3A1D0E)
  static let shadow = Color(mascotHex: 0x8F5934)
  static let skyGlow = Color(mascotHex: 0xFDF5E6)
  static let sky = Color(mascotHex: 0xF6E6D1)
  static let ray = Color(mascotHex: 0xF0DFC6)
  static let sunTop = Color(mascotHex: 0xFCC01A)
  static let sunLow = Color(mascotHex: 0xF1A920)
  static let sunEdge = Color(mascotHex: 0xE59C22)
  static let tick = Color(mascotHex: 0xFEC82B)
  static let duneSun = Color(mascotHex: 0xEDAE45)
  static let duneRight = Color(mascotHex: 0xFAD796)
  static let duneRightMid = Color(mascotHex: 0xEEC585)
  static let duneRightLow = Color(mascotHex: 0xD4AE76)
  static let duneFar = Color(mascotHex: 0xDDB677)
  static let duneMid = Color(mascotHex: 0xE6C184)
  static let duneNear = Color(mascotHex: 0xBF9056)
  static let foot = Color(mascotHex: 0x98673A)
  static let grain = Color(mascotHex: 0xFFF3D6)
}

enum MascotBuild {
  static let headR: Double = 81
  static let neckX: Double = 6
  static let neckY: Double = 70
  static let hipX: Double = 8
  static let hipY: Double = 264
  static let faceX: Double = 16
  static let faceY: Double = -10
  static let faceTilt: Double = -5
  static let yawSlide: Double = 16
  static let glossSlide: Double = 8
  static let eyeDX: Double = 24
  static let eyeY: Double = -19
  static let arcHalf: Double = 13.4
  static let arcRise: Double = 6.6
  static let arcRiseCalm: Double = 4.2
  static let arcWidth: Double = 4.4
  static let eyeW: Double = 19
  static let eyeH: Double = 23
  static let pupilW: Double = 13
  static let pupilH: Double = 16
  static let pupilTop: Double = 4
  static let shine: Double = 2.4
  static let mouthX: Double = 8
  static let mouthY: Double = 1
  static let mouthW: Double = 60
  static let mouthDip: Double = 2
  static let mouthLine: Double = 3.4
  static let glossX: Double = -49
  static let glossY: Double = -43.5
  static let glossLen: Double = 38
  static let glossW: Double = 10
  static let glossAngle: Double = -44
  static let glossDotX: Double = -29
  static let glossDotY: Double = -59
  static let glossDotR: Double = 4.5
  static let bellyX: Double = 26
  static let bellyY: Double = 124
  static let bellyRX: Double = 46
  static let bellyRY: Double = 42
  static let chinX: Double = 6
  static let chinY: Double = 86
  static let chinRX: Double = 74
  static let chinRY: Double = 30
  static let shoulderLX: Double = -47
  static let shoulderLY: Double = 78
  static let shoulderRX: Double = 66
  static let shoulderRY: Double = 88
  static let armW: Double = 35
  static let fistScale: Double = 0.9
  static let upper: Double = 70
  static let fore: Double = 70
  static let outlineW: Double = 4.6
  static let rootFill: Double = 0.1
  static let rootLineFrom: Double = 0.05
  static let rootLineTo: Double = 0.22
  static let shadowY: Double = 266
  static let shadowW: Double = 230
  static let shadowH: Double = 16
  static let shadowHeight: Double = 220
}

enum MascotScene {
  static let slug = "morning-warrior"
  static let size: Double = 400
  static let introMs: Double = 3200
  static let periodMs: Double = 24000
  static let mascotX: Double = 206
  static let mascotY: Double = 168
  static let mascotScale: Double = 1
  static let rayX: Double = 200
  static let rayY: Double = 199
  static let rayR: Double = 320
  static let rayCount: Double = 12
  static let rayStart: Double = -90
  static let rayTurnMs: Double = 48000
  static let sunX: Double = 365
  static let sunY: Double = 254
  static let sunR: Double = 32
  static let sunDrop: Double = 44
  static let tickIn: Double = 43
  static let tickOut: Double = 58
  static let tickW: Double = 5.4
  static let tickGlow: Double = 0.03
  static let tickGlowMs: Double = 3000
  static let grainCount: Double = 6
  static let grainTop: Double = 276
  static let grainBand: Double = 96
  static let grainRise: Double = 14
}

enum MascotBeats {
  static let dawn: (Double, Double) = (0, 1500)
  static let ticks: (Double, Double) = (1000, 1900)
  static let pump: (Double, Double) = (2000, 2840)
}

enum MascotIdle {
  static let breathAmp: Double = 1.5
  static let breathMs: Double = 4000
  static let armAAmp: Double = 3.5
  static let armAMs: Double = 3000
  static let armA2Amp: Double = 1.8
  static let armA2Ms: Double = 2000
  static let armRAAmp: Double = 3
  static let armRA2Amp: Double = 2
  static let armRA2Ms: Double = 2400
  static let armRPhase: Double = 0.45
  static let elbowAmp: Double = 4.5
  static let elbowMs: Double = 2400
  static let elbowRAmp: Double = 4
  static let elbowRMs: Double = 3000
  static let wristAmp: Double = 5
  static let wristMs: Double = 2000
  static let headTiltAmp: Double = 2
  static let headTiltMs: Double = 6000
  static let shiftAmp: Double = 1.5
  static let shiftMs: Double = 6000
  static let leanAmp: Double = 0.8
  static let leanMs: Double = 8000
  static let leanPerShift: Double = 0.45
  static let yawAmp: Double = 0.05
  static let yawMs: Double = 8000
  static let mouthAmp: Double = 1.2
  static let mouthMs: Double = 4000
  static let headLagMs: Double = 110
  static let headCounter: Double = 0.45
  static let jointLagMs: Double = 90
  static let jointTrail: Double = 0.45
  static let wristLagMs: Double = 150
  static let wristTrail: Double = 0.5
  static let blinkClose: Double = 110
  static let blinkHold: Double = 40
  static let blinkOpen: Double = 190
  static let pumpAmp: Double = 6
  static let pumpMs: Double = 420
  static let pumpWindow: Double = 840
  static let pumpRPhase: Double = 0.15
}

/// A path as rows of numbers: 2 = move (first row) or line, 4 = quad (cx cy x y), 6 = cubic.
typealias MascotPathRows = [[Double]]

enum MascotShapes {
  static let bodyPath: MascotPathRows = [[-50, 40], [-62, 70, -72, 120, -80, 170], [-84, 200, -86, 225, -84, 238], [-82, 262, -50, 264], [68, 264], [100, 262, 101, 238], [100, 215, 97, 190, 93, 160], [88, 115, 84, 80, 70, 40]]
  static let bodyLine: MascotPathRows = [[-62, 76], [-67, 100, -75, 140, -80, 170], [-84, 200, -86, 225, -84, 238], [-82, 262, -50, 264], [68, 264], [100, 262, 101, 238], [100, 215, 97, 190, 93, 160], [90, 132, 88, 104, 84, 78]]
  static let fistPath: MascotPathRows = [[-19, -26], [-24, -18, -29, -8, -28, 4], [-27, 18, -18, 27, -6, 27], [0, 27, 3, 25, 4, 21], [8, 26, 16, 27, 21, 23], [28, 17, 28, 4, 26, -6], [24, -16, 21, -22, 19, -26]]
  static let fistLines: [MascotPathRows] = [[[4, 21], [0, 12, 3, 4]], [[-13, 5], [-6, -5, 3, 4]], [[3, 4], [10, -5, 17, 2]]]
  /// Sun tick angles, in degrees (0 points right, -90 points up).
  static let sunTicks: [Double] = [-168, -145, -121, -94, -67, -45]
  /// The dunes, back to front. `fill2` makes a top-down blend.
  static let dunes: [(id: String, fill: Color, fill2: Color?, rows: MascotPathRows)] = [
    ("right", MascotInk.duneSun, MascotInk.duneRight, [[270, 264], [330, 252, 400, 257], [400, 400], [270, 400]]),
    ("far", MascotInk.duneFar, nil, [[0, 271], [70, 266, 140, 256], [185, 252, 230, 262], [230, 400], [0, 400]]),
    ("rightMid", MascotInk.duneRightMid, nil, [[270, 300], [340, 292, 400, 316], [400, 400], [270, 400]]),
    ("mid", MascotInk.duneMid, nil, [[0, 296], [90, 300, 160, 322], [230, 334], [230, 400], [0, 400]]),
    ("rightLow", MascotInk.duneRightLow, nil, [[270, 338], [340, 326, 400, 346], [400, 400], [270, 400]]),
    ("near", MascotInk.duneNear, nil, [[40, 400], [100, 352, 230, 338], [230, 400]]),
  ]
  /// Footprints on the far dune: centre, angle of travel (degrees) and size.
  static let footprints: [(x: Double, y: Double, angle: Double, size: Double)] = [
    (58, 277, -52, 1.25),
    (95, 303, -66, 1.3),
  ]
}

/// The intro: key poses per channel, read with `flow`. The last key is the still frame.
enum MascotAct {
  static let keys: [String: FlowKeys] = [
    "yaw": [(0, 0), (300, 0), (720, 0.55), (1250, 0.55), (1750, 0.08), (3200, 0)],
    "lookX": [(0, 0), (220, 0), (600, 5), (1200, 5), (1620, 0), (3200, 0)],
    "lookY": [(0, 0), (220, 0), (600, 1.5), (1200, 1.5), (1620, 0), (3200, 0)],
    "headTilt": [(0, 0), (720, 3), (1300, 2), (1950, -4.5), (2550, -2), (3200, -1)],
    "lean": [(0, 0), (900, 1), (1300, -1.6), (2000, 1.6), (2600, 0.5), (3080, 0), (3200, 0)],
    "shift": [(0, 0), (900, 2), (1500, -2), (2300, 1), (3080, 0), (3200, 0)],
    "sy": [(0, 1), (900, 1), (1260, 0.955), (1760, 1.035), (2300, 0.992), (3200, 1)],
    "armLA": [(0, 24), (900, 22), (1250, 16), (1900, 149), (2450, 144), (3040, 145), (3200, 145)],
    "armLE": [(0, -8), (900, -10), (1300, -24), (1700, -18), (2100, -4), (3200, -8)],
    "armRA": [(0, 20), (1000, 19), (1380, 13), (2020, 156), (2550, 150), (3040, 151), (3200, 151)],
    "armRE": [(0, 6), (1000, 8), (1420, -20), (1820, -12), (2250, 15), (3200, 12)],
    "mouth": [(0, 3), (1450, 3), (1720, 10), (2100, 34), (2600, 30), (3200, 31)],
    "mouthW": [(0, 0.6), (1500, 0.6), (2100, 1.03), (3200, 1)],
    "cheek": [(0, 0), (1650, 0), (2050, 1), (3200, 1)],
    "blinkAt": [(480, 0), (1500, 0)],
  ]
}

/// The idle loop's own acting, over one period. Every channel starts and ends on the same value.
enum MascotLoop {
  static let keys: [String: FlowKeys] = [
    "yaw": [(0, 0), (15800, 0), (16500, 0.55), (18300, 0.55), (19000, 0), (24000, 0)],
    "lookX": [(0, 0), (15650, 0), (16250, 5), (18200, 5), (18800, 0), (24000, 0)],
    "lookY": [(0, 0), (15650, 0), (16250, 1.5), (18200, 1.5), (18800, 0), (24000, 0)],
    "shift": [(0, 0), (4800, 0), (6400, 3), (10400, 3), (12200, -3), (19600, -3), (21800, 0), (24000, 0)],
    "mouth": [(0, 31), (15600, 31), (16400, 20), (18600, 20), (19400, 31), (24000, 31)],
    "cheek": [(0, 1), (15300, 1), (15750, 0), (19400, 0), (19900, 1), (24000, 1)],
    "blinkAt": [(2600, 0), (6100, 0), (9300, 0), (9650, 0), (13200, 0), (16150, 0), (19000, 0), (22300, 0)],
    "pumpAt": [(7000, 0)],
  ]
}

/// A: closed happy arcs (the original look). B: open eyes with live pupils.
enum MascotEyes: String, Sendable {
  case a = "A"
  case b = "B"
}
