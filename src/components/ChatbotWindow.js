import { createRobotChatIcon } from './RobotChatIcon.js';

const STARTER_PROMPTS = [
  'How do I join IEEE MBITS?',
  'What chapters are active?',
  'Membership fees?',
  'Recent events?'
];

/**
 * Safely renders assistant text into DOM nodes:
 * supports paragraphs/line breaks, simple bold (**text**), and http(s) links
 * without using innerHTML.
 */
function appendFormattedText(container, rawText) {
  const lines = String(rawText ?? '').split(/\r?\n/);
  const tokenPattern = /(\*\*[^*]+\*\*|https?:\/\/[^\s)>,]+)/g;

  lines.forEach((line, lineIndex) => {
    if (lineIndex > 0) {
      container.appendChild(document.createElement('br'));
    }

    let lastIndex = 0;
    tokenPattern.lastIndex = 0;
    let match;

    while ((match = tokenPattern.exec(line)) !== null) {
      if (match.index > lastIndex) {
        container.appendChild(
          document.createTextNode(line.slice(lastIndex, match.index))
        );
      }

      const token = match[0];
      if (token.startsWith('**') && token.endsWith('**')) {
        const strong = document.createElement('strong');
        strong.textContent = token.slice(2, -2);
        container.appendChild(strong);
      } else {
        const cleanUrl = token.replace(/[.,;:!?]+$/, '');
        const trailing = token.slice(cleanUrl.length);
        const link = document.createElement('a');
        link.href = cleanUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'ieee-chatbot-link';
        link.textContent = cleanUrl;
        container.appendChild(link);
        if (trailing) {
          container.appendChild(document.createTextNode(trailing));
        }
      }

      lastIndex = match.index + token.length;
    }

    if (lastIndex < line.length) {
      container.appendChild(document.createTextNode(line.slice(lastIndex)));
    }
  });
}

/**
 * Chatbot window component with message stream, starter prompts, typing indicator,
 * and accessible input bar wired to an `onSendMessage` callback.
 *
 * @param {Object} options
 * @param {string} options.id - DOM ID matching the launcher button's aria-controls.
 * @param {() => void} options.onClose - Callback fired when close button is clicked.
 * @param {(text: string) => void} options.onSendMessage - Callback fired when user submits a message.
 */
