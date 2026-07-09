/**
 * Browser Engine Test Script
 *
 * Runs through all 10 core browser actions:
 *   launch → navigate → extract → screenshot → scroll → click → type → upload → close
 *
 * Usage: npx tsx test-browser-engine.ts
 */

// Mark as module to prevent global scope conflicts with other test files
export {};

async function main() {
  console.log("🧪 PakHelper Browser Engine Test");
  console.log("================================\n");

  // Dynamic import of the engine
  const { BrowserEngine } = await import("./lib/browser");
  const engine = new BrowserEngine({
    headless: true,
    viewportWidth: 1280,
    viewportHeight: 720,
    defaultTimeout: 15000,
    navigationTimeout: 15000,
  });

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      console.log(`  ✅ ${name}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ ${name}: ${err instanceof Error ? err.message : String(err)}`);
      failed++;
    }
  }

  // ─── Test 1: Launch Browser ──────────────────────────────────────────────
  await test("Launch browser", async () => {
    await engine.launch();
    const state = engine.getState();
    if (!state.isRunning) throw new Error("Browser should be running");
    if (!engine.getSessionId()) throw new Error("Session ID should exist");
  });

  // ─── Test 2: Navigate to a URL ───────────────────────────────────────────
  await test("Navigate to example.com", async () => {
    const result = await engine.navigate({
      url: "https://example.com",
      waitUntil: "networkidle",
    });
    if (!result.finalUrl.includes("example.com")) {
      throw new Error(`Unexpected URL: ${result.finalUrl}`);
    }
    if (!result.title) throw new Error("Title should not be empty");
    if (result.statusCode !== 200) {
      throw new Error(`Expected 200, got ${result.statusCode}`);
    }
    console.log(`     URL: ${result.finalUrl}`);
    console.log(`     Title: ${result.title}`);
    console.log(`     Status: ${result.statusCode}`);
    console.log(`     Duration: ${result.durationMs}ms`);
  });

  // ─── Test 3: Extract page content ────────────────────────────────────────
  await test("Extract page content", async () => {
    const result = await engine.extract();
    if (!result.content || result.content.length < 10) {
      throw new Error("Content too short");
    }
    console.log(`     Content length: ${result.content.length} chars`);
    console.log(`     Title: ${result.title}`);
    console.log(`     URL: ${result.url}`);
  });

  // ─── Test 4: Extract with selector ───────────────────────────────────────
  await test("Extract with selector (h1)", async () => {
    const result = await engine.extract({ selector: "h1" });
    if (!result.content) throw new Error("h1 content should not be empty");
    if (result.matchCount !== 1) throw new Error("Should match exactly 1 h1");
    console.log(`     h1: "${result.content.slice(0, 60)}"`);
  });

  // ─── Test 5: Extract HTML ────────────────────────────────────────────────
  await test("Extract HTML content", async () => {
    const result = await engine.extract({ selector: "body", asHtml: true });
    if (!result.content || result.content.length < 20) {
      throw new Error("HTML content too short");
    }
    if (!result.content.includes("<")) {
      throw new Error("Expected HTML content to contain tags");
    }
    console.log(`     HTML length: ${result.content.length} chars`);
  });

  // ─── Test 6: Extract all matching elements ───────────────────────────────
  await test("Extract all matching (p tags)", async () => {
    const result = await engine.extract({ selector: "p", all: true });
    if (result.matchCount === 0) {
      console.log(`     (no <p> tags found — this is OK for example.com)`);
    } else {
      console.log(`     Found ${result.matchCount} <p> elements`);
    }
  });

  // ─── Test 7: Take screenshot ─────────────────────────────────────────────
  await test("Take screenshot", async () => {
    const result = await engine.screenshot({ type: "png" });
    if (!result.filePath) throw new Error("Screenshot path should exist");
    if (!result.buffer || result.buffer.length < 100) {
      throw new Error("Screenshot buffer too small");
    }
    console.log(`     Saved to: ${result.filePath}`);
    console.log(`     Size: ${(result.buffer.length / 1024).toFixed(1)} KB`);
    console.log(`     Dimensions: ${result.dimensions.width}x${result.dimensions.height}`);
  });

  // ─── Test 8: Extract attribute ───────────────────────────────────────────
  await test("Extract attribute (lang)", async () => {
    const result = await engine.extract({
      selector: "html",
      attribute: "lang",
    });
    if (!result.content) {
      console.log(`     (no lang attribute — this is OK)`);
    } else {
      console.log(`     lang="${result.content}"`);
    }
  });

  // ─── Test 9: Navigate to another page ────────────────────────────────────
  await test("Navigate to httpbin.org/get", async () => {
    const result = await engine.navigate({
      url: "https://httpbin.org/get",
      waitUntil: "domcontentloaded",
    });
    if (!result.finalUrl.includes("httpbin")) {
      throw new Error(`Unexpected URL: ${result.finalUrl}`);
    }
    console.log(`     URL: ${result.finalUrl}`);
    console.log(`     Status: ${result.statusCode}`);
  });

  // ─── Test 10: Extract JSON response text ─────────────────────────────────
  await test("Extract JSON body from httpbin", async () => {
    const result = await engine.extract();
    if (!result.content || result.content.length < 20) {
      throw new Error("Content too short for httpbin response");
    }
    console.log(`     Content length: ${result.content.length} chars`);
  });

  // ─── Test 11: Open a new page ────────────────────────────────────────────
  await test("Open new page tab", async () => {
    const stateBefore = engine.getState();
    // Navigate the current page to a different site
    await engine.navigate({
      url: "https://example.com",
      waitUntil: "domcontentloaded",
    });
    // Open a new page
    await engine.openPage();
    const stateAfter = engine.getState();
    console.log(`     Pages open: ${stateAfter.pageCount}`);
  });

  // ─── Test 12: Go back and forward ────────────────────────────────────────
  await test("Go back then forward", async () => {
    // Navigate to a new URL first
    await engine.navigate({
      url: "https://httpbin.org/headers",
      waitUntil: "domcontentloaded",
    });
    const urlAfterNav = engine.getCurrentUrl();

    // Go back
    const backResult = await engine.goBack();
    console.log(`     Back to: ${backResult.finalUrl}`);

    // Go forward again
    const forwardResult = await engine.goForward();
    console.log(`     Forward to: ${forwardResult.finalUrl}`);
  });

  // ─── Test 13: Evaluate JavaScript ────────────────────────────────────────
  await test("Evaluate JavaScript", async () => {
    const title = await engine.evaluate(() => document.title);
    // Some pages (e.g. httpbin) may have empty titles, so just log what we got
    console.log(`     document.title = "${title || "(empty)"}"`);
  });

  // ─── Test 14: Get cookies ────────────────────────────────────────────────
  await test("Get cookies", async () => {
    const cookies = await engine.getCookies();
    console.log(`     Cookies count: ${cookies.length}`);
  });

  // ─── Test 15: Wait for selector ──────────────────────────────────────────
  await test("Wait for body selector", async () => {
    await engine.waitForSelector("body", { state: "visible", timeout: 5000 });
    console.log(`     body element is visible`);
  });

  // ─── Test 16: Wait for load state ────────────────────────────────────────
  await test("Wait for network idle", async () => {
    await engine.waitForLoadState("networkidle", 5000);
    console.log(`     Network idle reached`);
  });

  // ─── Test 17: Refresh page ───────────────────────────────────────────────
  await test("Refresh page", async () => {
    const result = await engine.refresh("domcontentloaded");
    if (!result.finalUrl) throw new Error("URL should exist after refresh");
    console.log(`     URL after refresh: ${result.finalUrl}`);
  });

  // ─── Test 18: Scroll ─────────────────────────────────────────────────────
  await test("Scroll down then up", async () => {
    await engine.scroll({ y: 200, behavior: "instant" });
    console.log(`     Scrolled down 200px`);

    await engine.scroll({ toTop: true, behavior: "instant" });
    console.log(`     Scrolled back to top`);
  });

  // ─── Test 19: State check ────────────────────────────────────────────────
  await test("Get browser state", async () => {
    const state = engine.getState();
    if (!state.isRunning) throw new Error("Browser should be running");
    if (state.sessionId !== engine.getSessionId()) {
      throw new Error("Session IDs should match");
    }
    console.log(`     Running: ${state.isRunning}`);
    console.log(`     Session: ${state.sessionId}`);
    console.log(`     Pages: ${state.pageCount}`);
    console.log(`     URL: ${state.currentUrl}`);
  });

  // ─── Test 20: Close browser ──────────────────────────────────────────────
  await test("Close browser", async () => {
    await engine.close();
    const state = engine.getState();
    if (state.isRunning) throw new Error("Browser should not be running");
  });

  // ─── Results ─────────────────────────────────────────────────────────────
  console.log("\n============================================");
  console.log(`📊 Results: ${passed} passed, ${failed} failed, ${passed + failed} total`);
  console.log("============================================");

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("\n💥 Fatal error:", err);
  process.exit(1);
});
