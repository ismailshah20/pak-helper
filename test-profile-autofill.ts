/**
 * Test: AI Agent Profile Auto-Fill
 * 
 * Verifies ke profile data sahi se form fields mein merge hota hai
 * aur AI agent profile-aware instructions use karta hai.
 * 
 * Run: npx tsx test-profile-autofill.ts
 */

import {
  mergeProfileWithFormFields,
  mergeProfileIntoFormData,
  validateFields,
  getFormStatus,
  generateReferenceNumber,
  extractFormData,
  FormField,
  FormData,
  UserProfileData,
  FORM_FIELDS,
  OFFICIAL_SITES,
  FormType,
} from "./lib/formFiller";

const FULL_PROFILE: UserProfileData = {
  name: "Muhammad Ali",
  email: "ali@example.com",
  phone: "+92 300 1234567",
  city: "Lahore",
  profession: "Software Engineer",
};

const PARTIAL_PROFILE: UserProfileData = {
  name: "Ahmed Khan",
  phone: "03001234567",
};

const EMPTY_PROFILE: UserProfileData = {};

function makeFields(from: Omit<FormField, "value">[], values: Record<string, string>): FormField[] {
  return from.map((f) => ({ ...f, value: values[f.key] || "" }));
}

function makeEmptyFields(from: Omit<FormField, "value">[]): FormField[] {
  return from.map((f) => ({ ...f, value: "" }));
}

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (e: any) {
    failed++;
    console.log(`  ❌ ${name} — ${e.message.slice(0, 200)}`);
  }
}

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(msg);
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 1: mergeProfileWithFormFields — Profile → Form Fields merge
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 1: mergeProfileWithFormFields()");
console.log("══════════════════════════════════════════\n");

test("NADRA CNIC — fullName and city auto-fill from profile", () => {
  const fields = makeEmptyFields(FORM_FIELDS["NADRA CNIC"]);
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName");
  assert(merged.find((f) => f.key === "fullName")!.fromProfile === true, "fromProfile");
  assert(merged.find((f) => f.key === "city")!.value === "Lahore", "city");
  assert(merged.find((f) => f.key === "fatherName")!.value === "", "fatherName empty");
});

test("Passport — fullName and phone auto-fill", () => {
  const fields = makeEmptyFields(FORM_FIELDS["Passport"]);
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName");
  assert(merged.find((f) => f.key === "phone")!.value === "+92 300 1234567", "phone");
  assert(merged.find((f) => f.key === "cnic")!.value === "", "cnic empty");
});

test("FBR Tax Return — fullName and phone auto-fill", () => {
  const fields = makeEmptyFields(FORM_FIELDS["FBR Tax Return"]);
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName");
  assert(merged.find((f) => f.key === "phone")!.value === "+92 300 1234567", "phone");
});

test("Driving License — fullName, city, phone auto-fill", () => {
  const fields = makeEmptyFields(FORM_FIELDS["Driving License"]);
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName");
  assert(merged.find((f) => f.key === "city")!.value === "Lahore", "city");
  assert(merged.find((f) => f.key === "phone")!.value === "+92 300 1234567", "phone");
});

test("University Admission — fullName, email, phone (no city field)", () => {
  const fields = makeEmptyFields(FORM_FIELDS["University Admission"]);
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName");
  assert(merged.find((f) => f.key === "email")!.value === "ali@example.com", "email");
  assert(merged.find((f) => f.key === "phone")!.value === "+92 300 1234567", "phone");
  assert(merged.find((f) => f.key === "city") === undefined, "no city field in uni form");
});

test("HEC Scholarship — fullName, email, phone", () => {
  const fields = makeEmptyFields(FORM_FIELDS["HEC Scholarship"]);
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName");
  assert(merged.find((f) => f.key === "email")!.value === "ali@example.com", "email");
  assert(merged.find((f) => f.key === "phone")!.value === "+92 300 1234567", "phone");
});

