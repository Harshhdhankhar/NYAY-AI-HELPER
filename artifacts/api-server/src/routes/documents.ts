import { Router, type IRouter } from "express";
import multer from "multer";
import Groq from "groq-sdk";
import {
  GenerateDocumentBody,
  GenerateDocumentResponse,
  ExportDocumentPdfBody,
} from "@workspace/api-zod";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["text/plain", "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword"];
    if (allowed.includes(file.mimetype) || file.originalname.endsWith(".txt") || file.originalname.endsWith(".pdf") || file.originalname.endsWith(".docx")) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type. Please upload PDF, DOCX, or TXT."));
    }
  },
});

const router: IRouter = Router();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ─── Document Templates ───────────────────────────────────────────────

const TEMPLATES: Record<string, {
  title: string;
  requiredFields: string[];
  optionalFields: string[];
  defaultClauses: string[];
}> = {
  nda: {
    title: "Non-Disclosure Agreement (NDA)",
    requiredFields: ["disclosingParty", "receivingParty", "purpose", "duration", "jurisdiction"],
    optionalFields: ["effectiveDate", "confidentialityScope", "returnClause"],
    defaultClauses: [
      "Definition of Confidential Information",
      "Obligations of Receiving Party",
      "Exclusions from Confidential Information",
      "Term and Termination",
      "Remedies",
      "Governing Law",
      "Entire Agreement",
    ],
  },
  service_agreement: {
    title: "Service Agreement",
    requiredFields: ["serviceProvider", "client", "servicesDescription", "fees", "paymentTerms", "startDate", "endDate"],
    optionalFields: ["jurisdiction", "terminationNotice", "intellectualProperty"],
    defaultClauses: [
      "Scope of Services",
      "Payment Terms",
      "Intellectual Property Rights",
      "Confidentiality",
      "Termination",
      "Limitation of Liability",
      "Governing Law and Jurisdiction",
    ],
  },
  bail_application: {
    title: "Bail Application",
    requiredFields: ["applicantName", "fatherName", "address", "caseNumber", "policeStation", "courtName", "chargesDescription", "groundsForBail"],
    optionalFields: ["suretyName", "suretyAddress", "previousBailHistory"],
    defaultClauses: [
      "Details of Arrest",
      "Grounds for Bail",
      "Personal Background",
      "No Flight Risk",
      "Surety Details",
      "Undertaking",
      "Prayer",
    ],
  },
};

