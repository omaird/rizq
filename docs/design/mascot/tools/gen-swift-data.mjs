// gen-swift-data.mjs: writes MascotData.swift from mascotData.ts, so the two never drift.
//
//   node docs/design/mascot/tools/gen-swift-data.mjs
//
// mascotData.ts is the one data file. Run this after every change to it.
import { build } from "esbuild";
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE = "src/components/mascot/mascotData.ts";
const TARGET = "RIZQ-iOS/RIZQ/Views/Components/Mascot/MascotData.swift";

const tmp = path.join(mkdtempSync(path.join(os.tmpdir(), "mascot-data-")), "data.mjs");
await build({ entryPoints: [SOURCE], outfile: tmp, bundle: true, format: "esm", platform: "node", logLevel: "silent" });
const data = await import(pathToFileURL(tmp).href);

const num = (v) => (Number.isInteger(v) ? `${v}` : `${v}`);
const rows = (r) => `[${r.map((row) => `[${row.map(num).join(", ")}]`).join(", ")}]`;
const flowKeys = (keys) => `[${keys.map(([ms, v]) => `(${num(ms)}, ${num(v)})`).join(", ")}]`;
const numbers = (name, object) =>
  `enum ${name} {\n` +
  Object.entries(object)
    .map(([k, v]) =>
      typeof v === "string" ? `  static let ${k} = "${v}"` : Array.isArray(v) ? `  static let ${k}: (Double, Double) = (${v.map(num).join(", ")})` : `  static let ${k}: Double = ${num(v)}`,
    )
    .join("\n") +
  "\n}\n";
const keyTable = (name, table) =>
  `enum ${name} {\n  static let keys: [String: FlowKeys] = [\n` +
  Object.entries(table)
    .map(([k, v]) => `    "${k}": ${flowKeys(v)},`)
    .join("\n") +
  "\n  ]\n}\n";

const out = `// MascotData.swift: every number of the mascot rig and of the Morning Warrior scene.
//
// GENERATED from \`${SOURCE}\` by \`docs/design/mascot/tools/gen-swift-data.mjs\`.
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
${Object.entries(data.INK)
  .map(([k, v]) => `  static let ${k} = Color(mascotHex: 0x${v.slice(1)})`)
  .join("\n")}
}

${numbers("MascotBuild", data.BUILD)}
${numbers("MascotScene", data.SCENE)}
${numbers("MascotBeats", data.BEATS)}
${numbers("MascotIdle", data.IDLE)}
/// A path as rows of numbers: 2 = move (first row) or line, 4 = quad (cx cy x y), 6 = cubic.
typealias MascotPathRows = [[Double]]

enum MascotShapes {
  static let bodyPath: MascotPathRows = ${rows(data.BODY_PATH)}
  static let bodyLine: MascotPathRows = ${rows(data.BODY_LINE)}
  static let fistPath: MascotPathRows = ${rows(data.FIST_PATH)}
  static let fistLines: [MascotPathRows] = [${data.FIST_LINES.map(rows).join(", ")}]
  /// Sun tick angles, in degrees (0 points right, -90 points up).
  static let sunTicks: [Double] = [${data.SUN_TICKS.map(num).join(", ")}]
  /// The dunes, back to front. \`fill2\` makes a top-down blend.
  static let dunes: [(id: String, fill: Color, fill2: Color?, rows: MascotPathRows)] = [
${data.DUNES.map((d) => `    ("${d.id}", MascotInk.${d.fill}, ${d.fill2 ? `MascotInk.${d.fill2}` : "nil"}, ${rows(d.rows)}),`).join("\n")}
  ]
  /// Footprints on the far dune: centre, angle of travel (degrees) and size.
  static let footprints: [(x: Double, y: Double, angle: Double, size: Double)] = [
${data.FOOTPRINTS.map((f) => `    (${num(f.x)}, ${num(f.y)}, ${num(f.angle)}, ${num(f.size)}),`).join("\n")}
  ]
}

/// The intro: key poses per channel, read with \`flow\`. The last key is the still frame.
${keyTable("MascotAct", data.ACT)}
/// The idle loop's own acting, over one period. Every channel starts and ends on the same value.
${keyTable("MascotLoop", data.LOOP)}
/// A: closed happy arcs (the original look). B: open eyes with live pupils.
enum MascotEyes: String, Sendable {
  case a = "A"
  case b = "B"
}
`;
writeFileSync(TARGET, out);
console.log(`wrote ${TARGET}`);
