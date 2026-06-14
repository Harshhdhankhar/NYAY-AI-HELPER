import { Router, type IRouter } from "express";
import Groq from "groq-sdk";
import {
  SendChatMessageBody,
  SendChatMessageResponse,
} from "@workspace/api-zod";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const ISSUE_CATEGORIES = [
  "consumer dispute",
  "cybercrime",
  "FIR",
  "rental dispute",
  "property dispute",
  "contract issue",
  "employment issue",
  "legal research",
  "court procedure",
];

const SYSTEM_PROMPT = `You are NyayAI, an expert AI legal assistant specializing in Indian law. You help Indian citizens understand their legal rights and navigate the Indian legal system.

You must respond ONLY in valid JSON with exactly this structure:
{
  "explanation": "Clear, simple explanation of the legal situation in 2-3 paragraphs. Use plain language.",
  "legalReferences": [
    {"title": "Law/Act name", "section": "Section number/name", "description": "Brief description of relevance"}
  ],
  "actionPlan": [
    {"step": 1, "action": "Action title", "detail": "Detailed explanation of the step"}
  ],
  "confidence": "low|medium|high",
  "category": "One of: consumer dispute, cybercrime, FIR, rental dispute, property dispute, contract issue, employment issue, legal research, court procedure"
}

Rules:
- Provide 2-4 relevant legal references (Indian acts/sections)
- Provide 3-5 actionable steps
- Be accurate about Indian law
- Support English, Hindi, and Hinglish queries
- Do NOT fabricate specific case citations
- Confidence: high for clear well-established issues, medium for complex matters, low for ambiguous queries
- Keep explanation in the same language as the query when possible`;

router.post("/chat", async (req, res): Promise<void> => {
  const parsed = SendChatMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { query, language } = parsed.data;

  try {
    const langHint =
      language === "hindi"
        ? " (User is writing in Hindi — respond explanation in Hindi)"
        : language === "hinglish"
          ? " (User is writing in Hinglish — respond explanation in Hinglish)"
          : "";

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Legal query: ${query}${langHint}\n\nProvide a structured legal response in JSON format.`,
        },
      ],
      max_tokens: 2048,
      temperature: 0.3,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      res.status(500).json({ error: "No response from AI" });
      return;
    }

    const aiResponse = JSON.parse(content);

    const response = SendChatMessageResponse.parse({
      explanation:
        aiResponse.explanation || "Unable to process this legal query.",
      legalReferences: aiResponse.legalReferences || [],
      actionPlan: aiResponse.actionPlan || [],
      confidence: ["low", "medium", "high"].includes(aiResponse.confidence)
        ? aiResponse.confidence
        : "medium",
      category: ISSUE_CATEGORIES.includes(aiResponse.category)
        ? aiResponse.category
        : "legal research",
      disclaimer:
        "This platform provides legal drafting assistance and legal guidance for informational purposes only. It does not replace professional legal advice.",
    });

    res.json(response);
  } catch (err) {
    req.log.error({ err }, "AI chat error");
    res.status(500).json({ error: "AI service error. Please try again." });
  }
});

export default router;