function buildDocumentContent(
  docType: string,
  fields: Array<{ key: string; value: string }>,
  selectedClauses: string[]
): string {
  const template = TEMPLATES[docType];
  if (!template) return "";

  const fieldMap: Record<string, string> = {};
  fields.forEach(({ key, value }) => {
    fieldMap[key] = value;
  });

  const today = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const clauses = selectedClauses.length > 0 ? selectedClauses : template.defaultClauses;

  if (docType === "nda") {
    return `NON-DISCLOSURE AGREEMENT

This Non-Disclosure Agreement ("Agreement") is entered into as of ${fieldMap.effectiveDate || today} ("Effective Date") by and between:

DISCLOSING PARTY: ${fieldMap.disclosingParty || "[DISCLOSING PARTY NAME]"}
RECEIVING PARTY: ${fieldMap.receivingParty || "[RECEIVING PARTY NAME]"}

PURPOSE: ${fieldMap.purpose || "[PURPOSE OF DISCLOSURE]"}

NOW, THEREFORE, in consideration of the mutual covenants and agreements hereinafter set forth, the parties agree as follows:

${clauses.map((clause, i) => generateNDAClause(i + 1, clause, fieldMap)).join("\n\n")}

TERM: This Agreement shall remain in effect for ${fieldMap.duration || "[DURATION]"}.

GOVERNING LAW: This Agreement shall be governed by the laws of ${fieldMap.jurisdiction || "India"}.

IN WITNESS WHEREOF, the parties hereto have executed this Agreement as of the date first written above.

DISCLOSING PARTY:
_______________________
${fieldMap.disclosingParty || "[Name]"}
Date: ________________

RECEIVING PARTY:
_______________________
${fieldMap.receivingParty || "[Name]"}
Date: ________________`;
  }

  if (docType === "service_agreement") {
    return `SERVICE AGREEMENT

This Service Agreement ("Agreement") is made and entered into as of ${fieldMap.startDate || today} by and between:

SERVICE PROVIDER: ${fieldMap.serviceProvider || "[SERVICE PROVIDER]"}
CLIENT: ${fieldMap.client || "[CLIENT NAME]"}

${clauses.map((clause, i) => generateServiceClause(i + 1, clause, fieldMap)).join("\n\n")}

FEES: ${fieldMap.fees || "[FEES]"}
PAYMENT TERMS: ${fieldMap.paymentTerms || "[PAYMENT TERMS]"}
TERM: From ${fieldMap.startDate || "[START DATE]"} to ${fieldMap.endDate || "[END DATE]"}

GOVERNING LAW: This Agreement shall be governed by the laws of ${fieldMap.jurisdiction || "India"}.

IN WITNESS WHEREOF, the parties have executed this Agreement as of the date first above written.

SERVICE PROVIDER:
_______________________
${fieldMap.serviceProvider || "[Name]"}
Date: ________________

CLIENT:
_______________________
${fieldMap.client || "[Name]"}
Date: ________________`;
  }

  if (docType === "bail_application") {
    return `IN THE ${(fieldMap.courtName || "[COURT NAME]").toUpperCase()}

APPLICATION FOR BAIL

IN THE MATTER OF:
${fieldMap.applicantName || "[APPLICANT NAME]"} ... APPLICANT/ACCUSED

FIR/CASE NO.: ${fieldMap.caseNumber || "[CASE NUMBER]"}
POLICE STATION: ${fieldMap.policeStation || "[POLICE STATION]"}

APPLICATION UNDER SECTION 437/439 OF THE CODE OF CRIMINAL PROCEDURE, 1973

MOST RESPECTFULLY SHOWETH:

1. DETAILS OF APPLICANT:
   The applicant, ${fieldMap.applicantName || "[NAME]"}, son/daughter of ${fieldMap.fatherName || "[FATHER'S NAME]"}, residing at ${fieldMap.address || "[ADDRESS]"}, is currently in judicial custody in connection with the above-mentioned case.

2. CHARGES:
   ${fieldMap.chargesDescription || "[DESCRIPTION OF CHARGES]"}

${clauses.slice(2).map((clause, i) => `${i + 3}. ${clause.toUpperCase()}:\n   ${generateBailClause(clause, fieldMap)}`).join("\n\n")}

GROUNDS FOR BAIL:
${fieldMap.groundsForBail || "[GROUNDS FOR BAIL]"}

PRAYER:
It is, therefore, most respectfully prayed that this Hon'ble Court may be pleased to grant bail to the applicant on such terms and conditions as this Hon'ble Court may deem fit and proper in the interest of justice.

APPLICANT THROUGH COUNSEL

Place: ${fieldMap.jurisdiction || "[PLACE]"}
Date: ${today}`;
  }

  return "";
}

function generateNDAClause(num: number, clause: string, fields: Record<string, string>): string {
  const clauses: Record<string, string> = {
    "Definition of Confidential Information": `${num}. DEFINITION OF CONFIDENTIAL INFORMATION\nFor purposes of this Agreement, "Confidential Information" means any data or information that is proprietary to the Disclosing Party and not generally known to the public, including but not limited to business strategies, technical data, trade secrets, and know-how relating to ${fields.purpose || "the disclosed subject matter"}.`,
    "Obligations of Receiving Party": `${num}. OBLIGATIONS OF RECEIVING PARTY\nThe Receiving Party agrees to: (a) hold the Confidential Information in strict confidence; (b) not to disclose the Confidential Information to any third parties; (c) use the Confidential Information solely for the purpose of ${fields.purpose || "the stated purpose"}.`,
    "Exclusions from Confidential Information": `${num}. EXCLUSIONS\nThis Agreement imposes no obligations with respect to information that: (a) is or becomes publicly known through no breach of this Agreement; (b) was rightfully received from a third party without restriction; (c) is required to be disclosed by law or court order.`,
    "Term and Termination": `${num}. TERM AND TERMINATION\nThis Agreement shall commence on the Effective Date and shall remain in force for ${fields.duration || "the agreed period"}, unless terminated earlier by mutual written consent of both parties.`,
    "Remedies": `${num}. REMEDIES\nThe Receiving Party acknowledges that any breach of this Agreement may cause irreparable harm to the Disclosing Party, for which monetary damages would be inadequate. The Disclosing Party shall be entitled to seek equitable relief, including injunction and specific performance.`,
    "Governing Law": `${num}. GOVERNING LAW\nThis Agreement shall be governed by and construed in accordance with the laws of ${fields.jurisdiction || "India"}. Any disputes shall be subject to the exclusive jurisdiction of the courts in ${fields.jurisdiction || "India"}.`,
    "Entire Agreement": `${num}. ENTIRE AGREEMENT\nThis Agreement constitutes the entire agreement between the parties with respect to the subject matter hereof and supersedes all prior negotiations, representations, or agreements.`,
  };
  return clauses[clause] || `${num}. ${clause.toUpperCase()}\n[Standard clause for ${clause}]`;
}

