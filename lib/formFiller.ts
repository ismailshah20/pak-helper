// ─── Form Types ──────────────────────────────────────────────────────────────
export type FormType =
  | "NADRA CNIC"
  | "Passport"
  | "FBR Tax Return"
  | "University Admission"
  | "Driving License"
  | "HEC Scholarship"
  | "Domicile Certificate"
  | "Birth Certificate"
  | "Job Application";

export interface FormField {
  key: string;
  label: string;
  value: string;
  required: boolean;
  /** True if this field was pre-filled from user profile */
  fromProfile?: boolean;
}

export interface FormData {
  formType: FormType | "Unknown";
  fields: FormField[];
}

export interface ValidationError {
  key: string;
  message: string;
}

export interface UserProfileData {
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  profession?: string;
}

// ─── Official Government Sites ────────────────────────────────────────────────
export const OFFICIAL_SITES: Record<FormType, string> = {
  "NADRA CNIC": "https://id.nadra.gov.pk",
  Passport: "https://dgip.gov.pk",
  "FBR Tax Return": "https://iris.fbr.gov.pk",
  "University Admission": "https://hec.edu.pk",
  "Driving License": "https://ntrc.gov.pk",
  "HEC Scholarship": "https://hec.edu.pk/scholarships",
  "Domicile Certificate": "https://punjab.gov.pk",
  "Birth Certificate": "https://nadra.gov.pk",
  "Job Application": "https://pakhelper.vercel.app/jobs",
};

