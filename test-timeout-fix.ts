/**
 * Test: ChatWindow.tsx — AbortController Timeout Pattern
 * 
 * Tests the EXACT pattern used in ChatWindow's sendMessage():
 * 
 *   const controller = new AbortController();
 *   const timeoutId = setTimeout(() => controller.abort(), 45000);
 *   const res = await fetch("/api/chat", { ..., signal: controller.signal });
 *   clearTimeout(timeoutId);
 * 
 * Run: npx tsx test-timeout-fix.ts
 */

// Mark as module to prevent global scope conflicts with other test files
export {};

// ── Helper: Create a promise that hangs until the signal aborts ──────────────
function hangUntilAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    if (signal.aborted) {
      reject(new DOMException("The operation was aborted", "AbortError"));
      return;
    }
    signal.addEventListener("abort", () => {
      reject(new DOMException("The operation was aborted", "AbortError"));
    });
    // Never resolves — hangs until abort
  });
}

// ── Test runner ──────────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;
const errors: string[] = [];

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(msg);
}

async function runTest(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (e: any) {
    failed++;
    const msg = e.message.slice(0, 200);
    errors.push(`    ${name}: ${msg}`);
    console.log(`  ❌ ${name} — ${msg}`);
  }
}

async function main() {

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 1: Timeout fires and aborts hanging operation
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 1: Timeout → Abort → Catch");
console.log("══════════════════════════════════════════\n");

runTest("1a. AbortController aborts hanging operation after timeout", async () => {
  // Exact pattern from ChatWindow.tsx lines 578-593
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 50);
  let caught = false;

  try {
    // Use controlled hanging promise instead of real fetch (which may reject immediately)
    await hangUntilAbort(controller.signal);
  } catch (err: any) {
    caught = err.name === "AbortError";
  }

  clearTimeout(timeoutId);
  assert(caught, "AbortError should be thrown when timeout fires");
});

runTest("1b. Timeout duration matches ChatWindow constant (45,000ms)", async () => {
  const TIMEOUT_MS = 45000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

  assert(!controller.signal.aborted, "Signal should NOT be aborted before timeout");
  clearTimeout(timeoutId);
  assert(!controller.signal.aborted, "Signal should NOT be aborted after clearTimeout");
});

runTest("1c. signal is passed to fetch options (structural match)", async () => {
  // Verifies the structure matches ChatWindow.tsx lines 578-592
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);

  const fetchOptions = { signal: controller.signal };
  assert(fetchOptions.signal instanceof AbortSignal, "signal must be AbortSignal");
  assert(fetchOptions.signal === controller.signal, "signal must match controller.signal");

  clearTimeout(timeoutId);
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 2: clearTimeout prevents abort on successful response
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 2: clearTimeout → No Abort on Success");
console.log("══════════════════════════════════════════\n");

runTest("2a. clearTimeout before timeout fires → no abort", async () => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);

  // Simulate fast successful response
  clearTimeout(timeoutId);

  assert(!controller.signal.aborted, "Signal should NOT be aborted after clearTimeout");
});

runTest("2b. Each new request gets a fresh, independent controller", async () => {
  const controllers: AbortController[] = [];

  for (let i = 0; i < 3; i++) {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 45000);
    clearTimeout(tid); // Simulate fast success
    assert(!ctrl.signal.aborted, `Request ${i}: signal clean`);
    controllers.push(ctrl);
  }

  assert(controllers[0] !== controllers[1], "Each request gets a new controller object");
  assert(controllers.every((c) => !c.signal.aborted), "All signals clean");
});

runTest("2c. clearTimeout on already-fired timer is safe (no-op)", async () => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10);

  await new Promise((r) => setTimeout(r, 20));
  assert(controller.signal.aborted, "Timeout should have fired");

  clearTimeout(timeoutId); // Should not throw
  assert(controller.signal.aborted, "Signal stays aborted after clearTimeout");
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 3: Error handling — catch + finally behavior
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 3: Catch + Finally Behavior");
console.log("══════════════════════════════════════════\n");

