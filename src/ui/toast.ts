let timer = 0;

export function showToast(message: string, duration = 2800): void {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
  window.clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.add('hidden'), duration);
}
