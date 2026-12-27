import { createRobotChatIcon } from './RobotChatIcon.js';

/**
 * Floating circular chatbot launcher button with tooltip and optional notification dot.
 *
 * @param {Object} options
 * @param {string} options.windowId - ID of the controlled chatbot window for ARIA wiring.
 * @param {boolean} [options.showNotificationDot=true] - Show red notification indicator dot.
 * @param {string} [options.tooltipText='Ask IEEE Assistant'] - Hover tooltip text.
 * @param {() => void} options.onToggle - Click handler to toggle the chatbot window.
 * @returns {{ root: HTMLElement, button: HTMLButtonElement, setOpen: (isOpen: boolean) => void, setNotificationDot: (visible: boolean) => void }}
 */
export function createChatbotButton({
  windowId,
  showNotificationDot = true,
  tooltipText = 'Ask AI Assistant',
  onToggle
}) {
  const root = document.createElement('div');
  root.className = 'ieee-chatbot-launcher';

  const tooltip = document.createElement('span');
  tooltip.className = 'ieee-chatbot-tooltip';
  tooltip.id = 'ieee-chatbot-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.textContent = tooltipText;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ieee-chatbot-fab';
  button.id = 'ieee-chatbot-toggle';
  button.setAttribute('aria-label', tooltipText);
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', windowId);
  button.setAttribute('aria-describedby', tooltip.id);

  const icon = createRobotChatIcon({ size: 32, className: 'ieee-chatbot-fab-icon' });
  button.appendChild(icon);

  const dot = document.createElement('span');
  dot.className = 'ieee-chatbot-notification-dot';
  dot.setAttribute('aria-hidden', 'true');
  dot.hidden = !showNotificationDot;
  button.appendChild(dot);

  button.addEventListener('click', () => {
    if (typeof onToggle === 'function') {
      onToggle();
    }
  });

  root.append(tooltip, button);

  return {
    root,
    button,
    setOpen(isOpen) {
      button.setAttribute('aria-expanded', String(isOpen));
      button.setAttribute(
        'aria-label',
        isOpen ? 'Close AI Assistant' : tooltipText
      );
      root.classList.toggle('is-open', isOpen);
      if (isOpen) {
        dot.hidden = true;
      }
    },
    setNotificationDot(visible) {
      dot.hidden = !visible;
    }
  };
}