export function createChatbotWindow({ id, onClose, onSendMessage }) {
  const root = document.createElement('section');
  root.id = id;
  root.className = 'ieee-chatbot-window';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'false');
  root.setAttribute('aria-labelledby', `${id}-title`);
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('data-lenis-prevent', '');

  // Header
  const header = document.createElement('header');
  header.className = 'ieee-chatbot-header';

  const identity = document.createElement('div');
  identity.className = 'ieee-chatbot-identity';

  const avatar = document.createElement('span');
  avatar.className = 'ieee-chatbot-avatar';
  avatar.appendChild(createRobotChatIcon({ size: 22 }));

  const titleWrap = document.createElement('div');
  titleWrap.className = 'ieee-chatbot-title-wrap';

  const title = document.createElement('h2');
  title.id = `${id}-title`;
  title.className = 'ieee-chatbot-title';
  title.textContent = 'AI Assistant';

  const subtitle = document.createElement('p');
  subtitle.className = 'ieee-chatbot-subtitle';
  subtitle.textContent = 'MBITS Student Branch';

  titleWrap.append(title, subtitle);
  identity.append(avatar, titleWrap);

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'ieee-chatbot-close';
  closeButton.setAttribute('aria-label', 'Close AI Assistant');

  const closeSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  closeSvg.setAttribute('viewBox', '0 0 24 24');
  closeSvg.setAttribute('width', '20');
  closeSvg.setAttribute('height', '20');
  closeSvg.setAttribute('fill', 'none');
  closeSvg.setAttribute('aria-hidden', 'true');
  closeSvg.setAttribute('focusable', 'false');

  const closePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  closePath.setAttribute('d', 'M6 6L18 18M18 6L6 18');
  closePath.setAttribute('stroke', 'currentColor');
  closePath.setAttribute('stroke-width', '2');
  closePath.setAttribute('stroke-linecap', 'round');

  closeSvg.appendChild(closePath);
  closeButton.appendChild(closeSvg);
  closeButton.addEventListener('click', () => {
    if (typeof onClose === 'function') onClose();
  });

  header.append(identity, closeButton);

  // Scrollable message region
  const body = document.createElement('div');
  body.className = 'ieee-chatbot-body';
  body.setAttribute('data-chatbot-region', 'messages');
  body.setAttribute('aria-live', 'polite');

  const scrollToBottom = () => {
    body.scrollTop = body.scrollHeight;
  };

  const addMessage = (role, text, { isError = false } = {}) => {
    const row = document.createElement('div');
    row.className = `ieee-chatbot-msg-row is-${role}`;

    const bubble = document.createElement('div');
    bubble.className = `ieee-chatbot-msg is-${role}${isError ? ' is-error' : ''}`;

    if (role === 'user') {
      bubble.textContent = text;
    } else {
      appendFormattedText(bubble, text);
    }

    row.appendChild(bubble);
    body.appendChild(row);
    scrollToBottom();
    return row;
  };

  // Initial welcome message
  addMessage(
    'bot',
    'Hi! I\'m an AI chatbot. How can I help you today?'
  );

  // Quick starter prompt chips
  const chipsContainer = document.createElement('div');
  chipsContainer.className = 'ieee-chatbot-chips';

  const submitText = (text) => {
    const trimmed = text.trim();
    if (!trimmed || typeof onSendMessage !== 'function') return;
    if (chipsContainer.isConnected) {
      chipsContainer.remove();
    }
    onSendMessage(trimmed);
  };

  STARTER_PROMPTS.forEach((prompt) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'ieee-chatbot-chip';
    chip.textContent = prompt;
    chip.addEventListener('click', () => submitText(prompt));
    chipsContainer.appendChild(chip);
  });

  body.appendChild(chipsContainer);

  // Typing indicator node (attached on demand while waiting for Gemini)
  const typingRow = document.createElement('div');
  typingRow.className = 'ieee-chatbot-msg-row is-bot';
  const typingBubble = document.createElement('div');
  typingBubble.className = 'ieee-chatbot-msg is-bot ieee-chatbot-typing';
  typingBubble.setAttribute('aria-label', 'Assistant is typing');
  for (let i = 0; i < 3; i++) {
    const dot = document.createElement('span');
    dot.className = 'ieee-chatbot-typing-dot';
    typingBubble.appendChild(dot);
  }
  typingRow.appendChild(typingBubble);

  // Footer input form
  const form = document.createElement('form');
  form.className = 'ieee-chatbot-form';
  form.setAttribute('autocomplete', 'off');

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'ieee-chatbot-input';
  input.placeholder = 'Ask anything...';
  input.setAttribute('aria-label', 'Message AI Assistant');
  input.maxLength = 1500;

  const sendButton = document.createElement('button');
  sendButton.type = 'submit';
  sendButton.className = 'ieee-chatbot-send';
  sendButton.setAttribute('aria-label', 'Send message');
  sendButton.disabled = true;

  const sendSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sendSvg.setAttribute('viewBox', '0 0 24 24');
  sendSvg.setAttribute('width', '18');
  sendSvg.setAttribute('height', '18');
  sendSvg.setAttribute('fill', 'none');
  sendSvg.setAttribute('aria-hidden', 'true');
  sendSvg.setAttribute('focusable', 'false');

  const sendPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  sendPath.setAttribute('d', 'M3.5 11.5L20.5 4L13.5 20.5L11 13.5L3.5 11.5Z');
  sendPath.setAttribute('stroke', 'currentColor');
  sendPath.setAttribute('stroke-width', '2');
  sendPath.setAttribute('stroke-linejoin', 'round');

  sendSvg.appendChild(sendPath);
  sendButton.appendChild(sendSvg);

  let isBusy = false;

  const syncSendState = () => {
    sendButton.disabled = isBusy || !input.value.trim();
  };

  input.addEventListener('input', syncSendState);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (isBusy) return;
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    syncSendState();
    submitText(text);
  });

  form.append(input, sendButton);
  root.append(header, body, form);

  return {
    root,
    body,
    input,
    closeButton,
    addMessage,
    setBusy(busy) {
      isBusy = Boolean(busy);
      input.disabled = isBusy;
      syncSendState();

      if (isBusy) {
        if (!typingRow.isConnected) {
          body.appendChild(typingRow);
        }
        scrollToBottom();
      } else if (typingRow.isConnected) {
        typingRow.remove();
      }
    },
    setOpen(isOpen) {
      root.classList.toggle('is-open', isOpen);
      root.setAttribute('aria-hidden', String(!isOpen));
      if (isOpen) {
        scrollToBottom();
      }
    }
  };
}
