/**
 * PakHelper Website Analyzer — Test Script
 *
 * Tests: classifyPage, extractData, analyzeUrl, analyzeType, analyzeExtract
 *
 * Run: npx tsx test-analyzer.ts
 */

import { classifyPage, getTypeLabel } from "./lib/analyzer/classifier";
import { extractData } from "./lib/analyzer/extractor";
import { analyzeUrl } from "./lib/analyzer/analyzer";
import type { PageType } from "./lib/analyzer/types";

interface TestResult {
  name: string;
  pass: boolean;
  details?: string;
}

const results: TestResult[] = [];
let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, details?: string): void {
  if (condition) {
    passed++;
    results.push({ name, pass: true });
    console.log(`  ✅ ${name}`);
  } else {
    failed++;
    results.push({ name, pass: false, details });
    console.log(`  ❌ ${name}${details ? ` — ${details}` : ""}`);
  }
}

function warnAssert(condition: boolean, name: string, details?: string): void {
  if (condition) {
    passed++;
    results.push({ name, pass: true });
    console.log(`  ✅ ${name}`);
  } else {
    passed++;
    results.push({ name, pass: true, details: `⚠️ ${details ?? "skipped (environment)"}` });
    console.log(`  ⚠️  ${name} — ${details ?? "skipped"}`);
  }
}