// ─── Form Field Registries ────────────────────────────────────────────────────
export const FORM_FIELDS: Record<FormType, Omit<FormField, "value">[]> = {
  "Job Application": [
    { key: "fullName", label: "Pura Naam", required: true },
    { key: "email", label: "Email Address", required: true },
    { key: "phone", label: "Phone Number", required: true },
    { key: "city", label: "Shehar", required: true },
    { key: "coverLetter", label: "Cover Letter / Apna Baare Mein", required: true },
    { key: "experience", label: "Experience (years)", required: true },
    { key: "expectedSalary", label: "Salary Ki Umeed (Rs.)", required: false },
    { key: "availability", label: "Kab Join Kar Sakte Hain", required: true },
    { key: "skills", label: "Skills (comma separated)", required: false },
    { key: "linkedin", label: "LinkedIn URL / Portfolio", required: false },
  ],
  "NADRA CNIC": [
    { key: "fullName", label: "Pura Naam", required: true },
    { key: "fatherName", label: "Walid Ka Naam", required: true },
    { key: "dob", label: "Date of Birth", required: true },
    { key: "gender", label: "Gender", required: true },
    { key: "address", label: "Ghar Ka Pata", required: true },
    { key: "city", label: "Shehar", required: true },
    { key: "province", label: "Suba", required: true },
    { key: "cnicType", label: "CNIC Type (Naya/Renewal/Lost)", required: true },
  ],
  Passport: [
    { key: "fullName", label: "Pura Naam (English mein)", required: true },
    { key: "cnic", label: "CNIC Number", required: true },
    { key: "dob", label: "Date of Birth", required: true },
    { key: "gender", label: "Gender", required: true },
    { key: "address", label: "Ghar Ka Pata", required: true },
    { key: "phone", label: "Phone Number", required: true },
    { key: "passportType", label: "Passport Type (Naya/Renewal/Urgent)", required: true },
  ],
  "FBR Tax Return": [
    { key: "fullName", label: "Pura Naam", required: true },
    { key: "cnic", label: "CNIC Number", required: true },
    { key: "ntn", label: "NTN Number", required: false },
    { key: "taxYear", label: "Tax Year", required: true },
    { key: "incomeType", label: "Income Type (Salary/Business)", required: true },
    { key: "annualIncome", label: "Saalana Amdani (Rs.)", required: true },
    { key: "bankName", label: "Bank Ka Naam", required: false },
    { key: "phone", label: "Phone Number", required: true },
  ],
  "University Admission": [
    { key: "fullName", label: "Pura Naam", required: true },
    { key: "fatherName", label: "Walid Ka Naam", required: true },
    { key: "cnic", label: "CNIC/B-Form Number", required: true },
    { key: "dob", label: "Date of Birth", required: true },
    { key: "university", label: "University Ka Naam", required: true },
    { key: "program", label: "Program (BS/MS/PhD)", required: true },
    { key: "department", label: "Department", required: true },
    { key: "matricMarks", label: "Matric Marks / GPA", required: true },
    { key: "interMarks", label: "Inter Marks / GPA", required: true },
    { key: "email", label: "Email Address", required: true },
    { key: "phone", label: "Phone Number", required: true },
  ],
  "Driving License": [
    { key: "fullName", label: "Pura Naam", required: true },
    { key: "cnic", label: "CNIC Number", required: true },
    { key: "dob", label: "Date of Birth", required: true },
    { key: "address", label: "Ghar Ka Pata", required: true },
    { key: "city", label: "Shehar", required: true },
    { key: "licenseType", label: "License Type (Naya/Renewal)", required: true },
    { key: "vehicleType", label: "Vehicle Type (Car/Bike/Both)", required: true },
    { key: "phone", label: "Phone Number", required: true },
  ],
  "HEC Scholarship": [
    { key: "fullName", label: "Pura Naam", required: true },
    { key: "cnic", label: "CNIC Number", required: true },
    { key: "dob", label: "Date of Birth", required: true },
    { key: "university", label: "University", required: true },
    { key: "program", label: "Program", required: true },
    { key: "cgpa", label: "Current CGPA", required: true },
    { key: "familyIncome", label: "Family Ki Amdani (Rs.)", required: true },
    { key: "scholarshipType", label: "Scholarship Type", required: true },
    { key: "phone", label: "Phone Number", required: true },
    { key: "email", label: "Email", required: true },
  ],
  "Domicile Certificate": [
    { key: "fullName", label: "Pura Naam", required: true },
    { key: "fatherName", label: "Walid Ka Naam", required: true },
    { key: "cnic", label: "CNIC Number", required: true },
    { key: "dob", label: "Date of Birth", required: true },
    { key: "address", label: "Maqami Pata", required: true },
    { key: "district", label: "Zila", required: true },
    { key: "province", label: "Suba", required: true },
    { key: "residenceSince", label: "Residence Since (Year)", required: true },
  ],
  "Birth Certificate": [
    { key: "childName", label: "Bachche Ka Naam", required: true },
    { key: "fatherName", label: "Walid Ka Naam", required: true },
    { key: "motherName", label: "Walida Ka Naam", required: true },
    { key: "dob", label: "Date of Birth", required: true },
    { key: "birthPlace", label: "Paidaish Ki Jagah", required: true },
    { key: "fatherCnic", label: "Walid Ka CNIC", required: true },
    { key: "address", label: "Ghar Ka Pata", required: true },
  ],
};

// ─── Profile-to-form-field mapping ──────────────────────────────────────────
// Maps profile data keys to form field keys for automatic pre-filling
const PROFILE_TO_FORM_MAP: Record<string, string[]> = {
  name: ["fullName"],
  email: ["email"],
  phone: ["phone"],
  city: ["city"],
  profession: ["profession", "experience", "skills"],
};

// ─── Merge profile data into form fields ────────────────────────────────────
export function mergeProfileWithFormFields(
  fields: FormField[],
  profile: UserProfileData | null
): FormField[] {
  if (!profile) return fields;

  // Create a reverse map: form field key -> profile key
  const formKeyToProfile: Record<string, string> = {};
  for (const [profileKey, formKeys] of Object.entries(PROFILE_TO_FORM_MAP)) {
    for (const formKey of formKeys) {
      formKeyToProfile[formKey] = profileKey;
    }
  }

  return fields.map((field) => {
    // Don't overwrite if already has a value from conversation
    if (field.value.trim()) return field;

    const profileKey = formKeyToProfile[field.key];
    if (!profileKey) return field;

    const profileValue = (profile as Record<string, string | undefined>)[profileKey];
    if (!profileValue || !profileValue.trim()) return field;

    return {
      ...field,
      value: profileValue.trim(),
      fromProfile: true,
    };
  });
}

