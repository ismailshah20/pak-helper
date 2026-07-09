/**
 * PakHelper Universal Form Detection — Test Script
 *
 * Tests: detectForms, detectFormsFromUrl, all field types,
 *        form grouping, standalone fields, edge cases
 *
 * Run: npx tsx test-form-detector.ts
 */

// Note: Uses cheerio-based form detector (not Playwright) since it tests HTML parsing
export {};
import { detectForms } from "./lib/form-detector/index";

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

async function runTests(): Promise<void> {
  console.log("╔══════════════════════════════════════════════════╗");
  console.log("║  PakHelper Universal Form Detection — Tests      ║");
  console.log("╚══════════════════════════════════════════════════╝\n");

  // ─────────────────────────────────────────────────────────────────
  // TEST 1: All field types in a single form
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 1: All field types ──\n");

  const allTypesHtml = `<!DOCTYPE html>
  <html><head><title>Test Form</title></head><body>
    <form action="/submit" method="POST" id="test-form">
      <label for="name">Full Name</label>
      <input type="text" id="name" name="fullName" required placeholder="Enter name">

      <label for="email">Email Address</label>
      <input type="email" id="email" name="email" required>

      <label for="phone">Phone</label>
      <input type="tel" id="phone" name="phone" placeholder="03XX-XXXXXXX">

      <label for="pwd">Password</label>
      <input type="password" id="pwd" name="password" required minlength="8">

      <label for="dob">Date of Birth</label>
      <input type="date" id="dob" name="dob" required>

      <label for="cv">Upload CV</label>
      <input type="file" id="cv" name="resume" accept=".pdf,.doc">

      <label>Gender</label>
      <input type="radio" name="gender" value="male" checked> Male
      <input type="radio" name="gender" value="female"> Female

      <label>Skills</label>
      <input type="checkbox" name="skills" value="js"> JavaScript
      <input type="checkbox" name="skills" value="ts"> TypeScript

      <label for="city">City</label>
      <select id="city" name="city" required>
        <option value="">Select city</option>
        <option value="karachi">Karachi</option>
        <option value="lahore">Lahore</option>
        <option value="islamabad">Islamabad</option>
      </select>

      <label for="bio">Bio</label>
      <textarea id="bio" name="bio" rows="4" placeholder="Tell us about yourself" maxlength="500"></textarea>

      <label for="age">Age</label>
      <input type="number" id="age" name="age" min="18" max="100" step="1">

      <label for="website">Website</label>
      <input type="url" id="website" name="website">

      <input type="hidden" name="csrf" value="abc123">

      <button type="submit">Submit</button>
    </form>

    <!-- Standalone field outside form -->
    <input type="text" id="search" name="search" placeholder="Search...">
  </body></html>`;

  const result = detectForms({ url: "https://example.com/form", html: allTypesHtml });

  assert(result.success === true, "Test 1a: Detection succeeded");
  assert(result.totalForms === 1, `Test 1b: 1 form detected (got ${result.totalForms})`);
  assert(result.totalFields >= 14, `Test 1c: At least 14 fields (got ${result.totalFields})`);

  // Check form metadata
  const form = result.forms[0];
  assert(form !== undefined, "Test 1d: Form object exists");
  if (form) {
    assert(form.action === "/submit", `Test 1e: Form action is "/submit" (got "${form.action}")`);
    assert(form.method === "POST", `Test 1f: Form method is "POST" (got "${form.method}")`);
    assert(form.id === "test-form", `Test 1g: Form id is "test-form" (got "${form.id}")`);
  }

  // Check specific field types are detected
  const fields = form ? form.fields : result.standaloneFields;
  assert(
    fields.some((f) => f.type === "text" && f.name === "fullName"),
    "Test 1h: Text input detected (fullName)",
  );
  assert(
    fields.some((f) => f.type === "email" && f.name === "email"),
    "Test 1i: Email field detected",
  );
  assert(
    fields.some((f) => f.type === "tel" && f.name === "phone"),
    "Test 1j: Phone/tel field detected",
  );
  assert(
    fields.some((f) => f.type === "password" && f.name === "password"),
    "Test 1k: Password field detected",
  );
  assert(
    fields.some((f) => f.type === "date" && f.name === "dob"),
    "Test 1l: Date field detected",
  );
  assert(
    fields.some((f) => f.type === "file" && f.name === "resume"),
    "Test 1m: File/upload field detected",
  );
  assert(
    fields.some((f) => f.type === "radio" && f.name === "gender"),
    "Test 1n: Radio buttons detected",
  );
  assert(
    fields.some((f) => f.type === "checkbox" && f.name === "skills"),
    "Test 1o: Checkboxes detected",
  );
  assert(
    fields.some((f) => f.type === "select" && f.name === "city"),
    "Test 1p: Select/dropdown detected",
  );
  assert(
    fields.some((f) => f.type === "textarea" && f.name === "bio"),
    "Test 1q: Textarea detected",
  );
  assert(
    fields.some((f) => f.type === "number" && f.name === "age"),
    "Test 1r: Number field detected",
  );
  assert(
    fields.some((f) => f.type === "url" && f.name === "website"),
    "Test 1s: URL field detected",
  );

  // Check field attributes
  const nameField = fields.find((f) => f.name === "fullName");
  assert(nameField?.required === true, "Test 1t: fullName is required");
  assert(nameField?.placeholder === "Enter name", `Test 1u: fullName placeholder "${nameField?.placeholder}"`);
  assert(nameField?.label.includes("Full Name") ?? false, "Test 1v: fullName has label");

  const cityField = fields.find((f) => f.name === "city");
  assert(cityField?.type === "select", "Test 1w: city is a select");
  assert(
    (cityField?.options ?? []).length === 4,
    `Test 1x: city has 4 options (got ${cityField?.options?.length})`,
  );
  assert(
    cityField?.options.includes("Karachi") ?? false,
    "Test 1y: city options include Karachi",
  );

  const ageField = fields.find((f) => f.name === "age");
  assert(ageField?.min === "18", `Test 1z: age min is 18 (got "${ageField?.min}")`);
  assert(ageField?.max === "100", `Test 1za: age max is 100 (got "${ageField?.max}")`);

  const bioField = fields.find((f) => f.name === "bio");
  assert(bioField?.maxLength === 500, `Test 1zb: bio maxLength is 500 (got ${bioField?.maxLength})`);

  const fileField = fields.find((f) => f.name === "resume");
  assert(fileField?.accept === ".pdf,.doc", `Test 1zc: resume accept is ".pdf,.doc" (got "${fileField?.accept}")`);

  const radioField = fields.find((f) => f.name === "gender" && f.value === "male");
  assert(radioField?.checked === true, "Test 1zd: Male radio is checked by default");

  // Check hidden fields excluded (by default)
  assert(
    !fields.some((f) => f.type === "hidden"),
    "Test 1ze: Hidden fields excluded by default",
  );

  // Check standalone field
  assert(
    result.standaloneFields.some((f) => f.name === "search"),
    "Test 1zf: Standalone search field detected",
  );

  // Check summary
  assert(result.summary.text >= 1, "Test 1zg: Summary includes text count");
  assert(result.summary.select >= 1, "Test 1zh: Summary includes select count");
  assert(result.summary.radio >= 1, "Test 1zi: Summary includes radio count");
  assert(result.summary.checkbox >= 1, "Test 1zj: Summary includes checkbox count");

  // ─────────────────────────────────────────────────────────────────
  // TEST 2: Multiple forms on one page
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 2: Multiple forms ──\n");

  const multiFormHtml = `<!DOCTYPE html>
  <html><body>
    <form id="login" action="/login" method="POST">
      <label for="user">Username</label>
      <input type="text" id="user" name="username" required>
      <label for="pass">Password</label>
      <input type="password" id="pass" name="password" required>
    </form>
    <form id="search-form" action="/search" method="GET">
      <input type="text" name="q" placeholder="Search...">
    </form>
    <form id="contact" action="/contact" method="POST">
      <label for="msg">Message</label>
      <textarea id="msg" name="message" required></textarea>
      <input type="email" name="email" required>
    </form>
  </body></html>`;

  const multiResult = detectForms({ url: "https://example.com", html: multiFormHtml });

  assert(multiResult.totalForms === 3, `Test 2a: 3 forms detected (got ${multiResult.totalForms})`);
  assert(multiResult.totalFields === 5, `Test 2b: 5 fields total (got ${multiResult.totalFields})`);

  // Check form IDs
  const loginForm = multiResult.forms.find((f) => f.id === "login");
  const searchForm = multiResult.forms.find((f) => f.id === "search-form");
  const contactForm = multiResult.forms.find((f) => f.id === "contact");

  assert(loginForm !== undefined, "Test 2c: Login form found");
  assert(searchForm !== undefined, "Test 2d: Search form found");
  assert(contactForm !== undefined, "Test 2e: Contact form found");

  if (loginForm) {
    assert(loginForm.fieldCount === 2, `Test 2f: Login has 2 fields (got ${loginForm.fieldCount})`);
    assert(loginForm.requiredCount === 2, `Test 2g: Login has 2 required fields (got ${loginForm.requiredCount})`);
  }

  if (searchForm) {
    assert(searchForm.method === "GET", `Test 2h: Search method is GET (got "${searchForm.method}")`);
    assert(searchForm.fieldCount === 1, `Test 2i: Search has 1 field (got ${searchForm.fieldCount})`);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 3: Form with file upload detection
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 3: File upload detection ──\n");

  const fileFormHtml = `<!DOCTYPE html>
  <html><body>
    <form action="/apply" method="POST" enctype="multipart/form-data">
      <input type="text" name="name">
      <input type="file" name="resume" accept=".pdf">
      <input type="file" name="photo" accept="image/*">
    </form>
  </body></html>`;

  const fileResult = detectForms({ url: "https://example.com", html: fileFormHtml });

  assert(fileResult.totalForms === 1, "Test 3a: 1 form detected");
  if (fileResult.forms[0]) {
    assert(fileResult.forms[0].hasFileUpload === true, "Test 3b: Form has file upload");
    assert(fileResult.forms[0].fieldCount === 3, `Test 3c: 3 fields (got ${fileResult.forms[0].fieldCount})`);
  }
  assert(fileResult.summary.file === 2, `Test 3d: 2 file fields (got ${fileResult.summary.file})`);

  // ─────────────────────────────────────────────────────────────────
  // TEST 4: Edge cases
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 4: Edge cases ──\n");

  // Empty HTML
  const emptyResult = detectForms({ url: "https://example.com", html: "" });
  assert(emptyResult.success === false, "Test 4a: Empty HTML returns success=false");
  assert(emptyResult.totalFields === 0, "Test 4b: Empty HTML has 0 fields");

  // No forms at all
  const noFormHtml = `<!DOCTYPE html><html><body><p>No forms here.</p></body></html>`;
  const noFormResult = detectForms({ url: "https://example.com", html: noFormHtml });
  assert(noFormResult.totalForms === 0, "Test 4c: No forms detected");
  assert(noFormResult.totalFields === 0, "Test 4d: No fields detected");
  assert(noFormResult.standaloneFields.length === 0, "Test 4e: No standalone fields");

  // Include hidden fields
  const hiddenHtml = `<!DOCTYPE html>
  <html><body>
    <form action="/">
      <input type="text" name="visible">
      <input type="hidden" name="token" value="secret">
    </form>
  </body></html>`;

  const hiddenResult = detectForms({ url: "https://example.com", html: hiddenHtml, includeHidden: true });
  assert(hiddenResult.totalFields === 2, `Test 4f: 2 fields with includeHidden (got ${hiddenResult.totalFields})`);
  assert(hiddenResult.summary.hidden === 1, `Test 4g: 1 hidden field (got ${hiddenResult.summary.hidden})`);

  // Exclude hidden fields (default)
  const noHiddenResult = detectForms({ url: "https://example.com", html: hiddenHtml });
  assert(noHiddenResult.totalFields === 1, `Test 4h: 1 field without hidden (got ${noHiddenResult.totalFields})`);

  // Form with no fields
  const emptyFormHtml = `<!DOCTYPE html>
  <html><body>
    <form action="/empty"></form>
  </body></html>`;
  const emptyFormResult = detectForms({ url: "https://example.com", html: emptyFormHtml });
  assert(emptyFormResult.totalForms === 1, "Test 4i: 1 empty form detected");
  assert(emptyFormResult.forms[0]?.fieldCount === 0, "Test 4j: Empty form has 0 fields");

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