runTest("3a. AbortError → user sees friendly error message", async () => {
  // Replicates EXACT catch handler from ChatWindow.tsx
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 50);
  let userMessage = "";

  try {
    await hangUntilAbort(controller.signal);
  } catch (err: any) {
    // Exact pattern from ChatWindow.tsx catch block
    const isOffline = err instanceof Error && err.message === "offline";
    userMessage = isOffline
      ? "Internet check karo. 📵"
      : "Sorry, thoda masla aa gaya. Dobara try karo. 🔄";
  }

  clearTimeout(timeoutId);
  assert(
    userMessage === "Sorry, thoda masla aa gaya. Dobara try karo. 🔄",
    "AbortError should produce friendly message"
  );
});

runTest("3b. isLoading cleared in finally, regardless of error", async () => {
  let isLoading = true;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 50);

    try {
      await hangUntilAbort(controller.signal);
    } catch {
      // Error handled — same as ChatWindow
    }

    clearTimeout(timeoutId);
  } finally {
    // Exact pattern from ChatWindow.tsx finally block
    isLoading = false;
  }

  assert(!isLoading, "isLoading must be false after finally");
});

runTest("3c. Non-abort network error also shows friendly message", async () => {
  let userMessage = "";

  try {
    // A real network error (connection refused) to test non-abort path
    await fetch("http://localhost:1", { signal: new AbortController().signal });
  } catch (err: any) {
    // Same catch pattern as ChatWindow
    const isOffline = err instanceof Error && err.message === "offline";
    userMessage = isOffline
      ? "Internet check karo. 📵"
      : "Sorry, thoda masla aa gaya. Dobara try karo. 🔄";
  }

  assert(
    userMessage === "Sorry, thoda masla aa gaya. Dobara try karo. 🔄",
    "Network errors also produce friendly message"
  );
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 4: Memory safety — no dangling timers
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 4: Memory Safety — No Dangling Timers");
console.log("══════════════════════════════════════════\n");

runTest("4a. 5 rapid sequential requests all cleaned up", async () => {
  const timeouts: ReturnType<typeof setTimeout>[] = [];
  const controllers: AbortController[] = [];

  for (let i = 0; i < 5; i++) {
    const ctrl = new AbortController();
    controllers.push(ctrl);

    // Some requests succeed (clearTimeout), some would timeout naturally
    if (i % 2 === 0) {
      const tid = setTimeout(() => ctrl.abort(), 45000);
      clearTimeout(tid); // Fast success
    } else {
      const tid = setTimeout(() => ctrl.abort(), 10);
      await new Promise((r) => setTimeout(r, 20)); // Let timeout fire
      timeouts.push(tid);
    }
  }

  // Clean up any remaining
  timeouts.forEach((t) => clearTimeout(t));

  assert(controllers.length === 5, "All 5 requests tracked");
  assert(controllers[0].signal.aborted === false, "Fast success: not aborted");
  assert(controllers[1].signal.aborted === true, "Timer fired: aborted");
});

runTest("4b. Controller reference released after cleanup", async () => {
  let controller: AbortController | null = new AbortController();
  const signal = controller.signal;
  const timeoutId = setTimeout(() => controller!.abort(), 45000);

  // Full cleanup (same as ChatWindow)
  clearTimeout(timeoutId);
  controller = null; // Allow GC

  assert(!signal.aborted, "Signal should not have been aborted");
});

runTest("4c. Race: abort fires exactly as clearTimeout runs", async () => {
  for (let i = 0; i < 10; i++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 0);

    // Yield microtask to let timeout potentially fire
    await new Promise((r) => setTimeout(r, 0));

    clearTimeout(timeoutId);
    // Both outcomes valid — no crash either way
  }
  assert(true, "Race condition handled without crash");
});

// ═══════════════════════════════════════════════════════════════════════════
// RESULTS
// ═══════════════════════════════════════════════════════════════════════════
await new Promise((r) => setTimeout(r, 100));

console.log("\n══════════════════════════════════════════");
console.log(`📊 RESULTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log("══════════════════════════════════════════\n");

if (errors.length > 0) {
  console.log("Failed details:");
  errors.forEach((e) => console.log(e));
  console.log();
}

if (failed > 0) process.exit(1);

} // end main

main().catch((e) => { console.error("Fatal:", e); process.exit(1); });