function generateServiceClause(num: number, clause: string, fields: Record<string, string>): string {
  const clauses: Record<string, string> = {
    "Scope of Services": `${num}. SCOPE OF SERVICES\nThe Service Provider agrees to provide the following services to the Client: ${fields.servicesDescription || "[SERVICES DESCRIPTION]"}. Any additional services not specified herein shall require a written amendment to this Agreement.`,
    "Payment Terms": `${num}. PAYMENT TERMS\nThe Client agrees to pay ${fields.fees || "[FEES]"} as compensation for the services rendered. Payment shall be made as follows: ${fields.paymentTerms || "[PAYMENT TERMS]"}.`,
    "Intellectual Property Rights": `${num}. INTELLECTUAL PROPERTY\nAll work product, deliverables, and intellectual property created by the Service Provider in connection with this Agreement shall be owned by the Client upon full payment of all fees due.`,
    "Confidentiality": `${num}. CONFIDENTIALITY\nBoth parties agree to maintain the confidentiality of all proprietary information exchanged during the course of this Agreement and not to disclose such information to third parties without prior written consent.`,
    "Termination": `${num}. TERMINATION\nEither party may terminate this Agreement by providing ${fields.terminationNotice || "30 days"} written notice to the other party. In case of material breach, the non-breaching party may terminate immediately upon written notice.`,
    "Limitation of Liability": `${num}. LIMITATION OF LIABILITY\nIn no event shall either party be liable to the other for any indirect, incidental, special, or consequential damages arising out of or related to this Agreement, even if advised of the possibility of such damages.`,
    "Governing Law and Jurisdiction": `${num}. GOVERNING LAW\nThis Agreement shall be governed by the laws of ${fields.jurisdiction || "India"}. Any dispute arising hereunder shall be subject to the exclusive jurisdiction of courts in ${fields.jurisdiction || "India"}.`,
  };
  return clauses[clause] || `${num}. ${clause.toUpperCase()}\n[Standard clause for ${clause}]`;
}

function generateBailClause(clause: string, fields: Record<string, string>): string {
  const map: Record<string, string> = {
    "Personal Background": `The applicant is a law-abiding citizen with deep roots in the community. He/she has strong family ties and is not a flight risk. The applicant has been cooperating fully with the investigation.`,
    "No Flight Risk": `The applicant has no intention of absconding and undertakes to remain available for all proceedings. The applicant has surrendered his/her passport and agrees to any conditions imposed by this Hon'ble Court.`,
    "Surety Details": `Surety: ${fields.suretyName || "[SURETY NAME]"}, residing at ${fields.suretyAddress || "[SURETY ADDRESS]"}, offers to stand as surety for the applicant.`,
    "Undertaking": `The applicant undertakes to: (a) not tamper with evidence; (b) not contact prosecution witnesses; (c) appear before the Court/Police as and when required; (d) not leave the jurisdiction without prior permission of the Court.`,
    "Prayer": `In view of the above, the applicant most humbly prays that this Hon'ble Court may be pleased to enlarge the applicant on bail in the interest of justice.`,
  };
  return map[clause] || `[Standard content for ${clause}]`;
}

// ─── Redaction ───────────────────────────────────────────────────────

function redactSensitiveInfo(text: string): { redacted: string; count: number } {
  let count = 0;
  let redacted = text;

  const patterns: Array<[RegExp, string]> = [
    [/\b\d{4}\s?\d{4}\s?\d{4}\b/g, "[AADHAAR]"],
    [/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, "[PAN]"],
    [/\b[6-9]\d{9}\b/g, "[PHONE]"],
    [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, "[EMAIL]"],
    [/\b\d{6}\b/g, "[PIN]"],
  ];

  for (const [pattern, replacement] of patterns) {
    const matches = text.match(pattern);
    if (matches) {
      count += matches.length;
      redacted = redacted.replace(pattern, replacement);
    }
  }

  return { redacted, count };
}

