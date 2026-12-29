import { useCallback, useEffect, useRef, useState } from 'react';
import { chat, apiErrorMessage } from '../api/client';

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [conversationId, setConversationId] = useState(null);
  const [aiReady, setAiReady] = useState(null); // null = checking, true = ready, false = unavailable
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const checkHealth = useCallback(async () => {
    setAiReady(null);
    try {
      const res = await chat.health();
      const d = res.data?.data;
      setAiReady(Boolean(d?.enabled && d?.configured));
    } catch {
      setAiReady(false);
    }
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading || aiReady !== true) return;

    const userMessage = { role: 'user', content: text, tempId: Date.now() };
    // Include the current message in the history sent to the backend (last 40).
    const history = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: text },
    ].slice(-40);

    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);
    setError(null);
    setInput('');

    try {
      const res = await chat.send({
        conversationId,
        message: text,
        messages: history,
      });
      const { conversationId: newId, reply } = res.data.data;
      if (newId) setConversationId(newId);
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      // Keep the user's message visible even if the reply failed.
      if (err?.response?.status === 503 || err?.response?.data?.error?.code === 'ai_unavailable') {
        setAiReady(false);
      }
      setError(apiErrorMessage(err, 'Failed to get response'));
    } finally {
      setLoading(false);
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setConversationId(null);
    setError(null);
  };

  const toggleChat = () => {
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    setIsOpen(true);
    setError(null);
    checkHealth();
  };

  const checking = aiReady === null;
  const unavailable = aiReady === false;

  if (!isOpen) {
    return (
      <button
        onClick={toggleChat}
        className="fixed bottom-5 right-5 z-[300] w-14 h-14 rounded-full bg-gp text-white shadow-xl flex items-center justify-center hover:bg-gm transition-colors focus:outline-none focus:ring-2 focus:ring-gll focus:ring-offset-2 focus:ring-offset-gd"
        aria-label="Open chat assistant"
      >
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.514 15.782 5.04 14 7 14c3.97 0 8-3.582 8-8z" />
        </svg>
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 z-[300] w-full max-w-md h-[500px] md:h-[600px] bg-white rounded-2xl shadow-2xl flex flex-col border border-line overflow-hidden">
      <div className="flex items-center justify-between p-4 bg-gd text-white border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gp flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.514 15.782 5.04 14 7 14c3.97 0 8-3.582 8-8z" />
            </svg>
          </div>
          <div>
            <h3 className="font-display font-semibold text-base">Zuru Assistant</h3>
            <p className="text-xs text-white/70">AI travel planner</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleNewChat}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
            title="New chat"
            aria-label="New chat"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </button>
          <button
            onClick={toggleChat}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
            title="Close"
            aria-label="Close chat"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4" role="log" aria-live="polite">
        {unavailable && (
          <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">
            The AI assistant is not available right now. Please try again later.
          </div>
        )}
        {checking && (
          <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">
            Checking assistant availability…
          </div>
        )}
        {messages.length === 0 && !unavailable && !checking && (
          <div className="text-center text-muted py-8">
            <p className="font-display text-lg text-gd mb-2">Karibu! How can I help you plan your Tanzania trip?</p>
            <p className="text-sm">Ask me about destinations, tours, best times to visit, what to pack, or anything else.</p>
          </div>
        )}
        {messages.map((msg, idx) => (
          <div key={msg.tempId || idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] px-4 py-2.5 rounded-2xl ${
                msg.role === 'user'
                  ? 'bg-gp text-white rounded-br-md'
                  : 'bg-cream text-ink rounded-bl-md'
              }`}
            >
              <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-cream text-ink px-4 py-2.5 rounded-2xl rounded-bl-md animate-pulse">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-gp rounded-full" style={{ animationDelay: '0ms' }}></span>
                <span className="w-1.5 h-1.5 bg-gp rounded-full" style={{ animationDelay: '150ms' }}></span>
                <span className="w-1.5 h-1.5 bg-gp rounded-full" style={{ animationDelay: '300ms' }}></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {error && (
        <div className="px-4 pb-2 text-center">
          <p className="text-xs text-red-600 bg-red-50 px-3 py-1.5 rounded-xl">{error}</p>
        </div>
      )}

      <form onSubmit={handleSend} className="p-4 border-t border-line bg-white/50">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              unavailable ? 'AI assistant unavailable'
                : checking ? 'Checking availability…'
                  : 'Ask about Serengeti, Kilimanjaro, Zanzibar...'
            }
            className="flex-1 px-4 py-2.5 bg-white border border-line rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-gll focus:border-transparent"
            disabled={loading || checking || unavailable}
            aria-label="Your message"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading || checking || unavailable}
            className="px-5 py-2.5 bg-gp text-white rounded-full text-sm font-medium hover:bg-gm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Send message"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
