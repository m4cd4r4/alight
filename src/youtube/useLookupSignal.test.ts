import assert from "node:assert/strict";
import { test } from "node:test";
import { renderHook } from "../play/test-utils.ts";
import { useLookupSignal } from "./useLookupSignal.ts";

// A chord lookup takes 20 seconds to two minutes. If the player has moved on by
// the time it answers, the answer must not load a song over what they opened.
test("a lookup is cancelled when its screen goes away or a newer lookup starts", () => {
  const h = renderHook(() => useLookupSignal(), null);
  const first = h.result();
  assert.equal(first.aborted, false, "live while its screen is up");
  const second = h.result();
  assert.equal(first.aborted, true, "a newer lookup replaces the older one");
  assert.equal(second.aborted, false);
  h.unmount();
  assert.equal(second.aborted, true, "leaving the screen cancels the lookup in flight");
});
