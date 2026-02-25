// ─────────────────────────────────────────────────────────────────────
//  shared.js  –  RSS ticker + AI Chat modal common to all pages
// ─────────────────────────────────────────────────────────────────────

const API_BASE = '';   // même origine

// ── Navigation: souligner l'onglet actif ─────────────────────────────
(function highlightNav() {
  const page = location.pathname.replace(/\/$/, '').split('/').pop() || 'index.html';
  document.querySelectorAll('[data-nav]').forEach(el => {
    if (el.dataset.nav === page) {
      el.classList.add('text-primary');
      el.classList.remove('text-slate-400', 'dark:text-slate-500');
    }
  });
})();

// ── RSS ticker ────────────────────────────────────────────────────────
async function loadRss() {
  const track = document.getElementById('rss-track');
  if (!track) return;

  try {
    const res = await fetch('/api/rss');
    if (!res.ok) throw new Error('rss fetch failed');
    const { items } = await res.json();
    if (!items || !items.length) return;

    const html = items.map(item =>
      `<span class="mx-6 inline-flex items-center gap-2">
         <span class="text-cyan-300 opacity-60 select-none">◆</span>
         <a href="${item.link}" target="_blank" rel="noopener"
            class="text-white font-light hover:text-cyan-300 transition-colors">${item.title}</a>
       </span>`
    ).join('');

    // Double the content for seamless loop
    track.innerHTML = `<span class="marquee-group">${html}</span><span class="marquee-group">${html}</span>`;

    // Dynamic speed based on content width
    const w = track.scrollWidth / 2;
    const dur = Math.max(20, Math.min(100, w / 80));
    track.style.setProperty('--dur', `${dur}s`);
  } catch (e) {
    console.warn('RSS non disponible:', e);
  }
}