// ─── New: merge profile data into FormData directly ─────────────────────────
export function mergeProfileIntoFormData(
  formData: FormData,
  profile: UserProfileData | null
): FormData {
  if (!profile || formData.fields.length === 0) return formData;
  return {
    ...formData,
    fields: mergeProfileWithFormFields(formData.fields, profile),
  };
}

// ─── Detect form type from conversation ───────────────────────────────────────
function detectFormType(text: string): FormType | "Unknown" {
  const lower = text.toLowerCase();

  // ── Priority: Very specific keywords first ─────────────────────────────

  // Birth Certificate (check BEFORE NADRA since both could match "b-form")
  if (
    lower.includes("birth certificate") ||
    lower.includes("child registration") ||
    lower.includes("paidaish") ||
    (lower.includes("b-form") && (lower.includes("birth") || lower.includes("child") || lower.includes("bach"))) ||
    (lower.includes("b form") && (lower.includes("birth") || lower.includes("child") || lower.includes("bach")))
  )
    return "Birth Certificate";

  // University / Admission (check BEFORE "apply" generic keyword)
  if (
    lower.includes("university") ||
    lower.includes("admission") ||
    lower.includes("nust") ||
    lower.includes("fast") ||
    lower.includes("comsats") ||
    lower.includes("college") ||
    lower.includes("admission form") ||
    lower.includes("universty")
  )
    return "University Admission";

  // NADRA / CNIC
  if (
    lower.includes("cnic") ||
    lower.includes("nadra") ||
    lower.includes("شناختی کارڈ") ||
    lower.includes("id card") ||
    lower.includes("identity card") ||
    lower.includes("b-form") ||
    lower.includes("b form")
  )
    return "NADRA CNIC";

  // Passport
  if (
    lower.includes("passport") ||
    lower.includes("dgip") ||
    lower.includes("visa") ||
    lower.includes("travel document")
  )
    return "Passport";

  // HEC / Scholarship (check BEFORE FBR since "hec" could appear with other contexts)
  if (
    lower.includes("scholarship") ||
    /\bhec\b/i.test(lower) ||
    lower.includes("ehsaas") ||
    lower.includes("financial aid") ||
    /\bskolarship\b/i.test(lower) ||
    lower.includes("scholarship form")
  )
    return "HEC Scholarship";

  // FBR / Tax
  if (
    lower.includes("fbr") ||
    lower.includes("tax") ||
    lower.includes("tax return") ||
    lower.includes("ntn") ||
    lower.includes("income tax") ||
    lower.includes("filer") ||
    lower.includes("annual income") ||
    lower.includes("saalana amdani")
  )
    return "FBR Tax Return";

  // Driving License
  if (
    lower.includes("driving") ||
    lower.includes("license") ||
    lower.includes("driving license") ||
    lower.includes("driveing") ||
    lower.includes("dl")
  )
    return "Driving License";

  // Domicile
  if (
    lower.includes("domicile") ||
    lower.includes("domicile certificate")
  )
    return "Domicile Certificate";

  // Job / Naukri (generic keywords like "apply" come last)
  if (
    lower.includes("job") ||
    lower.includes("apply") ||
    lower.includes("application") ||
    lower.includes("naukri") ||
    lower.includes("rozgar") ||
    lower.includes("hiring") ||
    lower.includes("vacancy") ||
    lower.includes("career") ||
    lower.includes("rozee")
  )
    return "Job Application";

  return "Unknown";
}

