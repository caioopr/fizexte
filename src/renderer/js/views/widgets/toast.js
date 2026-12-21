const DURATION_MS = 7000;

/** Brief message in the corner, with an optional { label, onClick } button. */
export function toast(message, action = null) {
  const el = document.createElement('div');
  el.className = 'toast';
  const text = document.createElement('span');
  text.textContent = message;
  el.append(text);
  if (action) {
    const button = document.createElement('button');
    button.className = 'mini-btn';
    button.textContent = action.label;
    button.addEventListener('click', action.onClick);
    el.append(button);
  }
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), DURATION_MS);
}
