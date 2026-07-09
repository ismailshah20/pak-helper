/**
 * PakHelper AI Field Mapping — Test Script
 *
 * Tests the fuzzy semantic field mapper with no hardcoded 1:1 maps.
 * All matching is done via word overlap, keyword coverage, and Jaccard similarity.
 *
 * Run: npx tsx test-field-mapper.ts
 */

import { mapFields, mapField } from "./lib/field-mapper";
import { tokenize, jaccardSimilarity, inputCoverage, computeMatchScore } from "./lib/field-mapper";
import type { StandardField } from "./lib/field-mapper/types";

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
  console.log("║  PakHelper AI Field Mapping — Test Suite         ║");
  console.log("╚══════════════════════════════════════════════════╝\n");

  // ─────────────────────────────────────────────────────────────────
  // TEST 1: Tokenizer
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 1: Tokenizer ──\n");

  assert(
    tokenize("Applicant Name").join(" ") === "applicant name",
    "Test 1a: 'Applicant Name' → 'applicant name'",
  );
  assert(
    tokenize("mobileNumber").join(" ") === "mobile number",
    "Test 1b: 'mobileNumber' → 'mobile number'",
  );
  assert(
    tokenize("email_address").join(" ") === "email address",
    "Test 1c: 'email_address' → 'email address'",
  );
  assert(
    tokenize("PHONE").join(" ") === "phone",
    "Test 1d: 'PHONE' → 'phone' (lowercase)",
  );
  assert(
    tokenize("").length === 0,
    "Test 1e: Empty string → empty array",
  );
  assert(
    tokenize("a b c").length === 0,
    "Test 1f: Single chars filtered out",
  );
  assert(
    tokenize("work-experience").join(" ") === "work experience",
    "Test 1g: 'work-experience' → 'work experience'",
  );
  assert(
    tokenize("currentAddress").join(" ") === "current address",
    "Test 1h: 'currentAddress' → 'current address'",
  );

  // ─────────────────────────────────────────────────────────────────
  // TEST 2: Jaccard similarity
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 2: Jaccard similarity ──\n");

  assert(
    jaccardSimilarity(["name"], ["name"]) === 1,
    "Test 2a: Identical sets → 1.0",
  );
  assert(
    jaccardSimilarity(["name"], ["phone"]) === 0,
    "Test 2b: Disjoint sets → 0.0",
  );
  assert(
    jaccardSimilarity(["name", "full"], ["name", "applicant"]) > 0,
    "Test 2c: Partial overlap > 0",
  );
  assert(
    jaccardSimilarity(["name", "full", "applicant"], ["name", "full", "applicant"]) === 1,
    "Test 2d: Three identical words → 1.0",
  );
  assert(
    jaccardSimilarity([], ["name"]) === 0,
    "Test 2e: Empty left → 0",
  );
  assert(
    jaccardSimilarity(["name"], []) === 0,
    "Test 2f: Empty right → 0",
  );

  // ─────────────────────────────────────────────────────────────────
  // TEST 3: Input coverage (input-centric keyword scoring)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 3: Input coverage ──\n");

  assert(
    inputCoverage(["name", "full"], ["name", "full", "first", "last", "surname"]) === 1.0,
    "Test 3a: All input words match → 1.0",
  );
  assert(
    inputCoverage(["phone", "mobile"], ["phone", "mobile", "tel", "cell"]) === 1.0,
    "Test 3b: 2/2 input words match → 1.0",
  );
  assert(
    inputCoverage([], ["name", "full"]) === 0,
    "Test 3c: Empty input → 0",
  );
  assert(
    inputCoverage(["name", "full"], []) === 0,
    "Test 3d: Empty standard → 0",
  );
  assert(
    Math.abs(inputCoverage(["name", "full", "applicant", "first", "last", "surname"], ["name", "full", "first", "last", "surname"]) - 5/6) < 0.01,
    `Test 3e: 5/6 input words match → ${5/6} (got ${inputCoverage(["name", "full", "applicant", "first", "last", "surname"], ["name", "full", "first", "last", "surname"])})`,
  );
  assert(
    inputCoverage(["phone", "shoe"], ["phone", "mobile", "tel", "cell"]) === 0.5,
    "Test 3f: Half of input matches → 0.5",
  );
  assert(
    inputCoverage(["unrelated", "xyz"], ["name", "full"]) === 0,
    "Test 3g: No overlap → 0",
  );

  // ─────────────────────────────────────────────────────────────────
  // TEST 4: Field mapping — User's examples
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 4: Field mapping (user examples) ──\n");

  // Example 1: Applicant Name → Full Name
  const result1 = mapField("Applicant Name", "applicant_name");
  assert(
    result1.standardField === "full_name",
    `Test 4a: 'Applicant Name' → full_name (got "${result1.standardField}" @ ${result1.confidence})`,
    JSON.stringify(result1),
  );
  assert(
    result1.matched === true,
    "Test 4b: 'Applicant Name' is matched (confidence >= threshold)",
  );

  // Example 2: Mobile → Phone
  const result2 = mapField("Mobile", "mobile");
  assert(
    result2.standardField === "phone",
    `Test 4c: 'Mobile' → phone (got "${result2.standardField}" @ ${result2.confidence})`,
  );

  // Example 3: Email → Email
  const result3 = mapField("Email", "email_address");
  assert(
    result3.standardField === "email",
    `Test 4d: 'Email' → email (got "${result3.standardField}" @ ${result3.confidence})`,
  );

  // Example 4: Address → Address
  const result4 = mapField("Address", "permanent_address");
  assert(
    result4.standardField === "address",
    `Test 4e: 'Address' → address (got "${result4.standardField}" @ ${result4.confidence})`,
  );

  // Example 5: Education → Education
  const result5 = mapField("Education", "qualification");
  assert(
    result5.standardField === "education",
    `Test 4f: 'Education' → education (got "${result5.standardField}" @ ${result5.confidence})`,
  );

  // Example 6: Experience → Experience
  const result6 = mapField("Experience", "work_experience");
  assert(
    result6.standardField === "experience",
    `Test 4g: 'Experience' → experience (got "${result6.standardField}" @ ${result6.confidence})`,
  );

  // Example 7: CNIC Number → CNIC
  const result7 = mapField("CNIC Number", "cnic_number");
  assert(
    result7.standardField === "cnic",
    `Test 4h: 'CNIC Number' → cnic (got "${result7.standardField}" @ ${result7.confidence})`,
  );
  assert(
    result7.standardLabel === "CNIC",
    `Test 4i: Standard label is 'CNIC' (got "${result7.standardLabel}")`,
  );

  // Example 8: Permanent Address → Address
  const result8 = mapField("Permanent Address", "permanent_address");
  assert(
    result8.standardField === "address",
    `Test 4j: 'Permanent Address' → address (got "${result8.standardField}" @ ${result8.confidence})`,
  );

  // ─────────────────────────────────────────────────────────────────
  // TEST 5: Variations — different label styles, no hardcoding
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 5: Label variations ──\n");

  // These should all map correctly despite different labeling styles
  const nameVariants = [
    ["Full Name", "fullName"],
    ["Your Name", "your_name"],
    ["Candidate Name", "candidate_name"],
    ["Applicant's Name", "applicant_name"],
    ["First Name", "firstName"],
    ["Last Name", "lastName"],
    ["Surname", "surname"],
  ];

  for (const [label, name] of nameVariants) {
    const r = mapField(label, name);
    assert(
      r.standardField === "full_name",
      `Test 5: '${label}'/'${name}' → full_name @ ${r.confidence} (got "${r.standardField}")`,
    );
  }

  const phoneVariants = [
    ["Phone Number", "phone"],
    ["Contact No", "contact_no"],
    ["Cell Number", "cell_number"],
    ["Mobile Phone", "mobilePhone"],
    ["Telephone", "tel"],
  ];

  for (const [label, name] of phoneVariants) {
    const r = mapField(label, name);
    assert(
      r.standardField === "phone",
      `Test 5: '${label}'/'${name}' → phone @ ${r.confidence} (got "${r.standardField}")`,
    );
  }

  const cnicVariants = [
    ["CNIC", "cnic"],
    ["CNIC Number", "cnic_number"],
    ["National ID Card", "national_id"],
    ["ID Card Number", "id_card_number"],
    ["NIC", "nic"],
    ["Identity Number", "identity_no"],
    ["B-Form Number", "b_form"],
  ];

  for (const [label, name] of cnicVariants) {
    const r = mapField(label, name);
    assert(
      r.standardField === "cnic",
      `Test 5: '${label}'/'${name}' → cnic @ ${r.confidence} (got "${r.standardField}")`,
    );
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 6: Batch mapping
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 6: Batch mapping ──\n");

  const batchResult = mapFields({
    fields: [
      { label: "Applicant Name", name: "candidate_name", type: "text" },
      { label: "Mobile Number", name: "mobile", type: "tel" },
      { label: "Email Address", name: "email", type: "email" },
      { label: "Residential Address", name: "address", type: "text" },
      { label: "Highest Degree", name: "education_level", type: "text" },
      { label: "Years of Experience", name: "experience_years", type: "number" },
      { label: "CNIC Number", name: "national_id", type: "text" },
    ],
  });

  assert(
    batchResult.matched.length === 7,
    `Test 6a: All 7 fields matched (got ${batchResult.matched.length})`,
  );
  assert(
    batchResult.unmatched.length === 0,
    `Test 6b: No unmatched fields (got ${batchResult.unmatched.length})`,
  );
  assert(
    batchResult.fields.length === 7,
    `Test 6c: Total fields is 7 (got ${batchResult.fields.length})`,
  );

  // Check specific mappings
  const names = batchResult.matched.map((r) => r.standardField);
  assert(names.includes("full_name"), "Test 6d: full_name is in results");
  assert(names.includes("phone"), "Test 6e: phone is in results");
  assert(names.includes("email"), "Test 6f: email is in results");
  assert(names.includes("address"), "Test 6g: address is in results");
  assert(names.includes("education"), "Test 6h: education is in results");
  assert(names.includes("experience"), "Test 6i: experience is in results");
  assert(names.includes("cnic"), "Test 6j: cnic is in results");

  // ─────────────────────────────────────────────────────────────────
  // TEST 7: Edge cases
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 7: Edge cases ──\n");

  // Empty input
  const emptyResult = mapFields({ fields: [] });
  assert(
    emptyResult.fields.length === 0,
    "Test 7a: Empty input → empty result",
  );

  // Unrelated label
  const unrelated = mapField("Submit Button", "btn_submit");
  assert(
    unrelated.matched === false,
    `Test 7b: 'Submit Button' is unmatched (confidence ${unrelated.confidence} < threshold)`,
  );

  // No label, only name
  const nameOnly = mapField("", "candidateName");
  assert(
    nameOnly.standardField === "full_name",
    `Test 7c: name-only 'candidateName' → full_name (got "${nameOnly.standardField}" @ ${nameOnly.confidence})`,
  );

  // No name, only label
  const labelOnly = mapField("Mobile Phone", "");
  assert(
    labelOnly.standardField === "phone",
    `Test 7d: label-only 'Mobile Phone' → phone (got "${labelOnly.standardField}" @ ${labelOnly.confidence})`,
  );

  // Check standard labels
  assert(
    batchResult.matched.find((r) => r.standardField === "full_name")?.standardLabel === "Full Name",
    "Test 7e: Standard label for full_name is 'Full Name'",
  );
  assert(
    batchResult.matched.find((r) => r.standardField === "phone")?.standardLabel === "Phone",
    "Test 7f: Standard label for phone is 'Phone'",
  );

  // Check CNIC standard label
  const cnicMatch = batchResult.matched.find((r) => r.standardField === "cnic");
  assert(
    cnicMatch?.standardLabel === "CNIC",
    `Test 7g: Standard label for cnic is 'CNIC' (got "${cnicMatch?.standardLabel}")`,
  );

  // ─────────────────────────────────────────────────────────────────
  // TEST 8: No hardcoding verification
  // ─────────────────────────────────────────────────────────────────
  console.log("\n── Test 8: No hardcoding verification ──\n");

  // Verify algorithmic nature by checking the source structure
  const fs = await import("fs");
  const mapperSource = fs.readFileSync("./lib/field-mapper/mapper.ts", "utf-8");

  // Strip comments from source to avoid false positives from JSDoc examples
  const codeOnly = mapperSource
    .replace(/\/\/.*$/gm, "")       // Remove line comments
    .replace(/\/\*[\s\S]*?\*\//g, ""); // Remove block comments

  // Check that mapper.ts does NOT contain a hardcoded 1:1 mapping structure
  // (e.g., `"someField": "standardField"` or dictionary with known field names)
  // After stripping comments, only actual code remains — no JSDoc examples
  const hasFieldToStandardMap = (codeOnly.match(/['"][a-zA-Z_]+['"]\s*:\s*['"](?:full_name|phone|email|address|education|experience)['"]/g) ?? []).length > 5;

  // A legitimate algorithmic mapper would have at most 0-1 such patterns
  // (e.g., in the return object where `standardField` is set)
  // More than 5 would indicate a hardcoded mapping dictionary
  assert(
    !hasFieldToStandardMap,
    `Test 8a: No hardcoded 1:1 field mappings in mapper.ts (after stripping comments)`,
  );

  // Also verify the mapper imports findBestMatch (algorithmic matching)
  assert(
    mapperSource.includes("findBestMatch"),
    "Test 8b: mapper.ts uses findBestMatch algorithmic matching",
  );

  // Verify the similarity file exists and is used
  const similaritySource = fs.readFileSync("./lib/field-mapper/similarity.ts", "utf-8");
  assert(
    similaritySource.includes("STANDARD_KEYWORDS"),
    "Test 8c: similarity.ts uses STANDARD_KEYWORDS (not hardcoded maps)",
  );
  assert(
    similaritySource.includes("jaccardSimilarity") || similaritySource.includes("inputCoverage"),
    "Test 8d: similarity.ts uses algorithmic matching (Jaccard + coverage)",
  );
  assert(
    !similaritySource.includes("const map = {") && !similaritySource.includes("const mapping"),
    `Test 8e: No hardcoded map object in similarity.ts`,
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