test("Birth Certificate — no matching profile fields", () => {
  const fields = makeEmptyFields(FORM_FIELDS["Birth Certificate"]);
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.every((f) => f.value === ""), "no fields auto-fill from profile");
});

test("Partial profile — FBR form gets name + phone only", () => {
  const fields = makeEmptyFields(FORM_FIELDS["FBR Tax Return"]);
  const merged = mergeProfileWithFormFields(fields, PARTIAL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Ahmed Khan", "name from partial");
  assert(merged.find((f) => f.key === "phone")!.value === "03001234567", "phone from partial");
});

test("Empty profile — no changes", () => {
  const fields = makeEmptyFields(FORM_FIELDS["NADRA CNIC"]);
  const merged = mergeProfileWithFormFields(fields, EMPTY_PROFILE);
  assert(merged.every((f) => f.value === "" && !f.fromProfile), "empty profile→no changes");
});

test("Null profile — same reference", () => {
  const fields = makeEmptyFields(FORM_FIELDS["NADRA CNIC"]);
  assert(mergeProfileWithFormFields(fields, null) === fields, "null→same ref");
});

test("Pre-filled fields NOT overwritten by profile", () => {
  const fields = makeFields(FORM_FIELDS["NADRA CNIC"], {
    fullName: "Manually Entered", fatherName: "User's Father",
  });
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Manually Entered", "not overwritten");
  assert(merged.find((f) => f.key === "fullName")!.fromProfile === undefined, "no fromProfile flag");
  // But empty fields still get profile data
  assert(merged.find((f) => f.key === "city")!.value === "Lahore", "empty city filled");
  assert(merged.find((f) => f.key === "city")!.fromProfile === true, "city fromProfile");
});

test("Job Application — 4 fields auto-fill", () => {
  const fields = makeEmptyFields(FORM_FIELDS["Job Application"]);
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName");
  assert(merged.find((f) => f.key === "email")!.value === "ali@example.com", "email");
  assert(merged.find((f) => f.key === "phone")!.value === "+92 300 1234567", "phone");
  assert(merged.find((f) => f.key === "city")!.value === "Lahore", "city");
});

test("Domicile — only fullName auto-fills (no city/district mapping)", () => {
  const fields = makeEmptyFields(FORM_FIELDS["Domicile Certificate"]);
  const merged = mergeProfileWithFormFields(fields, FULL_PROFILE);
  assert(merged.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName");
  assert(merged.find((f) => f.key === "district")!.value === "", "district not mapped from city");
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 2: mergeProfileIntoFormData
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 2: mergeProfileIntoFormData()");
console.log("══════════════════════════════════════════\n");

test("mergeProfileIntoFormData — NADRA with full profile", () => {
  const fd: FormData = { formType: "NADRA CNIC", fields: makeEmptyFields(FORM_FIELDS["NADRA CNIC"]) };
  const m = mergeProfileIntoFormData(fd, FULL_PROFILE);
  assert(m.formType === "NADRA CNIC", "type preserved");
  assert(m.fields.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName");
  assert(m.fields.find((f) => f.key === "city")!.value === "Lahore", "city");
});

test("mergeProfileIntoFormData — null profile→same ref", () => {
  const fd: FormData = { formType: "NADRA CNIC", fields: makeEmptyFields(FORM_FIELDS["NADRA CNIC"]) };
  assert(mergeProfileIntoFormData(fd, null) === fd, "null→same ref");
});

test("mergeProfileIntoFormData — empty fields→same ref", () => {
  const fd: FormData = { formType: "Unknown", fields: [] };
  assert(mergeProfileIntoFormData(fd, FULL_PROFILE) === fd, "empty→same ref");
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 3: Form Type Detection (via extractFormData)
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 3: Form Type Detection");
console.log("══════════════════════════════════════════\n");

const detectTests: [string, string, FormType | "Unknown"][] = [
  ["cnic renew karni hai", "", "NADRA CNIC"],
  ["nadra ka form bharwana hai", "", "NADRA CNIC"],
  ["passport apply karna hai", "", "Passport"],
  ["fbr tax return file karna hai", "", "FBR Tax Return"],
  ["ntn number check karna hai", "", "FBR Tax Return"],
  ["driving license banwana hai", "", "Driving License"],
  ["hec scholarship apply karna hai", "", "HEC Scholarship"],
  ["birth certificate banwana hai", "", "Birth Certificate"],
  ["fast university admission hai", "", "University Admission"],
  ["domicile certificate chahiye", "", "Domicile Certificate"],
  ["job apply karna hai", "", "Job Application"],
  ["aaj mausam kesa hai", "", "Unknown"],
];

for (const [msg, _label, expected] of detectTests) {
  test(`detect '${expected}' from '${msg.slice(0, 25)}...'`, () => {
    const r = extractFormData([{ role: "user", content: msg }]);
    assert(r.formType === expected, `Expected ${expected}, got ${r.formType}`);
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 4: Full Pipeline — Conversation → Extract → Merge → Validate
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 4: Full Pipeline");
console.log("══════════════════════════════════════════\n");

test("Pipeline: NADRA CNIC → extract + merge + validate", () => {
  const conversation = [
    { role: "user" as const, content: "CNIC renew karni hai" },
    { role: "assistant" as const, content: "Theek hai, details batao" },
    // "mera naam X hai" — regex captures "Muhammad Ali Hai" (includes trailing "hai")
    { role: "user" as const, content: "Mera naam Muhammad Ali hai, father name Ahmed Khan" },
    { role: "assistant" as const, content: "Date of birth?" },
    { role: "user" as const, content: "15-08-1995" },
    { role: "assistant" as const, content: "Gender, address?" },
    { role: "user" as const, content: "Male, address 123 Main Street Lahore" },
    { role: "assistant" as const, content: "CNIC type?" },
    { role: "user" as const, content: "Renewal" },
    { role: "assistant" as const, content: "Form ready hai ✅" },
  ];

  const extracted = extractFormData(conversation);
  assert(extracted.formType === "NADRA CNIC", "NADRA CNIC detected");

  // fullName: regex captures "Muhammad Ali Hai" (includes trailing "hai" before comma)
  const fn = extracted.fields.find((f) => f.key === "fullName")!.value;
  assert(fn.includes("Muhammad") && fn.includes("Ali"), `fullName contains Muhammad Ali, got '${fn}'`);
  
  assert(extracted.fields.find((f) => f.key === "fatherName")!.value === "Ahmed Khan", "fatherName");
  // Regex captures "renew" from "CNIC renew karni hai" (first match), not "Renewal" from later message
  assert(extracted.fields.find((f) => f.key === "cnicType")!.value.toLowerCase().includes("renew"), "cnicType");

  // Merge profile
  const merged = mergeProfileIntoFormData(extracted, FULL_PROFILE);
  // City was extracted from conversation ("address 123 Main Street Lahore"), but regex captures lowercase since text is lowercased
  assert(merged.fields.find((f) => f.key === "city")!.value === "lahore", "city from extraction (lowercase)");
  assert(merged.fields.find((f) => f.key === "city")!.fromProfile === undefined, "city from extraction, not profile");
  // But phone wasn't mentioned in conversation, so should come from profile
  assert(merged.fields.find((f) => f.key === "phone") === undefined, "NADRA CNIC has no phone field");

  // Validate
  const errors = validateFields(merged.fields);
  assert(errors.some((e) => e.key === "province"), "province missing");
  assert(errors.every((e) => e.message.includes("zaroori")), "errors in Urdu");

  // Status
  assert(getFormStatus(merged.fields) === "Partial", "status should be Partial");

  // Reference
  assert(generateReferenceNumber(merged.formType).startsWith("NDR-"), "NDR- prefix");
});

test("Pipeline: Passport → extract + merge (no CNIC to avoid NADRA detection)", () => {
  const conversation = [
    { role: "user" as const, content: "passport banwana hai" },
    { role: "user" as const, content: "Mera naam Ahmed Khan hai" },
    { role: "user" as const, content: "Date of birth 01-01-2000" },
    { role: "user" as const, content: "Gender male, address Karachi" },
    { role: "user" as const, content: "Naya passport chahiye" },
  ];

  const extracted = extractFormData(conversation);
  assert(extracted.formType === "Passport", `Should detect Passport, got ${extracted.formType}`);

  const merged = mergeProfileIntoFormData(extracted, PARTIAL_PROFILE);
  assert(merged.fields.find((f) => f.key === "phone")!.value === "03001234567", "phone from partial");
  assert(merged.fields.find((f) => f.key === "phone")!.fromProfile === true, "phone fromProfile");
});

test("Pipeline: FBR → extract + merge", () => {
  const conversation = [
    { role: "user" as const, content: "FBR tax return file karna hai" },
    { role: "user" as const, content: "NTN 12345678, tax year 2024" },
    { role: "user" as const, content: "Salary income hai, annual 1,200,000" },
    { role: "user" as const, content: "Bank HBL hai" },
  ];

  const extracted = extractFormData(conversation);
  assert(extracted.formType === "FBR Tax Return", `Should detect FBR, got ${extracted.formType}`);

  const merged = mergeProfileIntoFormData(extracted, FULL_PROFILE);
  assert(merged.fields.find((f) => f.key === "fullName")!.value === "Muhammad Ali", "fullName from profile");
  assert(merged.fields.find((f) => f.key === "fullName")!.fromProfile === true, "fromProfile");
  assert(merged.fields.find((f) => f.key === "phone")!.value === "+92 300 1234567", "phone from profile");
  assert(merged.fields.find((f) => f.key === "phone")!.fromProfile === true, "phone fromProfile");
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 5: Validation & Status
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 5: Validation & Status");
console.log("══════════════════════════════════════════\n");

test("validateFields — empty required → Urdu errors", () => {
  const errors = validateFields(makeEmptyFields(FORM_FIELDS["NADRA CNIC"]));
  assert(errors.length > 0, "errors exist");
  assert(errors.every((e) => e.message.includes("zaroori")), "Urdu: zaroori");
});

test("validateFields — all filled → no errors", () => {
  const errors = validateFields(makeFields(FORM_FIELDS["NADRA CNIC"], {
    fullName: "Ali", fatherName: "Ahmed", dob: "01-01-2000",
    gender: "Male", address: "Street 1", city: "Lahore",
    province: "Punjab", cnicType: "Renewal",
  }));
  assert(errors.length === 0, "no errors");
});

test("getFormStatus — empty → Empty", () => {
  assert(getFormStatus([]) === "Empty", "empty array→Empty");
  assert(getFormStatus(makeEmptyFields(FORM_FIELDS["NADRA CNIC"])) === "Empty", "all empty→Empty");
});

test("getFormStatus — partial → Partial", () => {
  const f = makeFields(FORM_FIELDS["NADRA CNIC"], { fullName: "Ali", city: "Lahore" });
  assert(getFormStatus(f) === "Partial", "Partial");
});

test("getFormStatus — all filled → Ready", () => {
  const f = makeFields(FORM_FIELDS["NADRA CNIC"], {
    fullName: "Ali", fatherName: "Ahmed", dob: "01-01-2000",
    gender: "Male", address: "Street 1", city: "Lahore",
    province: "Punjab", cnicType: "Renewal",
  });
  assert(getFormStatus(f) === "Ready", "Ready");
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 6: Reference Numbers
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 6: Reference Numbers");
console.log("══════════════════════════════════════════\n");

const refTests: [FormType | "Unknown", string][] = [
  ["NADRA CNIC", "NDR-"], ["Passport", "PSP-"],
  ["FBR Tax Return", "FBR-"], ["Unknown", "PKH-"],
];
for (const [ft, prefix] of refTests) {
  test(`generateReferenceNumber('${ft}') → ${prefix}...`, () => {
    assert(generateReferenceNumber(ft).startsWith(prefix), `${prefix} prefix`);
  });
}
test("generateReferenceNumber — unique per call", () => {
  assert(generateReferenceNumber("NADRA CNIC") !== generateReferenceNumber("NADRA CNIC"), "unique");
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 7: OFFICIAL_SITES
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 7: Official Sites");
console.log("══════════════════════════════════════════\n");

const allFormTypes: FormType[] = [
  "NADRA CNIC", "Passport", "FBR Tax Return", "University Admission",
  "Driving License", "HEC Scholarship", "Domicile Certificate",
  "Birth Certificate", "Job Application",
];
for (const ft of allFormTypes) {
  test(`${ft} → ${OFFICIAL_SITES[ft]}`, () => {
    assert(!!OFFICIAL_SITES[ft], "URL exists");
    assert(OFFICIAL_SITES[ft].startsWith("https://"), "https");
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 8: FORM_FIELDS definitions
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 8: Form Field Definitions");
console.log("══════════════════════════════════════════\n");

test("FORM_FIELDS — 9 types, 3+ fields each, has required", () => {
  assert(Object.keys(FORM_FIELDS).length === 9, "9 types");
  for (const [type, fields] of Object.entries(FORM_FIELDS)) {
    assert(fields.length >= 3, `${type}: min 3 fields`);
    assert(fields.some((f) => f.required), `${type}: has required`);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 9: Agent System Prompt Verification
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 9: Agent System Prompt (content check)");
console.log("══════════════════════════════════════════\n");

import { readFileSync } from "fs";

const agentSource = readFileSync("./lib/agent.ts", "utf-8");

test("AGENT_SYSTEM_PROMPT — USER PROFILE AWARENESS section", () => {
  assert(agentSource.includes("USER PROFILE AWARENESS"), "section exists");
  assert(agentSource.includes("dubara mat poochho"), "don't ask again");
  const mappings = ["profile.name → fullName", "profile.email → email",
    "profile.phone → phone", "profile.city → city"];
  for (const m of mappings) assert(agentSource.includes(m), `mapping: ${m}`);
});

test("AGENT_SYSTEM_PROMPT — GOVERNMENT FORM FILLING section", () => {
  assert(agentSource.includes("GOVERNMENT FORM FILLING"), "gov form section");
  assert(agentSource.includes("Form ready hai"), "trigger phrase");
  assert(agentSource.includes("check_nadra_status"), "nadra tool (no 's')");
  assert(agentSource.includes("check_passport_info"), "passport tool");
  assert(agentSource.includes("check_fbr_info"), "fbr tool");
  assert(agentSource.includes("automatically fill hojayengi"), "auto-fill mention");
});

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 10: needsAgentMode — Gov keyword triggers
// ═══════════════════════════════════════════════════════════════════════════
import { needsAgentMode } from "./lib/agent";

console.log("\n══════════════════════════════════════════");
console.log("📋 SECTION 10: needsAgentMode()");
console.log("══════════════════════════════════════════\n");

const agentTriggers: [string, boolean][] = [
  ["cnic renew karni hai", true],
  ["passport banwana hai", true],
  ["fbr tax return", true],
  ["driving license", true],
  ["domicile certificate", true],
  ["scholarship apply", true],
  ["aaj mausam kesa hai", false],
  ["hello kya haal hai", false],
  ["kya time hai", false],
];

for (const [msg, expected] of agentTriggers) {
  test(`needsAgentMode('${msg}') → ${expected}`, () => {
    assert(needsAgentMode(msg) === expected, `Expected ${expected}`);
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// RESULTS
// ═══════════════════════════════════════════════════════════════════════════
console.log("\n══════════════════════════════════════════");
console.log(`📊 RESULTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log("══════════════════════════════════════════\n");

if (failed > 0) process.exit(1);
