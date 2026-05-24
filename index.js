const express = require("express");
const Anthropic = require("@anthropic-ai/sdk");

const app = express();
app.use(express.json({ limit: "10mb" }));

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

app.post("/analyze-resume", async (req, res) => {
  const { resume_text, pdf_base64 } = req.body;

  if (!resume_text && !pdf_base64) {
    return res.status(400).json({ error: "Provide resume_text or pdf_base64" });
  }

  try {
    const messages = pdf_base64
      ? [{ role: "user", content: [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf_base64 }},
          { type: "text", text: buildPrompt("") }
        ]}]
      : [{ role: "user", content: buildPrompt(resume_text) }];

    const response = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 1000,
      messages
    });

    const raw = response.content.map(b => b.text || "").join("");
    const clean = raw.replace(/```json|```/g, "").trim();
    const result = JSON.parse(clean);

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Analysis failed", details: err.message });
  }
});

app.get("/", (req, res) => {
  res.json({ status: "Resume Analyzer API is running" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

function buildPrompt(resumeText) {
  return `You are an expert resume reviewer. Analyze the resume ${resumeText ? "below" : "in the attached document"} and return ONLY a JSON object — no preamble, no markdown.

${resumeText ? `RESUME:\n${resumeText}` : ""}

Return this exact JSON structure:
{
  "overall_score": <0-100 integer>,
  "summary": "<2-sentence overall verdict>",
  "categories": [
    { "name": "Impact & Achievements", "score": <0-100>, "note": "<1 short sentence>" },
    { "name": "Clarity & Writing", "score": <0-100>, "note": "<1 short sentence>" },
    { "name": "Skills Section", "score": <0-100>, "note": "<1 short sentence>" },
    { "name": "Structure & Format", "score": <0-100>, "note": "<1 short sentence>" },
    { "name": "Experience Depth", "score": <0-100>, "note": "<1 short sentence>" },
    { "name": "Keywords & ATS", "score": <0-100>, "note": "<1 short sentence>" }
  ],
  "strengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
  "improvements": ["<improvement 1>", "<improvement 2>", "<improvement 3>"],
  "ats_score": <0-100 integer>,
  "ats_note": "<1 sentence about ATS readiness>"
}`;
}