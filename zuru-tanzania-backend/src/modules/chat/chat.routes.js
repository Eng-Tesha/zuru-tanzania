const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const env = require('../../config/env');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, optionalAuth } = require('../../middleware/auth');
const chatService = require('./chat.service');

const messageSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(4000),
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(4000),
  })).max(40).optional(),
}).refine((v) => v.message || (v.messages && v.messages.length), {
  message: 'Either a single message or message history is required',
});

// POST /api/chat — send a message, get an AI reply
router.post('/', optionalAuth, validate({ body: messageSchema }), async (req, res) => {
  const { conversationId, message, messages } = req.body;
  const userId = req.user?.id || null;

  // Fail before persisting anything when no AI provider is configured.
  if (!env.ai.enabled || !env.ai.apiKey) {
    return res.status(503).json({
      error: { code: 'ai_unavailable', message: 'The AI assistant is not configured.' },
    });
  }

  let convoId = conversationId;
  if (convoId) {
    const { rows } = await query(
      'SELECT id, user_id FROM chat_conversations WHERE id = $1', [convoId]
    );
    const convo = rows[0];
    if (!convo) throw AppError.notFound('Conversation not found');
    // Another user's conversation is reported as missing so UUIDs cannot be probed.
    if (convo.user_id && convo.user_id !== userId) {
      throw AppError.notFound('Conversation not found');
    }
    // A signed-in caller claims an anonymous (user_id IS NULL) conversation.
    if (!convo.user_id && userId) {
      await query(
        'UPDATE chat_conversations SET user_id = $2 WHERE id = $1 AND user_id IS NULL',
        [convoId, userId]
      );
    }
  } else {
    const convo = await chatService.createConversation(userId, message.slice(0, 80));
    convoId = convo.id;
  }

  // Persist the user's message
  await chatService.saveMessage({ conversationId: convoId, userId, role: 'user', content: message });

  // Build the history to send to the model: last message + any client-supplied history
  const history = messages && messages.length
    ? messages.slice(-40)
    : [{ role: 'user', content: message }];

  const result = await chatService.chat({
    messages: history,
    userId,
    conversationId: convoId,
  });

  // Persist the assistant's reply
  await chatService.saveMessage({ conversationId: convoId, userId, role: 'assistant', content: result.content });

  res.json({
    data: {
      conversationId: convoId,
      reply: result.content,
      usage: result.usage,
    },
  });
});

// GET /api/chat/conversations — list the user's conversations
router.get('/conversations', requireAuth, async (req, res) => {
  const convos = await chatService.listConversations(req.user.id);
  res.json({ data: convos });
});

// DELETE /api/chat/conversations/:id — delete a conversation
router.delete('/conversations/:id', requireAuth, async (req, res) => {
  const deleted = await chatService.deleteConversation(req.params.id, req.user.id);
  if (!deleted) throw AppError.notFound('Conversation not found');
  res.status(204).end();
});

// GET /api/chat/health — is the AI configured?
router.get('/health', (_req, res) => {
  res.json({
    data: {
      enabled: env.ai.enabled,
      configured: !!env.ai.apiKey,
      model: env.ai.model,
    },
  });
});

module.exports = router;
