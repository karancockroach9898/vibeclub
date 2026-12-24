const { GoogleGenAI } = require('@google/genai');

function getClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    const err = new Error('AI is unavailable: GEMINI_API_KEY is not configured.');
    err.status = 503;
    throw err;
  }
 return new GoogleGenAI({ apiKey });
}
function getModel() {
  return (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
}

function normalizeGeminiError(error) {
  const msg = String(error?.message || error || '');
  const statusCode = error?.status || error?.statusCode;
  console.error('Gemini real error:', error);

  if (statusCode === 503 && msg.includes('GEMINI_API_KEY')) {
    return error;
  }
  if (
    statusCode === 429 ||
    /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)
  ) {
    const err = new Error('AI quota exceeded. Please try again later.');
    err.status = 429;
    return err;
  }
  if (
    statusCode === 401 ||
    statusCode === 403 ||
    /API_KEY_INVALID|invalid api key|unauthorized/i.test(msg)
  ) {
    const err = new Error('AI service authentication failed. Check server API key.');
    err.status = 503;
    return err;
  }
  const err = new Error('AI service failed to generate a response.');
  err.status = 502;
  return err;
}

async function generateText(prompt, systemInstruction) {
  const ai = getClient();
  try {
    const response = await ai.models.generateContent({
      model: getModel(),
      contents: prompt,
      config: systemInstruction ? { systemInstruction } : undefined,
    });
    const text = (response?.text || '').trim();
    if (!text) {
      const err = new Error('AI returned an empty response.');
      err.status = 502;
      throw err;
    }
    return text;
  } catch (error) {
    throw normalizeGeminiError(error);
  }
}

async function recommendGroups(userQuery, openGroups) {
  if (!openGroups.length) {
    return 'No open groups are available right now. Consider creating a new VibeClub group for your idea!';
  }

  const summary = openGroups
    .map(
      (g, i) =>
        `${i + 1}. "${g.title}" [id:${g._id}] | vibe:${g.vibeTag} | stage:${g.stage} | spotsLeft:${g.spotsLeft} | desc:${g.description.slice(0, 180)}`
    )
    .join('\n');

  const systemInstruction =
    'You are VibeClub Matchmaker. Recommend up to 3 best-matching open startup groups strictly from the provided list. Be concise: for each recommendation, give the exact title, why it fits, and a suggested 1-line intro note the user can send.';

  const prompt = `User query: ${userQuery}\n\nOpen groups:\n${summary}`;
  return generateText(prompt, systemInstruction);
}

async function startupHelper(userQuery, action = 'plan') {
  const actionInstructions = {
    idea: 'Refine the startup idea into: Problem, Target User, Core Solution, and Differentiator.',
    pitch: 'Write a crisp 3-sentence elevator pitch plus a 1-line tagline.',
    plan: 'Provide a practical 3-step execution plan for the next 7 days (MVP focused, zero budget).',
  };

  const focus = actionInstructions[action] || actionInstructions.plan;
  const systemInstruction = `You are VibeClub Startup Co-Pilot, a sharp, practical founder mentor for ₹0 MVPs. Keep output concise, structured, and actionable. ${focus}`;

  return generateText(userQuery, systemInstruction);
}

module.exports = {
  recommendGroups,
  startupHelper,
};