// ─── Routes ──────────────────────────────────────────────────────────

router.post("/documents/generate", async (req, res): Promise<void> => {
  const parsed = GenerateDocumentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { documentType, fields, selectedClauses } = parsed.data;

  try {
    const content = buildDocumentContent(documentType, fields, selectedClauses || []);
    const template = TEMPLATES[documentType];

    const response = GenerateDocumentResponse.parse({
      documentType,
      title: template?.title || documentType,
      content,
      clauses: selectedClauses?.length ? selectedClauses : (template?.defaultClauses || []),
      fields,
    });

    res.json(response);
  } catch (err) {
    req.log.error({ err }, "Document generation error");
    res.status(500).json({ error: "Document generation failed" });
  }
});

router.post("/documents/pdf", async (req, res): Promise<void> => {
  const parsed = ExportDocumentPdfBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { content, title } = parsed.data;

  try {
    // Generate PDF using HTML + basic styling (no Puppeteer needed for prototype)
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${title}</title>
<style>
  body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; font-size: 12pt; line-height: 1.6; color: #000; }
  h1 { text-align: center; font-size: 16pt; margin-bottom: 24px; }
  pre { white-space: pre-wrap; font-family: Arial, sans-serif; }
  .footer { position: fixed; bottom: 20px; width: 100%; text-align: center; font-size: 9pt; color: #666; border-top: 1px solid #ccc; padding-top: 8px; }
</style>
</head>
<body>
<pre>${content}</pre>
<div class="footer">Generated by NyayAI | For informational purposes only | Not legal advice</div>
</body>
</html>`;

    // Use puppeteer if available, otherwise return the HTML as PDF-like response
    try {
      const puppeteer = await import("puppeteer");
      const browser = await puppeteer.default.launch({
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
      });
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "networkidle0" });
      const pdfBuffer = await page.pdf({
        format: "A4",
        margin: { top: "20mm", bottom: "20mm", left: "20mm", right: "20mm" },
        printBackground: true,
      });
      await browser.close();
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${title.replace(/\s+/g, "_")}.pdf"`);
      res.send(Buffer.from(pdfBuffer));
    } catch {
      // Fallback: return HTML as text/html for download
      const buf = Buffer.from(html, "utf-8");
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${title.replace(/\s+/g, "_")}.html"`);
      res.send(buf);
    }
  } catch (err) {
    req.log.error({ err }, "PDF export error");
    res.status(500).json({ error: "PDF export failed" });
  }
});

// ─── Shared AI analysis function ─────────────────────────────────────

async function runAiAnalysis(
  text: string,
  filename: string,
  logger: { info: (msg: string) => void; error: (obj: unknown, msg: string) => void }
): Promise<object> {
  const { redacted, count } = redactSensitiveInfo(text);
  const docSnippet = redacted.slice(0, 4000);

  logger.info(`Sending ${docSnippet.length} chars to AI for: ${filename}`);

  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "system",
        content: `You are an expert Indian legal document analyst with deep knowledge of Indian contract law, CPC, IPC, Transfer of Property Act, and consumer protection laws.

Respond with ONLY a JSON object — no markdown, no code fences, no commentary before or after the JSON.

JSON schema:
{
  "documentType": "<detected type, e.g. Rental Agreement>",
  "confidence": <0.0-1.0>,
  "clauses": [{"title": "<name>", "content": "<one-sentence summary>", "risk": "<safe|moderate|high>"}],
  "riskScore": <0-100>,
  "riskLevel": "<safe|moderate|high_risk>",
  "missingClauses": ["<clause name>"],
  "complianceIssues": ["<issue>"],
  "summary": "<2-3 sentence plain English summary>",
  "recommendations": ["<actionable step>"],
  "redactedCount": ${count},
  "wasRedacted": ${count > 0}
}`,
      },
      {
        role: "user",
        content: `Analyze this Indian legal document. Find 3-7 key clauses with risk levels, identify 2-4 missing important clauses, list compliance issues under Indian law, and give 3-5 actionable recommendations.

FILE: ${filename}

DOCUMENT TEXT:
${docSnippet}`,
      },
    ],
    max_tokens: 2048,
    temperature: 0.15,
  });

  const aiContent = completion.choices[0]?.message?.content ?? "";
  const jsonMatch = aiContent.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error(`AI returned no JSON. Raw: ${aiContent.slice(0, 200)}`);

  const aiResult = JSON.parse(jsonMatch[0]);

  return {
    documentType: aiResult.documentType || "Legal Document",
    confidence: typeof aiResult.confidence === "number" ? Math.min(1, Math.max(0, aiResult.confidence)) : 0.75,
    clauses: Array.isArray(aiResult.clauses)
      ? aiResult.clauses.map((c: { title?: string; content?: string; risk?: string }) => ({
          title: String(c.title || "Clause"),
          content: String(c.content || ""),
          risk: ["safe", "moderate", "high"].includes(c.risk ?? "") ? c.risk : "moderate",
        }))
      : [],
    riskScore: typeof aiResult.riskScore === "number" ? Math.min(100, Math.max(0, aiResult.riskScore)) : 50,
    riskLevel: ["safe", "moderate", "high_risk"].includes(aiResult.riskLevel) ? aiResult.riskLevel : "moderate",
    missingClauses: Array.isArray(aiResult.missingClauses) ? aiResult.missingClauses.map(String) : [],
    complianceIssues: Array.isArray(aiResult.complianceIssues) ? aiResult.complianceIssues.map(String) : [],
    summary: String(aiResult.summary || "Document analyzed successfully."),
    recommendations: Array.isArray(aiResult.recommendations) ? aiResult.recommendations.map(String) : [],
    redactedCount: count,
    wasRedacted: count > 0,
  };
}