// ── AI Chat ───────────────────────────────────────────────────────────
function buildChatUI() {
  // Floating button
  const btn = document.createElement('button');
  btn.id = 'chat-fab';
  btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
      class="size-6"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
  btn.className = [
    'fixed bottom-24 right-4 z-[100]',
    'size-14 rounded-full bg-primary text-white shadow-xl shadow-orange-500/30',
    'flex items-center justify-center',
    'hover:bg-orange-700 active:scale-95 transition-all duration-200',
  ].join(' ');
  document.body.appendChild(btn);

  // Modal
  const modal = document.createElement('div');
  modal.id = 'chat-modal';
  modal.className = [
    'fixed inset-x-0 bottom-0 z-[200] flex flex-col',
    'bg-white dark:bg-slate-900',
    'border-t border-slate-200 dark:border-slate-700',
    'rounded-t-2xl shadow-2xl',
    'transition-transform duration-300 translate-y-full',
    'h-[75vh] max-h-[600px]',
  ].join(' ');

  modal.innerHTML = `
    <!-- Header -->
    <div class="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
      <div class="flex items-center gap-2">
        <div class="size-8 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold shrink-0">IA</div>
        <div>
          <p class="font-bold text-sm text-slate-900 dark:text-white">Assistant CFDT</p>
          <p class="text-[10px] text-slate-400">Droit du travail · Mairie de Gennevilliers</p>
        </div>
      </div>
      <button id="chat-close" class="size-8 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-5">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>
    <!-- Messages -->
    <div id="chat-messages" class="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
      <div class="flex gap-2">
        <div class="size-7 rounded-full bg-primary shrink-0 flex items-center justify-center text-white text-[10px] font-bold">IA</div>
        <div class="bg-orange-50 dark:bg-orange-900/20 text-slate-800 dark:text-slate-200 rounded-xl rounded-tl-none px-4 py-3 text-sm max-w-[80%] leading-relaxed">
          Bonjour ! Je suis l'assistant CFDT Gennevilliers. Posez-moi vos questions sur vos droits, les accords, les congés, le RIFSEEP…
        </div>
      </div>
    </div>
    <!-- Suggestions -->
    <div id="chat-suggestions" class="px-4 pb-2 flex gap-2 overflow-x-auto">
      <button data-q="Quels sont mes droits de grève ?" class="suggest-btn shrink-0 bg-orange-50 dark:bg-orange-900/20 text-primary text-xs font-medium px-3 py-1.5 rounded-full border border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-900/40 whitespace-nowrap transition-colors">Droit de grève ?</button>
      <button data-q="Comment fonctionne le RIFSEEP ?" class="suggest-btn shrink-0 bg-orange-50 dark:bg-orange-900/20 text-primary text-xs font-medium px-3 py-1.5 rounded-full border border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-900/40 whitespace-nowrap transition-colors">RIFSEEP ?</button>
      <button data-q="Quelles sont les règles de télétravail à la Mairie de Gennevilliers ?" class="suggest-btn shrink-0 bg-orange-50 dark:bg-orange-900/20 text-primary text-xs font-medium px-3 py-1.5 rounded-full border border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-900/40 whitespace-nowrap transition-colors">Télétravail</button>
      <button data-q="Combien de jours de congés pour un agent titulaire ?" class="suggest-btn shrink-0 bg-orange-50 dark:bg-orange-900/20 text-primary text-xs font-medium px-3 py-1.5 rounded-full border border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-900/40 whitespace-nowrap transition-colors">Congés</button>
    </div>
    <!-- Input -->
    <form id="chat-form" class="flex items-center gap-2 px-4 py-3 border-t border-slate-100 dark:border-slate-800">
      <input id="chat-input" type="text" placeholder="Posez votre question…"
        class="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary placeholder-slate-400" />
      <button type="submit" id="chat-send"
        class="size-10 rounded-full bg-primary text-white flex items-center justify-center hover:bg-orange-700 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="size-4">
          <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
        </svg>
      </button>
    </form>`;

  document.body.appendChild(modal);

  // State
  const messages = [
    {
      role: 'system',
      content: `Tu es l'assistant numérique de la section CFDT de la Mairie de Gennevilliers.
Tu réponds aux agents (titulaires et contractuels) sur leurs droits : congés, grève, télétravail, RIFSEEP, 13ème mois, primes, arrêts maladie, retraite fonction publique territoriale.
Tu cites les textes réglementaires quand c'est possible.
Tu es précis, bienveillant et concis. Tu réponds uniquement en français.
Si tu ne sais pas, dis-le honnêtement et oriente vers le secrétariat CFDT.`
    }
  ];

  // Hide FAB – chat is now in the bottom nav
  btn.classList.add('hidden');

  function openModal() {
    modal.classList.remove('translate-y-full');
    document.getElementById('chat-input').focus();
  }
  function closeModal() {
    modal.classList.add('translate-y-full');
  }

  // Expose globally so nav button can open the chat
  window.openChat = openModal;

  btn.addEventListener('click', openModal);
  document.getElementById('chat-close').addEventListener('click', closeModal);

  // Suggestions
  modal.querySelectorAll('.suggest-btn').forEach(b => {
    b.addEventListener('click', () => {
      document.getElementById('chat-input').value = b.dataset.q;
      document.getElementById('chat-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
  });

  function appendMessage(role, text) {
    const wrap = document.createElement('div');
    wrap.classList.add('flex', 'gap-2');
    if (role === 'user') wrap.classList.add('flex-row-reverse');

    const avatar = document.createElement('div');
    avatar.className = role === 'user'
      ? 'size-7 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0 flex items-center justify-center text-slate-700 dark:text-slate-200 text-[10px] font-bold'
      : 'size-7 rounded-full bg-primary shrink-0 flex items-center justify-center text-white text-[10px] font-bold';
    avatar.textContent = role === 'user' ? 'Vous' : 'IA';

    const bubble = document.createElement('div');
    bubble.className = role === 'user'
      ? 'bg-primary text-white rounded-xl rounded-tr-none px-4 py-3 text-sm max-w-[80%] leading-relaxed'
      : 'bg-orange-50 dark:bg-orange-900/20 text-slate-800 dark:text-slate-200 rounded-xl rounded-tl-none px-4 py-3 text-sm max-w-[80%] leading-relaxed whitespace-pre-wrap';
    bubble.textContent = text;

    wrap.appendChild(avatar);
    wrap.appendChild(bubble);

    const container = document.getElementById('chat-messages');
    container.appendChild(wrap);
    container.scrollTop = container.scrollHeight;
    return bubble;
  }

  function appendThinking() {
    const wrap = document.createElement('div');
    wrap.classList.add('flex', 'gap-2');
    wrap.id = 'chat-thinking';

    wrap.innerHTML = `
      <div class="size-7 rounded-full bg-primary shrink-0 flex items-center justify-center text-white text-[10px] font-bold">IA</div>
      <div class="bg-orange-50 dark:bg-orange-900/20 rounded-xl rounded-tl-none px-4 py-3 flex items-center gap-1.5">
        <span class="size-1.5 rounded-full bg-orange-400 animate-bounce" style="animation-delay:0ms"></span>
        <span class="size-1.5 rounded-full bg-orange-400 animate-bounce" style="animation-delay:150ms"></span>
        <span class="size-1.5 rounded-full bg-orange-400 animate-bounce" style="animation-delay:300ms"></span>
      </div>`;

    document.getElementById('chat-messages').appendChild(wrap);
    document.getElementById('chat-messages').scrollTop = 99999;
  }

  document.getElementById('chat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    const userText = input.value.trim();
    if (!userText) return;

    input.value = '';
    const sendBtn = document.getElementById('chat-send');
    sendBtn.disabled = true;

    document.getElementById('chat-suggestions').classList.add('hidden');

    messages.push({ role: 'user', content: userText });
    appendMessage('user', userText);
    appendThinking();

    try {
      const res = await fetch('/api/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'sonar',
          messages,
        }),
      });

      document.getElementById('chat-thinking')?.remove();

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Erreur inconnue' }));
        const text = err.details || err.error || 'Une erreur est survenue.';
        appendMessage('assistant', `⚠️ ${text}`);
        messages.push({ role: 'assistant', content: text });
        return;
      }

      const data = await res.json();
      const reply = data.choices?.[0]?.message?.content || "Je n'ai pas pu générer une réponse.";
      messages.push({ role: 'assistant', content: reply });
      appendMessage('assistant', reply);

    } catch (err) {
      document.getElementById('chat-thinking')?.remove();
      const text = "Impossible de contacter le serveur. Vérifiez votre connexion.";
      appendMessage('assistant', `⚠️ ${text}`);
      messages.push({ role: 'assistant', content: text });
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  });
}

// ── Init ──────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadRss();
  buildChatUI();
});