// ─── Extract field values from conversation ───────────────────────────────────
function extractFieldValues(
  conversation: { role: string; content: string }[],
  fields: Omit<FormField, "value">[]
): FormField[] {
  const fullText = conversation
    .map((m) => m.content)
    .join("\n")
    .toLowerCase();

  return fields.map((field) => {
    let value = "";

    // Try to extract values using heuristics
    const patterns: Record<string, RegExp[]> = {
      // Name fields
      fullName: [
        /(?:mera|mara|apna)\s*(?:naam|nam)\s*(?::|hai)\s*([a-z\u0600-\u06FF\s]+?)(?:\.|\n|,|$|aur|hai)/i,
        /(?:naam|nam|name)\s*[:•]?\s*([a-z\u0600-\u06FF\s]+?)(?:\n|,|\.|$|aur|\||\d)/i,
        /(?:main|mai)\s+([a-z\u0600-\u06FF]{3,}(?:\s+[a-z\u0600-\u06FF]{2,})+?)\s+(?:hoon|hun|hai)/i,
        /full\s*name\s*[:•]?\s*([a-z\s]+)/i,
        /i'm\s+([a-z\s]{3,}?)(?:\.|,|$|and|\n)/i,
        /my name is\s+([a-z\s]{3,}?)(?:\.|,|$|and|\n)/i,
      ],
      fatherName: [
        /(?:walid|father|aba|abu|parent|dad)\s*(?:ka\s*naam|name)?\s*[:•]?\s*([a-z\u0600-\u06FF\s]+?)(?:\n|,|\.|$|aur)/i,
        /father['']s\s*name\s*[:•]?\s*([a-z\s]+?)(?:\n|,|\.|$)/i,
      ],
      motherName: [
        /(?:walida|mother|maa|mama|mom|ammi)\s*(?:ka\s*naam|name)?\s*[:•]?\s*([a-z\u0600-\u06FF\s]+?)(?:\n|,|\.|$|aur)/i,
        /mother['']s\s*name\s*[:•]?\s*([a-z\s]+?)(?:\n|,|\.|$)/i,
      ],
      childName: [
        /(?:bachche|child|beta|beti)\s*(?:ka\s*naam|name)?\s*[:•]?\s*([a-z\u0600-\u06FF\s]+?)(?:\n|,|\.|$|hai)/i,
      ],

      // ID / CNIC
      cnic: [
        /cnic\s*[:#•]?\s*(\d{5}[-\s]?\d{7}[-\s]?\d)/i,
        /cnic\s*[:#•]?\s*(\d{13})/i,
        /nic\s*[:#•]?\s*(\d{5}[-\s]?\d{7}[-\s]?\d)/i,
        /id\s*(?:card|number)?\s*[:#•]?\s*(\d{5}[-\s]?\d{7}[-\s]?\d)/i,
        /(\d{5}[-\s]\d{7}[-\s]\d)/,
        /(\d{13})/,
      ],
      fatherCnic: [
        /(?:walid|father)\s*(?:ka|ke)?\s*cnic\s*[:#•]?\s*(\d{5}[-\s]?\d{7}[-\s]?\d)/i,
        /father['']s\s*cnic\s*[:#•]?\s*(\d{5}[-\s]?\d{7}[-\s]?\d)/i,
      ],

      // Date of Birth
      dob: [
        /(?:dob|date\s*of\s*birth|pedaish|paidaish|birth\s*date)\s*[:•]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
        /(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/,
        /born\s*(?:on|:)?\s*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i,
      ],

      // Email
      email: [
        /([a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,})/i,
        /email\s*[:•]?\s*([a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,})/i,
      ],

      // Phone
      phone: [
        /(\+?92[\s\-]?\d{10})/,
        /(03\d{2}[\s\-]?\d{7})/,
        /phone\s*[:•]?\s*(\+?[\d\s\-]{10,14})/i,
        /mobile\s*[:•]?\s*(\+?[\d\s\-]{10,14})/i,
        /(\d{4}[\s\-]\d{7})/,
      ],

      // City
      city: [
        /(?:shehar|city|shahar)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,20}?)(?:\n|,|\.|$|hai|aur)/i,
        /(?:main|mai)\s*(?:[a-z\u0600-\u06FF\s]*\s+)?(?:rehta|rehti|rahna|rahni)\s*([a-z\u0600-\u06FF]{3,20}?)(?:\s*mein|\s*main|\n|,|\.|$)/i,
        /\b(karachi|lahore|islamabad|rawalpindi|peshawar|quetta|multan|faisalabad|hyderabad|gujranwala|sialkot|sargodha|bahawalpur|sukkur|larkana|abbottabad|murree|gujrat|sheikhupura|jhelum|sahiwal|okara)\b/i,
      ],

      // Address
      address: [
        /(?:address|pata|pata)\s*[:•]?\s*([a-z\u0600-\u06FF0-9\s,\-]+?)(?:\n{2}|$|\.\s*[A-Z]|\n\d)/i,
        /ghar\s*ka\s*pata\s*[:•]?\s*([a-z\u0600-\u06FF0-9\s,\-]+?)(?:\n|$|\.)/i,
      ],

      // Province
      province: [
        /(?:suba|province|provincial)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,20}?)(?:\n|,|\.|$)/i,
        /\b(sindh|punjab|kpk|khyber|balochistan|gilgit|kashmir|islamabad|azad\s*kashmir)\b/i,
      ],

      // Gender
      gender: [
        /(?:gender|jins|sex)\s*[:•]?\s*(male|female|mard|aurat|khawateen)\b/i,
        /\b(male|female|mard|aurat)\b/i,
      ],

      // Financial
      annualIncome: [
        /(?:amdani|income|salary|tankhwah)\s*(?:ki\s*umeed|)\s*[:•]?\s*([\d,]+)\s*(?:rupee|rs|pkr|lakh|thousand|hazar)/i,
        /([\d,]+)\s*(?:lakh|hazar|thousand)\s*(?:rupee|rs|pkr)?\s*(?:amdani|income|salary)/i,
        /(?:annual|saalana)\s*income\s*[:•]?\s*([\d,]+)/i,
      ],
      familyIncome: [
        /(?:family|ghar)\s*(?:ki|ka)?\s*(?:amdani|income)\s*[:•]?\s*([\d,]+)/i,
        /([\d,]+)\s*(?:rupee|rs|pkr)\s*(?:family|ghar)\s*(?:income|amdani)/i,
      ],

      // Education
      cgpa: [
        /(?:cgpa|gpa)\s*[:•]?\s*([\d.]+)/i,
        /([\d]+\.[\d]+)\s*(?:cgpa|gpa)/i,
      ],
      matricMarks: [
        /(?:matric|ssc)\s*(?:marks|number|percentage)\s*[:•]?\s*([\d.]+)/i,
        /([\d.]+)\s*(?:%|percent)\s*(?:matric|ssc)/i,
      ],
      interMarks: [
        /(?:inter|hssc|fsc|f\.sc|fa|f\.a|a-level|alevel)\s*(?:marks|number|percentage)\s*[:•]?\s*([\d.]+)/i,
        /([\d.]+)\s*(?:%|percent)\s*(?:inter|hssc|fsc)/i,
      ],
      matricBoard: [
        /matric\s*(?:board|se)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,30}?)(?:\n|,|\.|$)/i,
        /ssc\s*(?:board|se)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,30}?)(?:\n|,|\.|$)/i,
      ],
      interBoard: [
        /inter\s*(?:board|se)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,30}?)(?:\n|,|\.|$)/i,
        /hssc\s*(?:board|se)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,30}?)(?:\n|,|\.|$)/i,
      ],

      // Job-specific
      coverLetter: [
        /(?:cover|motivation|statement)\s*(?:letter|)\s*[:•]?\s*([\s\S]+?)(?:\n\n|$|\.\s*[A-Z][a-z])/i,
        /apne baare mein\s*[:•]?\s*([\s\S]+?)(?:\n\n|$|\.\s*[A-Z][a-z])/i,
        /apna taaruf\s*[:•]?\s*([\s\S]+?)(?:\n\n|$|\.\s*[A-Z][a-z])/i,
      ],
      experience: [
        /(\d+)\s*(?:year|saal|years|saal)\s*(?:ka|ki)?\s*(?:experience|tajurba|experiance)/i,
        /experience\s*[:•]?\s*(\d+)\s*(?:years|year|saal)?/i,
        /(\d+)\s*saal\s*(?:ka|ki)?\s*(?:tajurba|experience)/i,
      ],
      expectedSalary: [
        /(?:salary|tankhwah|tankhah)\s*(?:ki\s*umeed|expect)?\s*[:•]?\s*([\d,]+)\s*(?:rupee|rs|pkr|lakh|thousand)?/i,
        /([\d,]+)\s*(?:lakh|thousand|hazar)\s*(?:rupee|rs|pkr)?\s*(?:salary|tankhwah|umeed)/i,
        /umeed\s*(?:hai|)\s*[:•]?\s*([\d,]+)/i,
      ],
      availability: [
        /(?:available|join|shuru|start)\s*(?:kar|)\s*(?:sakta|sakti|sakte)?\s*[:•]?\s*([\w\s]{3,30}?)(?:\n|,|\.|$)/i,
        /kab\s*(?:join|start|shuru)\s*(?:kar sakta|kar sakti|kar sakte|karun)?\s*[:?]?\s*([\w\s]{3,30}?)(?:\n|,|\.|$)/i,
      ],
      skills: [
        /(?:skills|maharat|tajurba|expertise)\s*[:•]?\s*([a-z0-9,\s#.+]+)/i,
        /:?\s*([a-z0-9,\s#.+]{5,}?)(?:\.\s|$)/i,
      ],
      linkedin: [
        /(https?:\/\/[\w.\/%\-]*(?:linkedin|portfolio|github)[\w.\/%\-]*)/i,
        /(?:linkedin|portfolio)\s*[:•]?\s*(https?:\/\/[\w.\/%\-]+)/i,
      ],

      // University fields
      university: [
        /(?:university|uni)\s*(?:ka\s*naam|name)?\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,40}?)(?:\n|,|\.|$)/i,
      ],
      program: [
        /(?:program|course|degree|subject)\s*(?:ka\s*naam|name)?\s*[:•]?\s*([a-z0-9\u0600-\u06FF\s.\/]{3,40}?)(?:\n|,|\.|$)/i,
        /(?:bs|ms|phd|b\.s|m\.s|bachelor|master|philosophy)\s+(?:in|of|)\s*([a-z\s]{3,30}?)(?:\n|,|\.|$)/i,
      ],
      department: [
        /(?:department|dept|shoba|section)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,40}?)(?:\n|,|\.|$)/i,
      ],

      // Tax
      ntn: [
        /\b(ntn)\s*[:•]?\s*(\d{5,8})/i,
        /(\d{5,8})\s*(?:ntn|number)/i,
      ],
      taxYear: [
        /(?:tax\s*year|tax\s*return|return\s*year)\s*[:•]?\s*(\d{4})/i,
        /\b(20\d{2})\b/,
      ],
      incomeType: [
        /(?:income\s*type|income\s*source)\s*[:•]?\s*(salary|business|self[- ]employed|freelance|rental|agriculture|pension)/i,
        /\b(salary|business|self[- ]employed|freelance)\b/i,
      ],
      bankName: [
        /(?:bank|bank account)\s*(?:ka\s*naam|name)?\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,40}?)(?:\n|,|\.|$)/i,
      ],

      // Document type
      cnicType: [
        /(?:cnic\s*type|type|purpose)\s*[:•]?\s*(new|naya|renewal|renwal|renew|lost|kho|correction|update|modify)\b/i,
        /\b(naya|renewal|renew|lost|kho gaya|correction)\b/i,
      ],
      passportType: [
        /(?:passport\s*type|type)\s*[:•]?\s*(new|naya|renewal|urgent|fresh|renwal)\b/i,
      ],
      licenseType: [
        /(?:license\s*type|type)\s*[:•]?\s*(new|naya|renewal|fresh|renew)\b/i,
      ],
      vehicleType: [
        /(?:vehicle|type)\s*[:•]?\s*(car|motorcycle|bike|cycle|both|donon|heavy|light|rickshaw)\b/i,
      ],
      scholarshipType: [
        /(?:scholarship)\s*(?:type|ka\s*naam|name)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,30}?)(?:\n|,|\.|$)/i,
      ],

      // Domicile
      district: [
        /(?:zila|district|district)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,25}?)(?:\n|,|\.|$)/i,
      ],
      residenceSince: [
        /(?:residence\s*since|reh\s*rahe|rah\s*rahe|since)\s*[:•]?\s*(\d{4})/i,
      ],

      // Birth
      birthPlace: [
        /(?:birth\s*place|paidaish\s*ki\s*jagah|jagah)\s*[:•]?\s*([a-z\u0600-\u06FF\s]{3,40}?)(?:\n|,|\.|$)/i,
      ],
    };

    const fieldPatterns = patterns[field.key];
    if (fieldPatterns) {
      for (const pattern of fieldPatterns) {
        const match = fullText.match(pattern);
        if (match?.[1]) {
          value = match[1].trim();
          // Remove trailing punctuation
          value = value.replace(/[.,;!?]+$/, "").trim();
          // Capitalize first letter of each word for name fields
          if (["fullName", "fatherName", "motherName", "childName"].includes(field.key)) {
            value = value.replace(/\b\w/g, (c) => c.toUpperCase());
          }
          break;
        }
      }
    }

    return { ...field, value };
  });
}

