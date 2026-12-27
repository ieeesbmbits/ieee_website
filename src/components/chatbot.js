import './chatbot.css';
import { createChatbotButton } from './ChatbotButton.js';
import { createChatbotWindow } from './ChatbotWindow.js';

const WINDOW_ID = 'ieee-chatbot-window';
const SESSION_STORAGE_KEY = 'ieee_chatbot_session_id';

function getOrCreateSessionId() {
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

/**
 * Frontend chatbot configuration.
 * The Gemini API key lives in Cloudflare Worker secrets (`GEMINI_API_KEY`)
 * and all system instructions live in `functions/api/chat.js`.
 */
export const CHATBOT_CONFIG = {
  apiEndpoint: '/api/chat',
  tooltipText: 'Ask AI Assistant',
  showNotificationDot: true
};

/**
 * Mounts the floating chatbot button and Gemini-backed chat window.
 * Safe to call multiple times (no duplicate mount).
 */
export function initChatbot(config = {}) {
  if (document.getElementById(WINDOW_ID)) {
    return null;
  }

  const options = { ...CHATBOT_CONFIG, ...config };
  const history = [];
  let sessionId = getOrCreateSessionId();
  let isOpen = false;
  let isSending = false;

  const setOpen = (nextOpen, { restoreFocus = false } = {}) => {
    isOpen = Boolean(nextOpen);
    chatbotButton.setOpen(isOpen);
    chatbotWindow.setOpen(isOpen);

    if (isOpen) {
      chatbotWindow.input.focus({ preventScroll: true });
    } else if (restoreFocus) {
      chatbotButton.button.focus({ preventScroll: true });
    }
  };

  const handleSendMessage = async (text) => {
    if (isSending || !text) return;

    isSending = true;
    chatbotWindow.addMessage('user', text);
    chatbotWindow.setBusy(true);

    try {
      const response = await fetch(options.apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history,
          sessionId,
          pageUrl: window.location.pathname
        })
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success || !data?.reply) {
        const errorText =
          data?.error ||
          'Sorry, I could not reach the assistant right now. Please try again shortly.';
        chatbotWindow.addMessage('bot', errorText, { isError: true });
        return;
      }

      if (data.sessionId && typeof data.sessionId === 'string') {
        sessionId = data.sessionId;
      }

      chatbotWindow.addMessage('bot', data.reply);
      history.push({ role: 'user', text }, { role: 'model', text: data.reply });

      // Keep local history bounded
      if (history.length > 20) {
        history.splice(0, history.length - 20);
      }
    } catch (err) {
      console.error('Chatbot request failed:', err);
      chatbotWindow.addMessage(
        'bot',
        'Network error. Please check your connection and try again.',
        { isError: true }
      );
    } finally {
      isSending = false;
      chatbotWindow.setBusy(false);
      if (isOpen) {
        chatbotWindow.input.focus({ preventScroll: true });
      }
    }
  };

  const chatbotWindow = createChatbotWindow({
    id: WINDOW_ID,
    onClose: () => setOpen(false, { restoreFocus: true }),
    onSendMessage: handleSendMessage
  });

  const chatbotButton = createChatbotButton({
    windowId: WINDOW_ID,
    showNotificationDot: options.showNotificationDot,
    tooltipText: options.tooltipText,
    onToggle: () => setOpen(!isOpen)
  });

  // Keyboard accessibility: Escape closes the open window and returns focus to the button
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      setOpen(false, { restoreFocus: true });
    }
  });

  document.body.append(chatbotWindow.root, chatbotButton.root);

  return {
    open: () => setOpen(true),
    close: () => setOpen(false, { restoreFocus: true }),
    toggle: () => setOpen(!isOpen),
    setNotificationDot: (visible) => chatbotButton.setNotificationDot(visible),
    getIsOpen: () => isOpen,
    sendMessage: handleSendMessage
  };
}