// ─── Text extraction from buffer ─────────────────────────────────────

async function extractText(buffer: Buffer, mimetype: string, originalname: string): Promise<string> {
  const ext = originalname.toLowerCase().split(".").pop() ?? "";

  // PDF
  if (mimetype === "application/pdf" || ext === "pdf") {
    const pdfParse = (await import("pdf-parse")).default;
    const data = await pdfParse(buffer);
    return data.text;
  }

  // DOCX
  if (
    mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mimetype === "application/msword" ||
    ext === "docx" || ext === "doc"
  ) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  // Plain text
  return buffer.toString("utf-8");
}

// ─── Routes ──────────────────────────────────────────────────────────

// Real file upload endpoint (multipart/form-data)
router.post(
  "/documents/analyze",
  upload.single("file"),
  async (req, res): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ error: "No file uploaded. Please attach a file with field name 'file'." });
        return;
      }

      req.log.info(`Received file: ${req.file.originalname} (${req.file.mimetype}, ${req.file.size} bytes)`);

      let rawText: string;
      try {
        rawText = await extractText(req.file.buffer, req.file.mimetype, req.file.originalname);
      } catch (extractErr) {
        req.log.error({ err: extractErr }, "Text extraction failed");
        res.status(422).json({ error: `Text extraction failed: ${extractErr instanceof Error ? extractErr.message : String(extractErr)}` });
        return;
      }

      req.log.info(`Extracted ${rawText.length} chars from ${req.file.originalname}`);

      // Sanitize: remove control characters
      const sanitized = rawText
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      if (sanitized.length < 30) {
        res.status(422).json({
          error:
            "The file appears to be empty or contains no readable text. Scanned image PDFs are not supported — please use text-based PDFs or .txt files.",
        });
        return;
      }

      const result = await runAiAnalysis(sanitized, req.file.originalname, req.log);
      res.json(result);
    } catch (err) {
      req.log.error({ err }, "Document analysis error");
      res.status(500).json({ error: `Analysis failed: ${err instanceof Error ? err.message : "Unknown error"}` });
    }
  }
);

// Test endpoint — uses hardcoded sample text to verify AI pipeline
router.get("/test-analyzer", async (req, res): Promise<void> => {
  const sampleText = `This Non-Disclosure Agreement ("Agreement") is entered into as of 1st January 2024 between Tech Solutions Pvt Ltd ("Disclosing Party") and Innovate Labs Pvt Ltd ("Receiving Party"). The Receiving Party agrees to keep all confidential information strictly confidential for a period of 3 years. The Receiving Party shall not disclose any confidential information to third parties without prior written consent. The agreement is governed by the laws of India and disputes shall be resolved in Mumbai courts. No indemnification clause is included. The agreement does not contain any non-compete clause.`;

  try {
    const result = await runAiAnalysis(sampleText, "test-nda.txt", req.log);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ success: false, error: String(err) });
  }
});

export default router;
