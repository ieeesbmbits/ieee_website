/**
 * Reusable minimalist robot-head-in-chat-bubble SVG icon.
 * Uses `currentColor` so parent buttons/containers can transition icon color cleanly
 * (e.g., #FFFFFF default -> #080808 on gold hover).
 *
 * @param {Object} [options]
 * @param {number} [options.size=30] - Width and height in pixels.
 * @param {string} [options.className=''] - Optional extra CSS class.
 * @returns {SVGSVGElement}
 */
export function createRobotChatIcon({ size = 30, className = '' } = {}) {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVG_NS, 'svg');

  svg.setAttribute('viewBox', '0 0 36 36');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', ['ieee-robot-chat-icon', className].filter(Boolean).join(' '));

  // Antenna stem
  const antennaStem = document.createElementNS(SVG_NS, 'line');
  antennaStem.setAttribute('x1', '18');
  antennaStem.setAttribute('y1', '6.2');
  antennaStem.setAttribute('x2', '18');
  antennaStem.setAttribute('y2', '10');
  antennaStem.setAttribute('stroke', 'currentColor');
  antennaStem.setAttribute('stroke-width', '2.1');
  antennaStem.setAttribute('stroke-linecap', 'round');

  // Antenna tip
  const antennaTip = document.createElementNS(SVG_NS, 'circle');
  antennaTip.setAttribute('cx', '18');
  antennaTip.setAttribute('cy', '4.8');
  antennaTip.setAttribute('r', '2');
  antennaTip.setAttribute('fill', 'currentColor');

  // Robot head integrated into a rounded chat bubble with a small bottom-right tail
  const bubbleHead = document.createElementNS(SVG_NS, 'path');
  bubbleHead.setAttribute(
    'd',
    'M12.5 10H23.5C27.09 10 30 12.91 30 16.5V21C30 24.59 27.09 27.5 23.5 27.5H20.8L25.4 31.2C25.85 31.56 25.55 32.28 24.98 32.2C21.85 31.78 18.8 30.2 16.4 27.5H12.5C8.91 27.5 6 24.59 6 21V16.5C6 12.91 8.91 10 12.5 10Z'
  );
  bubbleHead.setAttribute('stroke', 'currentColor');
  bubbleHead.setAttribute('stroke-width', '2.1');
  bubbleHead.setAttribute('stroke-linejoin', 'round');
  bubbleHead.setAttribute('stroke-linecap', 'round');

  // Left eye
  const leftEye = document.createElementNS(SVG_NS, 'circle');
  leftEye.setAttribute('cx', '13.6');
  leftEye.setAttribute('cy', '18.75');
  leftEye.setAttribute('r', '2.1');
  leftEye.setAttribute('fill', 'currentColor');

  // Right eye
  const rightEye = document.createElementNS(SVG_NS, 'circle');
  rightEye.setAttribute('cx', '22.4');
  rightEye.setAttribute('cy', '18.75');
  rightEye.setAttribute('r', '2.1');
  rightEye.setAttribute('fill', 'currentColor');

  // Subtle side ear nubs for unmistakable robot silhouette
  const leftEar = document.createElementNS(SVG_NS, 'rect');
  leftEar.setAttribute('x', '3');
  leftEar.setAttribute('y', '16.5');
  leftEar.setAttribute('width', '2.8');
  leftEar.setAttribute('height', '4.5');
  leftEar.setAttribute('rx', '1.4');
  leftEar.setAttribute('fill', 'currentColor');

  const rightEar = document.createElementNS(SVG_NS, 'rect');
  rightEar.setAttribute('x', '30.2');
  rightEar.setAttribute('y', '16.5');
  rightEar.setAttribute('width', '2.8');
  rightEar.setAttribute('height', '4.5');
  rightEar.setAttribute('rx', '1.4');
  rightEar.setAttribute('fill', 'currentColor');

  svg.append(antennaStem, antennaTip, leftEar, rightEar, bubbleHead, leftEye, rightEye);
  return svg;
}
