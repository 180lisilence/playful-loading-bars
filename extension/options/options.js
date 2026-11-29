/* Options page: persist monitor behaviour in chrome.storage.local. */
'use strict';

(() => {
  const DEFAULTS = { theme: 'auto', sound: true, autoOpen: true, minDisplay: 3, closeWhenDone: true, aggregate: false };
  const form = document.getElementById('form');
  const status = document.getElementById('status');
  const reset = document.getElementById('reset');
  const openMonitor = document.getElementById('openMonitor');

  function fill(settings) {
    form.theme.value = settings.theme || 'auto';
    form.minDisplay.value = String(settings.minDisplay ?? 3);
    form.autoOpen.checked = settings.autoOpen !== false;
    form.closeWhenDone.checked = settings.closeWhenDone !== false;
    form.aggregate.checked = !!settings.aggregate;
    form.sound.checked = settings.sound !== false;
  }

  function read() {
    return {
      theme: form.theme.value,
      minDisplay: Math.max(0, Math.min(30, Number(form.minDisplay.value) || 0)),
      autoOpen: form.autoOpen.checked,
      closeWhenDone: form.closeWhenDone.checked,
      aggregate: form.aggregate.checked,
      sound: form.sound.checked
    };
  }

  function flash(text) {
    status.textContent = text;
    clearTimeout(flash.timer);
    flash.timer = setTimeout(() => { status.textContent = ''; }, 2200);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    await chrome.storage.local.set(read());
    flash('已保存');
  });

  reset.addEventListener('click', async () => {
    await chrome.storage.local.set({ ...DEFAULTS });
    fill({ ...DEFAULTS });
    flash('已恢复默认');
  });

  openMonitor.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'open-monitor' });
  });

  chrome.storage.local.get(DEFAULTS).then(got => fill({ ...DEFAULTS, ...got }));
})();
