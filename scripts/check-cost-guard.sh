#!/usr/bin/env bash
# Cost guard: fail if a Firebase product that needs the paid (Blaze) plan
# enters the repo. RIZQ stays on the free Spark plan. See CLAUDE.md,
# "Zero-Cost Rules".
#
#   bash scripts/check-cost-guard.sh     exit 0 = clean, exit 1 = paid product found
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
fail=0

report() {
  echo "cost guard: $1"
  fail=1
}

if grep -rnE "from ['\"]firebase/(functions|storage|ai|vertexai)['\"]" src 2>/dev/null; then
  report "web imports a paid Firebase product (functions, storage, ai, vertexai)."
fi

if grep -rnE "^\s*import (FirebaseFunctions|FirebaseStorage|FirebaseAI|FirebaseVertexAI)\b" RIZQ-iOS --include='*.swift' 2>/dev/null; then
  report "iOS imports a paid Firebase product."
fi

if grep -nE "product: *Firebase(Functions|Storage|AI|VertexAI)\b" RIZQ-iOS/project.yml 2>/dev/null; then
  report "RIZQ-iOS/project.yml links a paid Firebase product."
fi

if ! node -e '
  const cfg = require("./firebase.json");
  const bad = ["functions", "storage", "apphosting", "extensions", "dataconnect"].filter((k) => k in cfg);
  if (bad.length) { console.log("firebase.json has: " + bad.join(", ")); process.exit(1); }
'; then
  report "firebase.json configures a paid product."
fi

if [[ -d functions ]]; then
  report "a functions/ folder exists at the repo root (Cloud Functions need the paid plan)."
fi

if [[ "$fail" -ne 0 ]]; then
  echo "cost guard: FAILED. RIZQ must run on the Firebase Spark (free) plan."
  exit 1
fi
echo "cost guard: ok (no paid Firebase products)"
