import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// BarStaff.tsx builds its hand classes as `sn-${hand}`, so a search for the literal
// class name finds no user and the rules look dead. Without them the noteheads have no
// fill and the staff shows empty bars.
const css = readFileSync(new URL("./staff.css", import.meta.url), "utf8");

for (const hand of ["left", "right"]) {
  test(`staff.css colours the ${hand}-hand noteheads, finger numbers and accidentals`, () => {
    assert.match(css, new RegExp(`\\.sn-${hand} \\.sn-head\\s*\\{[^}]*fill:\\s*var\\(--hand-${hand}\\)`));
    assert.match(css, new RegExp(`\\.sn-${hand} \\.sn-finger\\s*\\{[^}]*fill:\\s*var\\(--hand-${hand}\\)`));
    assert.match(css, new RegExp(`\\.sn-${hand} \\.sn-acc\\s*\\{[^}]*fill:\\s*var\\(--hand-${hand}\\)`));
  });
}
