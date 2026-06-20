const API_BASE = 'https://translate.googleapis.com/translate_a/single';
const DEBOUNCE_MS = 400;
const MAX_CHARS = 2000;

const $ = (id) => document.getElementById(id);

const inputText = $('inputText');
const outputText = $('outputText');
const sourceLang = $('sourceLang');
const targetLang = $('targetLang');
const copyBtn = $('copyBtn');
const clearBtn = $('clearBtn');
const swapBtn = $('swapLang');
const themeToggle = $('themeToggle');
const charCount = $('charCount');
const statusMsg = $('statusMsg');
const toast = $('toast');

let debounceTimer = null;
let lastTranslated = '';
let isTranslating = false;

function getTheme() {
  return localStorage.getItem('theme') || 'light';
}

function setTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  localStorage.setItem('theme', theme);
  updateThemeIcon(theme);
}

function updateThemeIcon(theme) {
  const sun = document.getElementById('sunIcon');
  const moon = document.getElementById('moonIcon');
  if (theme === 'dark') {
    sun.style.display = 'none';
    moon.style.display = 'block';
  } else {
    sun.style.display = 'block';
    moon.style.display = 'none';
  }
}

setTheme(getTheme());

themeToggle.addEventListener('click', () => {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark');
});

function showStatus(msg, type) {
  statusMsg.textContent = msg;
  statusMsg.className = 'status' + (type ? ' ' + type : '');
}

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => toast.classList.remove('show'), 2000);
}

function updateCharCount() {
  const len = inputText.value.length;
  charCount.textContent = len;
  clearBtn.disabled = len === 0;
}

async function translate(text, source, target) {
  if (!text.trim()) {
    outputText.innerHTML = '<span class="placeholder">Traduction...</span>';
    copyBtn.disabled = true;
    showStatus('');
    return;
  }

  if (text.length > MAX_CHARS) {
    showStatus('Texte trop long (' + text.length + ' caractères)', 'error');
    return;
  }

  isTranslating = true;
  showStatus('Traduction en cours...', 'loading');

  try {
    const params = new URLSearchParams({
      client: 'gtx',
      sl: source,
      tl: target,
      dt: 't',
      q: text
    });

    const response = await fetch(API_BASE + '?' + params.toString());

    if (!response.ok) {
      throw new Error('Erreur serveur (' + response.status + ')');
    }

    const data = await response.json();
    let translation = '';
    if (data && data[0]) {
      for (const part of data[0]) {
        if (part[0]) translation += part[0];
      }
    }

    if (translation) {
      outputText.innerHTML = translation;
      lastTranslated = translation;
      copyBtn.disabled = false;
      showStatus('');
    } else {
      outputText.innerHTML = '<span class="placeholder">Aucune traduction</span>';
      showStatus('Aucune traduction disponible', 'error');
    }
  } catch (err) {
    outputText.innerHTML = '<span class="placeholder">Erreur de traduction</span>';
    showStatus('Erreur : ' + err.message, 'error');
    copyBtn.disabled = true;
  } finally {
    isTranslating = false;
  }
}

function scheduleTranslation() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    translate(
      inputText.value,
      sourceLang.value,
      targetLang.value
    );
  }, DEBOUNCE_MS);
}

inputText.addEventListener('input', () => {
  updateCharCount();
  scheduleTranslation();
});

inputText.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (lastTranslated) {
      copyToClipboard();
    }
  }
});

sourceLang.addEventListener('change', () => {
  if (inputText.value.trim()) scheduleTranslation();
});

targetLang.addEventListener('change', () => {
  if (inputText.value.trim()) scheduleTranslation();
});

swapBtn.addEventListener('click', () => {
  if (targetLang.value === 'auto') return;
  const src = sourceLang.value;
  const tgt = targetLang.value;
  sourceLang.value = tgt;
  targetLang.value = src;
  if (inputText.value.trim()) scheduleTranslation();
});

clearBtn.addEventListener('click', () => {
  inputText.value = '';
  outputText.innerHTML = '<span class="placeholder">Traduction...</span>';
  lastTranslated = '';
  copyBtn.disabled = true;
  updateCharCount();
  showStatus('');
  inputText.focus();
});

async function copyToClipboard() {
  if (!lastTranslated) return;
  try {
    await navigator.clipboard.writeText(lastTranslated);
    showToast('Traduction copiée !');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = lastTranslated;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('Traduction copiée !');
  }
}

copyBtn.addEventListener('click', copyToClipboard);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

updateCharCount();
copyBtn.disabled = true;