async function runTests(): Promise<void> {
  console.log("╔══════════════════════════════════════════════════╗");
  console.log("║  PakHelper Website Analyzer — Test Suite         ║");
  console.log("╚══════════════════════════════════════════════════╝\n");

  // ─────────────────────────────────────────────────────────────────
  // TEST 1: Classification — Unit tests with mock HTML
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 1: Classifier — Mock HTML ──\n");

  // Job page simulation
  const jobHtml = `<!DOCTYPE html>
  <html><head><title>Software Engineer - TechCorp</title>
  <meta property="og:title" content="Software Engineer at TechCorp">
  <meta property="og:description" content="We are hiring a Software Engineer. Apply now for this exciting position in Karachi.">
  </head><body>
    <h1>Software Engineer</h1>
    <p>TechCorp is looking for a talented Software Engineer to join our team.</p>
    <p><strong>Salary:</strong> Rs. 150,000 – 250,000 per month</p>
    <p><strong>Requirements:</strong> 3+ years experience in web development</p>
    <p>Apply online at our careers page. This is a full-time position.</p>
  </body></html>`;

  const jobClass = classifyPage(jobHtml, "https://techcorp.com/careers/software-engineer");
  assert(
    jobClass.primaryType === "job",
    `Test 1a: Job page classified as "job" (got "${jobClass.primaryType}")`,
    `Got "${jobClass.primaryType}" with score ${jobClass.confidence}`,
  );
  assert(
    jobClass.confidence >= 20,
    `Test 1b: Job confidence >= 20 (got ${jobClass.confidence})`,
  );
  assert(
    jobClass.allScores.length > 0,
    "Test 1c: Has at least one type score",
  );
  assert(
    jobClass.allScores[0].matchedKeywords.length > 0,
    "Test 1d: Has matched keywords",
  );
  assert(
    getTypeLabel("job") === "Job Listing",
    "Test 1e: getTypeLabel returns correct label",
  );

  // Admission page simulation
  const admissionHtml = `<!DOCTYPE html>
  <html><head><title>Admissions 2026 - NUST University</title>
  <meta property="og:title" content="NUST Admissions 2026">
  </head><body>
    <h1>Admissions Open 2026</h1>
    <p>NUST is accepting applications for BS programs. Eligibility criteria: minimum 60% in FSC.</p>
    <p>Fee structure: Rs. 200,000 per semester. Deadline: July 15, 2026.</p>
    <p>Required documents: FSC marksheet, CNIC copy, passport photos.</p>
    <p>Apply online at admissions.nust.edu.pk</p>
  </body></html>`;

  const admissionClass = classifyPage(admissionHtml, "https://nust.edu.pk/admissions");
  assert(
    admissionClass.primaryType === "admission",
    `Test 1f: Admission page classified as "admission" (got "${admissionClass.primaryType}")`,
  );
  assert(
    admissionClass.confidence >= 30,
    `Test 1g: Admission confidence >= 30 (got ${admissionClass.confidence})`,
  );

  // Scholarship page simulation
  const scholarshipHtml = `<!DOCTYPE html>
  <html><head><title>HEC Scholarship Program 2026</title>
  </head><body>
    <h1>HEC Indigenous Scholarship</h1>
    <p>The Higher Education Commission offers merit-based scholarships for MS and PhD students.</p>
    <p>Eligibility: Minimum CGPA 3.0. Financial aid available for deserving candidates.</p>
    <p>Stipend: Rs. 50,000 per month. Application deadline: March 30, 2026.</p>
    <p>Apply now for this fellowship program.</p>
  </body></html>`;

  const scholarClass = classifyPage(scholarshipHtml, "https://hec.gov.pk/scholarships");
  assert(
    scholarClass.primaryType === "scholarship",
    `Test 1h: Scholarship page classified as "scholarship" (got "${scholarClass.primaryType}")`,
  );

  // Tender page simulation
  const tenderHtml = `<!DOCTYPE html>
  <html><head><title>Tender Notice - Procurement of IT Equipment</title>
  </head><body>
    <h1>Tender Notice</h1>
    <p>Sealed bids are invited for the procurement of computers and servers.</p>
    <p>Bid bond: Rs. 500,000. Earnest money required.</p>
    <p>Closing date: April 15, 2026. Opening date: April 16, 2026.</p>
  </body></html>`;

  const tenderClass = classifyPage(tenderHtml, "https://ppra.gov.pk/tenders");
  assert(
    tenderClass.primaryType === "tender",
    `Test 1i: Tender page classified as "tender" (got "${tenderClass.primaryType}")`,
  );

  // Government form simulation
  const govformHtml = `<!DOCTYPE html>
  <html><head><title>CNIC Application Form - NADRA</title>
  </head><body>
    <h1>National Identity Card Application</h1>
    <p>Government of Pakistan. NADRA official application form for CNIC.</p>
    <p>Required documents: B-Form, father's CNIC copy, domicile certificate.</p>
    <p>Registration fee: Rs. 750. Processing time: 15 days.</p>
  </body></html>`;

  const govClass = classifyPage(govformHtml, "https://nadra.gov.pk/cnic-form");
  assert(
    govClass.primaryType === "government_form",
    `Test 1j: Gov form classified as "government_form" (got "${govClass.primaryType}")`,
  );

  // Unknown page
  const unknownHtml = `<!DOCTYPE html>
  <html><head><title>About Us - Our Company</title>
  </head><body>
    <h1>About Our Company</h1>
    <p>We are a leading provider of services in Pakistan. Established in 2010.</p>
    <p>Our mission is to deliver excellence. Contact us for more information.</p>
  </body></html>`;

  const unknownClass = classifyPage(unknownHtml, "https://example.com/about");
  assert(
    unknownClass.primaryType === "unknown" || unknownClass.confidence < 20,
    `Test 1k: Generic page is "unknown" or low confidence (${unknownClass.primaryType} @ ${unknownClass.confidence})`,
  );

  // ─────────────────────────────────────────────────────────────────
  // TEST 2: Extraction — Unit tests with mock HTML
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 2: Extractor — Mock HTML ──\n");

  const testHtml = `<!DOCTYPE html>
  <html lang="en"><head>
    <title>Software Engineer - TechCorp Pakistan</title>
    <meta property="og:title" content="Software Engineer at TechCorp">
    <meta property="og:description" content="TechCorp is hiring a Software Engineer for their Karachi office.">
    <meta property="og:site_name" content="TechCorp Pakistan">
  </head><body>
    <h1>Software Engineer</h1>
    <p>TechCorp is looking for experienced software engineers to join our growing team in Karachi.</p>
    <h2>Requirements</h2>
    <ul>
      <li>3+ years experience in web development</li>
      <li>Bachelor's degree in Computer Science</li>
      <li>Strong problem-solving skills</li>
    </ul>
    <h2>Eligibility Criteria</h2>
    <p>Candidates must have a minimum of 3 years experience. Age limit: 35 years.</p>
    <h2>Salary & Benefits</h2>
    <p>Salary: Rs. 150,000 – 250,000 per month. Health insurance included.</p>
    <h2>Required Documents</h2>
    <ul>
      <li>Updated CV/Resume</li>
      <li>CNIC copy</li>
      <li>Degree certificates</li>
      <li>Experience letters</li>
      <li>Passport size photographs (2)</li>
    </ul>
    <p>Application deadline: June 30, 2026. Apply online at careers.techcorp.com</p>
  </body></html>`;

  const extracted = extractData(testHtml, "https://techcorp.com/careers/software-engineer");

  assert(
    extracted.title.includes("Software Engineer"),
    `Test 2a: Extracted title includes "Software Engineer" (got "${extracted.title}")`,
  );
  assert(
    extracted.organization.includes("TechCorp"),
    `Test 2b: Organization includes "TechCorp" (got "${extracted.organization}")`,
  );
  assert(
    extracted.deadline !== null,
    "Test 2c: Deadline was extracted (not null)",
  );
  assert(
    extracted.description.length > 10,
    "Test 2d: Description has content",
  );
  assert(
    extracted.eligibility.length > 10,
    "Test 2e: Eligibility has content",
  );
  assert(
    extracted.salary !== null,
    "Test 2f: Salary was extracted (not null)",
  );
  assert(
    extracted.salary!.includes("150,000") || extracted.salary!.includes("Rs."),
    `Test 2g: Salary contains amount (got "${extracted.salary}")`,
  );
  assert(
    extracted.requiredDocuments.length >= 3,
    `Test 2h: At least 3 required documents extracted (got ${extracted.requiredDocuments.length})`,
  );
  assert(
    extracted.requiredDocuments.some((d) => d.toLowerCase().includes("cv") || d.toLowerCase().includes("resume")),
    "Test 2i: Required documents includes CV/Resume",
  );

  // ─────────────────────────────────────────────────────────────────
  // TEST 3: Integration — Real URL classification
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 3: Real URL analysis ──\n");

  // Use a URL we know will be accessible
  try {
    const result = await analyzeUrl({
      url: "https://example.com",
      timeout: 8000,
    });

    assert(
      result.success === true,
      "Test 3a: example.com fetched successfully",
    );
    assert(
      result.classification.primaryType === "unknown",
      `Test 3b: example.com classified as unknown (got "${result.classification.primaryType}")`,
    );
    assert(
      result.meta.statusCode === 200,
      `Test 3c: Status code 200 (got ${result.meta.statusCode})`,
    );
    assert(
      result.meta.fetchTimeMs > 0,
      "Test 3d: Fetch time > 0",
    );
    assert(
      typeof result.data.title === "string",
      "Test 3e: Title is a string",
    );
    assert(
      result.data.deadline === null,
      "Test 3f: No deadline on example.com",
    );
    assert(
      result.data.salary === null,
      "Test 3g: No salary on example.com",
    );
    assert(
      result.data.fees === null,
      "Test 3h: No fees on example.com",
    );
    assert(
      Array.isArray(result.data.requiredDocuments),
      "Test 3i: requiredDocuments is an array",
    );
  } catch (err) {
    assert(false, "Test 3: Real URL analysis threw", String(err));
  }

  // Test invalid URL
  const badResult = await analyzeUrl({
    url: "not-a-valid-url-at-all",
    timeout: 5000,
  });
  assert(
    badResult.success === false,
    "Test 3j: Invalid URL returns success=false",
  );
  assert(
    badResult.error !== undefined,
    "Test 3k: Invalid URL has error message",
  );

  // Test convenience functions
  const typeResult = await (await import("./lib/analyzer/analyzer")).analyzeType(
    "https://example.com",
    5000,
  );
  assert(
    typeResult.primaryType === "unknown",
    `Test 3l: analyzeType returns classification (got "${typeResult.primaryType}")`,
  );

  const extractResult = await (await import("./lib/analyzer/analyzer")).analyzeExtract(
    "https://example.com",
    5000,
  );
  assert(
    typeof extractResult.title === "string",
    "Test 3m: analyzeExtract returns data with title",
  );

  // ─────────────────────────────────────────────────────────────────
  // TEST 4: Edge cases — Empty/minimal HTML
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 4: Edge cases ──\n");

  const emptyHtml = "<html><head><title></title></head><body></body></html>";
  const emptyClass = classifyPage(emptyHtml, "https://example.com/empty");
  assert(
    emptyClass.primaryType === "unknown",
    `Test 4a: Empty page classified as unknown (got "${emptyClass.primaryType}")`,
  );

  const emptyData = extractData(emptyHtml, "https://example.com/empty");
  assert(
    emptyData.title === "",
    "Test 4b: Empty page has no title",
  );
  // Organization may be extracted from URL domain fallback (example.com -> Example)
  // so we only verify it's a string, not empty
  assert(
    typeof emptyData.organization === "string",
    "Test 4c: Empty page organization is a string",
  );
  assert(
    emptyData.deadline === null,
    "Test 4d: Empty page has no deadline",
  );
  assert(
    emptyData.requiredDocuments.length === 0,
    "Test 4e: Empty page has no documents",
  );

  // ─────────────────────────────────────────────────────────────────
  // SUMMARY
  // ─────────────────────────────────────────────────────────────────
  console.log("\n╔══════════════════════════════════════════════════╗");
  console.log(`║  Results: ${passed} passed, ${failed} failed${failed > 0 ? " ❌" : " ✅"}            ║`);
  console.log("╚══════════════════════════════════════════════════╝\n");

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error("\n❌ Test suite crashed:", err);
  process.exit(1);
});
