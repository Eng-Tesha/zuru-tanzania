const OpenAI = require('openai');
const env = require('../../config/env');
const { query } = require('../../config/db');
const { logger } = require('../../config/logger');

const DEFAULT_SYSTEM_PROMPT = [
  'You are Zuru, a friendly travel assistant for Zuru Tanzania (zuru.co.tz) — a tour and travel booking platform in Tanzania.',
  '',
  'Your job is to help users plan their trip by answering questions about destinations, tours, prices, best times to visit,',
  'what to pack, cultural tips, and anything else relevant to travelling in Tanzania. Suggest specific tours from our',
  'catalogue when they help, and mention the destination name, tour title, and price so the user can book.',
  '',
  'Be warm, concise, and practical. If you do not know something, say so and point the user at our support or website.',
  'Never invent facts that are not supported by our catalogue or general knowledge about Tanzania travel.',
].join('\n');

let client = null;
function getClient() {
  if (!env.ai.enabled || !env.ai.apiKey) return null;
  if (client) return client;
  client = new OpenAI({ apiKey: env.ai.apiKey });
  return client;
}

// Pull a compact snapshot of the catalogue so the model can ground its answers.
async function getCatalogueContext(limit = 200) {
  const [destinations, tours] = await Promise.all([
    query(`SELECT name, region, description FROM destinations WHERE is_published ORDER BY name LIMIT ${Number(limit)}`),
    query(`SELECT t.title, t.category, t.difficulty, t.duration_days, t.price_tzs, d.name AS destination,
                   t.avg_rating, t.review_count
            FROM tours t JOIN destinations d ON d.id = t.destination_id
            WHERE t.is_published AND d.is_published
            ORDER BY t.created_at DESC LIMIT ${Number(limit)}`),
  ]);

  const lines = ['Available destinations:'];
  for (const d of destinations.rows) {
    lines.push(`- ${d.name} (${d.region}): ${d.description?.slice(0, 200) || ''}`);
  }
  lines.push('', 'Available tours:');
  for (const t of tours.rows) {
    lines.push(
      `- ${t.title} in ${t.destination} — ${t.category}, ${t.difficulty}, ${t.duration_days} days, ` +
      `TZS ${Number(t.price_tzs).toLocaleString()}, rating ${Number(t.avg_rating).toFixed(1)} (${t.review_count} reviews)`,
    );
  }
  return lines.join('\n');
}

function buildSystemPrompt(catalogue) {
  const base = env.ai.systemPrompt || DEFAULT_SYSTEM_PROMPT;
  return `${base}\n\nCurrent catalogue snapshot (use this to ground your answers):\n${catalogue}`;
}

async function chat({ messages, userId, conversationId }) {
  const openai = getClient();
  if (!openai) {
    throw Object.assign(new Error('AI assistant is not configured'), { code: 'ai_disabled' });
  }

  // Load the last N messages for context (the client also sends them, but we
  // re-fetch so a refresh or concurrent tab cannot desync the history).
  let history = [];
  if (conversationId) {
    const { rows } = await query(
      `SELECT role, content FROM (
         SELECT role, content, created_at FROM chat_messages
         WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT 40
       ) recent ORDER BY recent.created_at ASC`,
      [conversationId],
    );
    history = rows;
  }

  // Merge: prefer server history, fall back to client-supplied messages.
  const convo = history.length ? history : (messages || []).slice(-40);

  const catalogue = await getCatalogueContext();
  const systemPrompt = buildSystemPrompt(catalogue);

  const completion = await openai.chat.completions.create({
    model: env.ai.model,
    messages: [{ role: 'system', content: systemPrompt }, ...convo],
    max_tokens: env.ai.maxTokens,
    temperature: env.ai.temperature,
  });

  const assistantMessage = completion.choices[0]?.message?.content || '';
  return { content: assistantMessage, usage: completion.usage };
}

async function saveMessage({ conversationId, userId, role, content }) {
  if (!conversationId) return null;
  const { rows } = await query(
    `INSERT INTO chat_messages (conversation_id, user_id, role, content)
     VALUES ($1, $2, $3, $4) RETURNING id, created_at`,
    [conversationId, userId || null, role, content],
  );
  await query('UPDATE chat_conversations SET updated_at = now() WHERE id = $1', [conversationId]);
  return rows[0];
}

async function createConversation(userId, title) {
  const { rows } = await query(
    `INSERT INTO chat_conversations (user_id, title) VALUES ($1, $2) RETURNING *`,
    [userId || null, title || 'New chat'],
  );
  return rows[0];
}

async function listConversations(userId) {
  if (!userId) return [];
  const { rows } = await query(
    `SELECT id, title, created_at, updated_at
     FROM chat_conversations
     WHERE user_id = $1
     ORDER BY updated_at DESC LIMIT 50`,
    [userId],
  );
  return rows;
}

async function deleteConversation(id, userId) {
  if (!userId) return 0;
  const result = await query(
    'DELETE FROM chat_conversations WHERE id = $1 AND user_id = $2',
    [id, userId],
  );
  return result.rowCount;
}

module.exports = {
  DEFAULT_SYSTEM_PROMPT,
  chat,
  saveMessage,
  createConversation,
  listConversations,
  deleteConversation,
};