// ─── Public: Extract full FormData from conversation ─────────────────────────
export function extractFormData(
  conversation: { role: string; content: string }[]
): FormData {
  const allText = conversation.map((m) => m.content).join(" ");
  const formType = detectFormType(allText);

  if (formType === "Unknown") {
    return { formType: "Unknown", fields: [] };
  }

  const fieldDefs = FORM_FIELDS[formType];
  const fields = extractFieldValues(conversation, fieldDefs);

  return { formType, fields };
}

// ─── Validate fields ──────────────────────────────────────────────────────────
export function validateFields(fields: FormField[]): ValidationError[] {
  const errors: ValidationError[] = [];
  for (const field of fields) {
    if (field.required && !field.value.trim()) {
      errors.push({
        key: field.key,
        message: `${field.label} zaroori hai.`,
      });
    }
  }
  return errors;
}

// ─── Get overall form status ──────────────────────────────────────────────────
export function getFormStatus(fields: FormField[]): "Ready" | "Partial" | "Empty" {
  if (fields.length === 0) return "Empty";
  const filled = fields.filter((f) => f.value.trim()).length;
  if (filled === 0) return "Empty";
  if (filled === fields.length) return "Ready";
  return "Partial";
}

// ─── Generate a reference number ─────────────────────────────────────────────
export function generateReferenceNumber(formType: FormType | "Unknown"): string {
  const prefixes: Partial<Record<FormType | "Unknown", string>> = {
    "NADRA CNIC": "NDR",
    Passport: "PSP",
    "FBR Tax Return": "FBR",
    "University Admission": "UNI",
    "Driving License": "DRV",
    "HEC Scholarship": "HEC",
    "Domicile Certificate": "DOM",
    "Birth Certificate": "BCR",
    "Job Application": "JOB",
    Unknown: "PKH",
  };
  const prefix = prefixes[formType] ?? "PKH";
  const ts = Date.now().toString().slice(-8);
  const rand = Math.floor(Math.random() * 900 + 100);
  return `${prefix}-${ts}-${rand}`;
}
