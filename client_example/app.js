const CHANNEL_NAME = 'keet-transcription';

const matureElement = document.querySelector('#mature-text');
const immatureElement = document.querySelector('#immature-text');
const emptyElement = document.querySelector('#empty-state');
const statusElement = document.querySelector('#status');
const sessionElement = document.querySelector('#session');
const revisionElement = document.querySelector('#revision');

let current = null;

function applyUpdate(update) {
  if (update?.version !== 1 || update?.type !== 'transcript') return;
  if (!Number.isFinite(update.startedAt) || !Number.isInteger(update.revision)) return;

  if (current?.sessionId === update.sessionId && update.revision <= current.revision) {
    return;
  }
  if (current && current.sessionId !== update.sessionId && update.startedAt <= current.startedAt) {
    return;
  }

  current = update;
  const needsSpace = update.matureText && update.immatureText;

  matureElement.textContent = update.matureText + (needsSpace ? ' ' : '');
  immatureElement.textContent = update.immatureText;
  emptyElement.hidden = Boolean(update.matureText || update.immatureText);
  statusElement.textContent = update.status === 'ended' ? 'Finished' : 'Listening';
  statusElement.dataset.state = update.status;
  sessionElement.textContent = `Session ${update.sessionId.slice(0, 8)}`;
  revisionElement.textContent = `Revision ${update.revision}`;
}

if ('BroadcastChannel' in window) {
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.addEventListener('message', (event) => applyUpdate(event.data));
  channel.postMessage({ version: 1, type: 'request-latest' });

  window.addEventListener('pagehide', () => channel.close(), { once: true });
} else {
  statusElement.textContent = 'BroadcastChannel is unavailable';
  statusElement.dataset.state = 'ended';
}
