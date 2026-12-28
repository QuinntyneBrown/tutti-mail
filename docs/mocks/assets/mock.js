/* mock.js — tiny runtime for HTML mocks. No framework, no build step.
   - theme: ?theme=light|dark, localStorage, the mock bar toggle, or the `t` key
   - chrome: ?chrome=0 hides the mock bar and notes (used for screenshots)
   - data-state links: elements with [data-set-state] swap data-state on a target
   Everything degrades gracefully when JavaScript is off. */
(function () {
  const $ = (selector) => document.querySelector(selector);
  const embedded = window.top !== window.self;
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);

  function readStored(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function store(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } }

  function currentTheme() {
    if (root.dataset.theme === 'dark' || root.dataset.theme === 'light') return root.dataset.theme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  // System leaves the page unpinned, so that it follows the device (L2-047).
  function applyTheme(theme, persist) {
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    if (persist) store('mock-theme', theme);
    theme = currentTheme();
    document.querySelectorAll('[data-theme-toggle]').forEach(function (button) {
      button.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      button.textContent = theme === 'dark' ? '☀ Light' : '☾ Dark';
      button.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }

  // Resolve the palette before loading styles so the first paint uses the right colours.
  const requested = params.get('theme') || readStored('mock-theme');
  if (requested === 'light' || requested === 'dark') root.dataset.theme = requested;

  if (embedded || params.get('chrome') === '0') root.dataset.chrome = 'off';

  document.addEventListener('DOMContentLoaded', initialise);
  function initialise() {
    if (root.dataset.theme) applyTheme(root.dataset.theme, false);
    const modal = $('[role=dialog]');
    $('.app--connect .tabs')?.addEventListener('focusin', (event) => {
      event.target.scrollIntoView({block:'nearest', inline:'nearest'});
    });
    const domain = $('.gate #domain');
    domain?.addEventListener('input', () => {
      $('.gate .field__suffix').textContent = '@' + domain.value;
    });
    // Choices made on the settings screens hold on every screen and after a reload (L2-047, L2-048).
    const choose = (group, name) => $(`[role="radiogroup"][aria-label="${group}"]`)?.querySelectorAll('[role="radio"]').forEach((option) => {
      const on = option.textContent.trim().toLowerCase() === name;
      option.setAttribute('aria-checked', on);
      option.classList.toggle('choice--on', on);
    });
    const theme = params.get('theme') || readStored('mock-theme');
    if (theme) choose('Theme', theme);
    const density = readStored('mock-density');
    if (density) {
      choose('Density', density);
      $('.app')?.classList.toggle('app--compact', density === 'compact');
    }
    const keysOff = () => readStored('mock-shortcuts') === 'off';
    if (keysOff()) $('[role="switch"][aria-label="Single-key shortcuts"]')?.setAttribute('aria-checked', 'false');
    if (readStored('mock-notifications') === 'on' && $('meta[name="mock:screen"]')?.content === 'notifications' && $('meta[name="mock:state"]')?.content === 'default') {
      $('[role="switch"][aria-label="Tell me about new mail"]')?.setAttribute('aria-checked', 'true');
    }
    // Conversation grouping, undo delay, time zone, display name and signature hold across views (L2-008, L2-027, L2-042, L2-044).
    if (readStored('mock-conversations') === 'off') {
      $('[role="switch"][aria-label="Group replies into conversations"]')?.setAttribute('aria-checked', 'false');
      const id = $('meta[name="mock:screen"]')?.content, st = $('meta[name="mock:state"]')?.content;
      if (['inbox', 'starred', 'archive', 'label', 'search', 'conversation'].includes(id) && st !== 'ungrouped' && $('.rows .row:not(.row--skeleton)')) {
        document.querySelectorAll('.row__count').forEach((el) => el.remove());
        const cloneSingle = (base, nextId, subjectText, snippetText) => {
          const copy = base.cloneNode(true);
          copy.dataset.id = nextId;
          copy.classList.remove('row--unread', 'row--checked', 'row--open');
          copy.querySelector('.row__node')?.replaceChildren();
          copy.querySelector('.row__pick')?.setAttribute('aria-checked', 'false');
          const star = copy.querySelector('.row__star');
          if (star) { star.classList.remove('row__star--on'); star.setAttribute('aria-pressed', 'false'); }
          if (subjectText) copy.querySelector('.row__subject').textContent = subjectText;
          copy.querySelectorAll('.row__snippet').forEach((el) => (el.textContent = snippetText));
          copy.querySelector('.row__time').textContent = 'Yesterday';
          return copy;
        };
        if (id === 'inbox' || id === 'conversation') {
          const m2 = $('.rows .row[data-id="m2"]'), m4 = $('.rows .row[data-id="m4"]');
          if (m2 && m4 && !$('.rows .row[data-id="m2a"]')) m4.before(cloneSingle(m2, 'm2a', '', 'Are we still on for Saturday? The soil is paid for.'));
          const m6 = $('.rows .row[data-id="m6"]'), m7 = $('.rows .row[data-id="m7"]');
          if (m6 && m7 && !$('.rows .row[data-id="m6a"]')) m7.before(cloneSingle(m6, 'm6a', 'Lake cabin dates', 'Could you do August? Two weeks are open.'));
          const pos = $('.pane__position');
          if (pos) pos.textContent = pos.textContent.replace('of 12', 'of 14');
        } else if (id === 'label') {
          const m2 = $('.rows .row[data-id="m2"]'), earlierGroup = [...document.querySelectorAll('.rows .group')].find((g) => g.textContent.trim() === 'Earlier');
          if (m2 && earlierGroup && !$('.rows .row[data-id="m2a"]')) {
            const g = document.createElement('li'); g.className = 'group'; g.textContent = 'Yesterday';
            earlierGroup.before(g, cloneSingle(m2, 'm2a', '', 'Are we still on for Saturday? The soil is paid for.'));
            const sub = $('.list > .toolbar .toolbar__sub');
            if (sub && /^\d+$/.test(sub.textContent.trim())) sub.textContent = '3';
          }
        }
      }
    }
    const savedDelay = readStored('mock-delay'), delaySelect = $('select[aria-label="Time to undo a send"]');
    if (savedDelay !== null && delaySelect) delaySelect.value = savedDelay === '0' ? 'Off' : `${savedDelay} seconds`;
    if (savedDelay && savedDelay !== '0' && $('meta[name="mock:screen"]')?.content === 'mail-toast' && $('meta[name="mock:state"]')?.content === 'with-action') {
      const toastText = $('.toast-region .toast > span:first-child');
      if (toastText) toastText.textContent = `Sending in ${savedDelay} seconds…`;
      const timer = $('.toast-region .toast__timer');
      if (timer) timer.style.animationDuration = `${savedDelay}s`;
    }
    delaySelect?.addEventListener('change', (e) => store('mock-delay', e.target.value === 'Off' ? '0' : String(parseInt(e.target.value, 10))));
    const savedZone = readStored('mock-zone'), zoneSelect = $('#zone');
    if (savedZone && zoneSelect && $('meta[name="mock:state"]')?.content !== 'invalid') zoneSelect.value = savedZone;
    zoneSelect?.addEventListener('change', (e) => {
      const val = e.target.value;
      if (!val || val === 'Choose a zone') return;
      store('mock-zone', val);
      [...e.target.options].find((o) => o.value === 'Choose a zone')?.remove();
      e.target.removeAttribute('aria-invalid');
      e.target.removeAttribute('aria-describedby');
      const banner = $('a[href="#zone"]')?.closest('.banner');
      if (banner) banner.hidden = true;
      const help = $('#zone-help')?.closest('.field--invalid');
      if (help) help.hidden = true;
    });
    const initials = (name) => name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2);
    const savedName = readStored('mock-name'), savedSig = readStored('mock-signature');
    if (savedName) {
      const topAvatar = $('.topbar .account .avatar');
      if (topAvatar) topAvatar.textContent = initials(savedName);
      if ($('meta[name="mock:screen"]')?.content === 'profile' && !['invalid', 'edge'].includes($('meta[name="mock:state"]')?.content)) {
        if ($('#display-name')) $('#display-name').value = savedName;
        if ($('.profile b')) $('.profile b').textContent = savedName;
        if ($('.profile .avatar')) $('.profile .avatar').textContent = initials(savedName);
      }
    }
    if (savedSig !== null) {
      const sigBox = $('textarea[aria-label="Signature"]');
      if (sigBox) sigBox.value = savedSig;
      const bodyBox = $('.composer__body');
      if (bodyBox && $('meta[name="mock:screen"]')?.content === 'compose' && ['new', 'reply', 'reply-all', 'forward'].includes($('meta[name="mock:state"]')?.content)) {
        bodyBox.value = bodyBox.value.replace(/\n+Quinntyne(?=\n+----------|$)/, savedSig.trim() ? `\n\n${savedSig.trim()}` : '');
      }
    }
    // A blank or control-character display name cannot be saved, and correcting it clears the invalid state (L2-008).
    const sayName = (box) => {
      const ok = !!box.value.trim() && box.value.length <= 100 && !/[\u0000-\u001f\u007f]/.test(box.value);
      box.form.querySelector('button[type="submit"]').disabled = !ok;
      if (ok) {
        box.closest('.field')?.classList.remove('field--invalid');
        box.removeAttribute('aria-invalid');
        const help = box.closest('.field')?.querySelector('.field__help');
        if (help) help.textContent = '';
        const banner = $('a[href="#display-name"]')?.closest('.banner');
        if (banner) banner.hidden = true;
      }
      return ok;
    };
    $('#display-name')?.addEventListener('input', (e) => sayName(e.target));

    document.addEventListener('click', function (event) {
      const toggle = event.target.closest('[data-theme-toggle]');
      if (toggle) { applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true); return; }
      const chrome = event.target.closest('[data-chrome-toggle]');
      if (chrome) { root.dataset.chrome = root.dataset.chrome === 'off' ? 'on' : 'off'; return; }
      const setter = event.target.closest('[data-set-state]');
      if (setter) {
        const target = document.querySelector(setter.getAttribute('data-target') || 'body');
        if (target) target.dataset.state = setter.getAttribute('data-set-state');
      }
    });


    // File URLs can have separate storage. Carry the theme through navigation.
    function destination(path) {
      const url = new URL(path, location.href);
      url.searchParams.set('theme', !root.dataset.theme && readStored('mock-theme') === 'system' ? 'system' : currentTheme());
      if (root.dataset.chrome === 'off') url.searchParams.set('chrome', '0');
      return url.href;
    }
    const go = (path) => location.assign(destination(path));
    const openPage = (id, state = 'default') => go(`../../pages/${id}/${state}.html`);
    const openDialog = (id, state = 'default') => {
      const path = `../../dialogs/${id}/${state}.html`;
      if (id !== 'palette') return go(path);
      const context = new URLSearchParams({start:'blank'});
      if (!$('.app--page') && !modal && !['drafts','bin','spam'].includes(screenId()) && targets().length) context.set('target','1');
      if (!modal && $('.row--open') && $('.thread__messages')) context.set('reading','1');
      go(path + '?' + context);
    };
    const close = () => {
      if (returnToApps) return returnToApps();
      if (returnToPeople) return returnToPeople();
      const path = modal.querySelector('[data-close]').href;
      const previous = document.referrer;
      if (previous && new URL(previous).pathname === new URL(path).pathname) history.back();
      else go(path + '#return');
    };
    // A search result opens with its query in the box, and Back returns to the results (L2-039).
    const searched = params.get('from') === 'search' && $('template[data-searched]');
    if (searched) {
      $('.search__input').value = 'from:sam';
      $('.search__hint').replaceWith(searched.content.cloneNode(true));
      $('.pane__back').href = destination('../../pages/search/default.html');
    }
    const current = $('.mock-bar [aria-current]');
    if (!embedded) current?.scrollIntoView({ block: 'nearest', inline: 'center' });

    // Select all ticks every row in the list, not only the few the selected state shows (L2-038).
    if (params.get('all')) {
      const all = document.querySelectorAll('.rows .row:not(.row--skeleton)');
      all.forEach((row) => {
        row.classList.add('row--checked');
        row.querySelector('.row__pick')?.setAttribute('aria-checked', 'true');
      });
      for (const text of document.querySelectorAll('.toolbar--selection .toolbar__title, .idle > p:first-of-type')) text.textContent = `${all.length} selected`;
    }

    // The page is inert in the HTML itself, including when scripts are off.
    // Tab cycles within the dialog. F6 switches between the dialog and review tools.
    const focusables = (container) => [...container.querySelectorAll('a[href], button, input, textarea, select, summary, [tabindex="0"]')]
      .filter((el) => !el.matches(':disabled') && el.getClientRects().length);
    if (modal && !embedded) modal.querySelector('[autofocus]')?.focus();
    if (location.hash === '#return') {
      const trigger = document.querySelector('[data-action="shortcuts"], .compose-button');
      trigger?.focus();
    }

    // A label name the server would refuse stays on the page with its reason (L2-033).
    const sayLabel = (box, reason) => {
      const field = box.closest('.field'), help = field.querySelector('.field__help');
      const banner = $('a[href="#name"]')?.closest('.banner');
      field.classList.toggle('field--invalid', !!reason);
      help.replaceChildren(...(reason ? [box.form.querySelector('[data-alert-icon]').content.cloneNode(true), reason] : []));
      if (banner) {
        banner.hidden = !reason;
        if (reason) banner.querySelector('a').textContent = reason.includes('already exists') ? 'Choose an unused name.' : reason;
      }
      if (reason) box.setAttribute('aria-invalid', 'true');
      else box.removeAttribute('aria-invalid');
    };
    const refuseLabel = (form) => {
      const box = form.querySelector('#name'), name = box.value.trim(), lower = name.toLowerCase();
      // The label being edited may keep its own name; the server's folder names are never free.
      const own = $('.card__actions button[type="submit"]')?.textContent.trim() === 'Save label' ? box.defaultValue.toLowerCase() : '';
      const taken = ['inbox', 'starred', 'sent', 'drafts', 'spam', 'bin', 'all',
        ...[...document.querySelectorAll('.table__row .tag')].map((tag) => tag.textContent.toLowerCase()).filter((other) => other !== own)];
      const reason = !name ? 'Give the label a name.'
        : /["\u0000-\u001f\u007f]/.test(name) ? 'A label name has 1 to 60 characters on one line, without quotes.'
          : taken.includes(lower) ? `${name} already exists. Choose another name.` : '';
      if (reason) { sayLabel(box, reason); box.focus(); }
      return !!reason;
    };
    $('[data-alert-icon]')?.closest('form').querySelector('#name').addEventListener('input', (e) => sayLabel(e.target, ''));

    document.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.target;
      if (form.matches('.search')) {
        // An empty search is a cleared one, which returns to the Inbox (L2-039).
        if (form.querySelector('input').value.trim()) openPage('search');
        else openPage('inbox');
        return;
      }
      // A refused or empty recipient list keeps the message open and names the problem (L2-016, L2-042).
      if (form.matches('.composer__sheet')) {
        const to = form.querySelector('#to'), help = form.querySelector('#to-help');
        // Typed words count as recipients, and taking off the refused address frees Send.
        const typed = [...form.querySelectorAll('#to, #cc, #bcc')].flatMap((box) => box.value.split(/[,;\s]+/)).filter(Boolean)
          .map((part) => (part.includes('@') ? part : `${part}@home.arpa`).toLowerCase());
        const outside = typed.find((address) => !address.endsWith('@home.arpa'));
        const unknown = typed.find((address) => !/^(quinntyne|sam|avery|priya|morgan|tutti)@/.test(address));
        const empty = !typed.length && !form.querySelector('.person');
        if (empty || outside || unknown || form.querySelector('.person[data-refused]')) {
          const words = help.querySelector('span');
          if (empty) words.textContent = 'Enter at least one recipient.';
          else if (outside) words.textContent = `${outside} is outside your home. This server only sends to addresses ending in @home.arpa. Remove it to send.`;
          else if (unknown) words.textContent = `No one on M5 uses ${unknown}. Check the spelling.`;
          help.hidden = false;
          to.setAttribute('aria-invalid', 'true');
          to.setAttribute('aria-describedby', 'to-help');
          to.focus();
          return;
        }
        if (readStored('mock-delay') === '0') return go('../../notifications/mail-toast/delivered.html');
      }
      const displayName = form.querySelector('#display-name');
      if (displayName) {
        if (!sayName(displayName)) { displayName.focus(); return; }
        const sig = form.querySelector('textarea[aria-label="Signature"]');
        if (sig && sig.value.length > 4000) { sig.focus(); return; }
        store('mock-name', displayName.value.trim());
        if (sig) store('mock-signature', sig.value);
      }
      if (form.querySelector('[data-alert-icon]') && refuseLabel(form)) return;
      // A new password outside 10 to 256 characters is refused first, then a missing or oversized current one (L2-010, L2-012).
      const next = form.querySelector('#new-password'), current = form.querySelector('#current-password');
      if (next && current) {
        if (next.value.length < 10 || next.value.length > 256) return openDialog('change-password', 'invalid');
        if (!current.value || current.value.length > 256) return openDialog('change-password', 'wrong-password');
      }
      go(form.action);
    });

    // Keyboard movement, undo and touch gestures from the interactive mail examples.
    const visible = () => [...document.querySelectorAll('.rows .row:not(.row--gone)')];
    let cursor = null, last = null, wasOpen = null, pending = '', forget = 0;
    const showToast = (text, action) => {
      const feedback = $('#feedback').content.firstElementChild.cloneNode(true);
      feedback.firstElementChild.textContent = text;
      const undoAction = feedback.querySelector('.toast__action');
      if (!action) undoAction.remove();
      else undoAction.dataset.action = 'undo';
      $('.toast-region').replaceChildren(feedback);
    };
    const point = row => {
      cursor?.classList.remove('row--cursor');
      cursor = row;
      row.classList.add('row--cursor');
      row.querySelector('.row__link')?.focus();
      row.scrollIntoView({block:'nearest'});
    };
    // Reuse the reader controls, replacing the previous conversation with this row's sample.
    const readRow = (row, pane) => {
      $('.row--open')?.classList.remove('row--open');
      row.classList.add('row--open');
      row.classList.remove('row--unread');
      row.querySelector('.row__node').replaceChildren();
      const next = pane.cloneNode(true);
      next.querySelector('.thread__subject').textContent = row.querySelector('.row__subject').textContent;
      next.querySelector('.pane__position').textContent = `${visible().indexOf(row)+1} of ${visible().length}`;
      next.querySelectorAll('.thread > .banner').forEach(el => el.remove());
      const sender = document.createElement('b'), body = document.createElement('p');
      sender.textContent = row.querySelector('.row__who').firstChild.textContent;
      body.textContent = row.querySelector('.row__snippet').textContent;
      next.querySelector('.thread__messages').replaceChildren(sender, body);
      $('.pane').replaceWith(next);
      point(row);
    };
    const move = (step) => {
      const items = visible(); if (!items.length) return;
      const at = items.indexOf(cursor || $('.app--reading .row--open'));
      const next = items[at < 0 ? 0 : Math.max(0, Math.min(items.length - 1, at + step))];
      if (wasOpen) wasOpen.moved = true;
      if ($('.app--reading .thread__messages') && !next.matches('.row--open')) readRow(next, $('.pane'));
      else point(next);
    };
    // Rows other than the two full example threads open with their own sender and excerpt.
    if (params.has('row') && $('.app--reading .thread__messages')) {
      const requested = visible().find(row => row.dataset.id === params.get('row'));
      if (requested && !requested.matches('.row--open')) readRow(requested, $('.pane'));
    }
    const isDraft = (row) => !!row?.querySelector('.row__draft');
    // Marking the open conversation unread closes it and returns to the list (L2-040).
    const closeReader = () => {
      // The list it returns to is the results when the message was opened from a search (L2-039).
      if (searched) return go('../../pages/search/default.html#closed');
      if ($('meta[name="mock:screen"]').content === 'conversation') return openPage('inbox', 'idle');
      $('.row--open')?.classList.remove('row--open');
      const pane = $('.pane');
      pane.className = 'pane pane--idle';
      pane.innerHTML = '<div class="idle"><p>Pick a conversation to read it here</p></div>';
    };
    const toggleRead = (row, unread) => {
      if (!row) return;
      if (row.classList.toggle('row--unread', unread) && row.classList.contains('row--open')) closeReader();
    };
    const screenId = () => $('meta[name="mock:screen"]').content;
    // TM-014. Keep fictional metadata only. Each walkthrough has its own list.
    function appsFlow() {
      const id = screenId(), state = $('meta[name="mock:state"]').content;
      if (!['apps', 'new-token', 'revoke'].includes(id)) return;
      const list = $('.page__body .table');
      if (!list && state !== 'empty') return;
      const rows = [...(list?.children || [])];
      const ref = params.get('apps') || crypto.randomUUID();
      const key = 'mock-apps-' + ref;
      let demo;
      try { demo = JSON.parse(sessionStorage.getItem(key)); } catch { /* static example */ }
      demo ??= {
        items: rows.map((row, i) => ({
          id: String(i), name: row.querySelector('b').textContent,
          used: row.querySelector('small').textContent,
          scopes: [...row.querySelectorAll('.badge')].map(b => b.textContent),
        })),
        revoked: state === 'revoked' ? 'tutti-jobs' : '',
      };
      const { items } = demo;
      const visit = (path, selected) => {
        const url = new URL(path, location.href);
        try {
          sessionStorage.setItem(key, JSON.stringify(demo));
          url.searchParams.set('apps', ref);
          if (selected) url.searchParams.set('selected', selected);
        } catch { /* fall back to the static example */ }
        go(url);
      };
      const back = () => visit('../../pages/apps/' + (!items.length ? 'empty' : demo.revoked ? 'revoked' : 'default') + '.html');
      const follow = (link, run) => {
        link.onclick = e => { e.preventDefault(); e.stopPropagation(); run(); };
      };
      const success = state === 'success';
      if (success && params.has('apps')) {
        if (!demo.showOnce) return back();
        delete demo.showOnce;
        sessionStorage.setItem(key, JSON.stringify(demo));
        window.addEventListener('pagehide', () => { modal.hidden = true; });
        window.addEventListener('pageshow', e => { if (e.persisted) back(); });
      }
      if (success && !params.has('apps')) {
        items.unshift({id: 'sample', name: 'tutti-jobs', scopes: ['Read', 'Send'], used: 'Never used'});
      }
      if (list && !items.length && id === 'apps') return back();
      if (list) {
        const withRead = rows.find(row => row.querySelector('.badge').textContent === 'Read');
        const withoutRead = rows.find(row => row.querySelector('.badge').textContent === 'Send');
        list.replaceChildren(...items.map(item => {
          const row = (item.scopes.includes('Read') ? withRead : withoutRead).cloneNode(true);
          row.querySelector('b').textContent = item.name;
          row.querySelector('small').textContent = item.used;
          row.querySelector('.table__scopes').replaceChildren(...item.scopes.map(scope => {
            const badge = document.createElement('span');
            badge.className = 'badge';
            badge.textContent = scope;
            return badge;
          }));
          const revoke = row.querySelector('a');
          follow(revoke, () => visit(revoke.href, item.id));
          return row;
        }));
      }
      if (id === 'apps') {
        const create = $('.page__body a[href*="/new-token/"]');
        follow(create, () => visit(create.href));
        if (demo.revoked) {
          let notice = $('.page__body .banner--success span');
          if (!notice) {
            notice = document.createElement('div');
            notice.className = 'banner banner--success';
            notice.setAttribute('role', 'status');
            $('.page__body').prepend(notice);
          }
          notice.textContent = demo.revoked + ' is revoked. Programs using it can no longer reach your mail.';
        }
        window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
        return;
      }
      modal.querySelectorAll('[data-close], .dialog__actions a').forEach(link => follow(link, back));
      const selected = items.find(item => item.id === (params.get('selected') ?? '0'));
      if (id === 'revoke') {
        if (!selected) return back();
        $('#dialog-title').textContent = 'Revoke ' + selected.name + '?';
      }
      if (success) {
        const copy = modal.querySelector('[aria-label="Copy token"]');
        copy.onclick = () => {
          copy.setAttribute('aria-label', 'Copied in preview');
          copy.title = 'Copied in preview';
          showToast('Copied in preview');
        };
      }
      const name = modal.querySelector('#name');
      const boxes = [...modal.querySelectorAll('.checks input')];
      if (name && state === 'default' && params.has('apps')) name.value = '';
      const clear = () => {
        modal.querySelector('.banner--danger')?.remove();
        modal.querySelector('#access-help')?.remove();
        boxes.forEach(box => { box.removeAttribute('aria-invalid'); box.removeAttribute('aria-describedby'); });
        name.removeAttribute('aria-invalid');
        name.closest('.field').classList.remove('field--invalid');
        $('#name-help').textContent = 'Shown on mail this program sends.';
      };
      if (name) modal.oninput = clear;
      modal.onsubmit = e => {
        e.preventDefault();
        e.stopPropagation();
        if (state === 'busy' || success) return;
        if (id === 'revoke') {
          demo.revoked = selected.name;
          items.splice(items.indexOf(selected), 1);
          return back();
        }
        clear();
        const value = name.value.trim();
        const scopes = boxes.filter(box => box.checked).map(box => box.closest('label').querySelector('b').textContent);
        const badName = !value || value.length > 60 || /\p{Cc}/u.test(value);
        if (badName || !scopes.length) {
          const target = badName ? name : boxes[0];
          const message = badName ? (value ? 'Use up to 60 characters on one line.' : 'Enter a name for this program.') : 'Choose at least one permission.';
          const alert = document.createElement('div');
          alert.className = 'banner banner--danger';
          alert.setAttribute('role', 'alert');
          alert.textContent = message;
          $('.dialog__body').prepend(alert);
          target.setAttribute('aria-invalid', 'true');
          if (badName) {
            name.closest('.field').classList.add('field--invalid');
            $('#name-help').textContent = message;
          } else {
            const help = document.createElement('small');
            help.id = 'access-help';
            help.textContent = message;
            target.closest('fieldset').append(help);
            boxes.forEach(box => { box.setAttribute('aria-invalid', 'true'); box.setAttribute('aria-describedby', help.id); });
          }
          return target.focus();
        }
        items.unshift({id: crypto.randomUUID(), name: value, scopes, used: 'Never used'});
        demo.revoked = '';
        demo.showOnce = true;
        visit(modal.action);
      };
      return back;
    }
    const returnToApps = appsFlow();

    // Keep each People walkthrough in this tab. Only an opaque reference travels
    // between files. The demo never saves a password (TM-011, TM-012, TM-015).
    function peopleFlow() {
      const id = screenId(), state = $('meta[name="mock:state"]').content;
      if (!['people', 'account-menu', 'rename', 'add-person', 'reset-password', 'delete-account'].includes(id)) return;
      const list = $('.page__body .table:not(.table--log)');
      if (!list) return;
      const rows = [...list.children];
      const key = 'mock-people-' + params.get('people');
      let demo;
      try { demo = JSON.parse(sessionStorage.getItem(key)); } catch { /* use the page fixture */ }
      demo ??= {
        page: id === 'people' ? state : 'default',
        selected: state === 'owner' ? 0 : state === 'disabled' ? 3 : 5,
        accounts: rows.map(row => ({
          name: row.querySelector('b').textContent, address: row.querySelector('small').textContent,
          role: row.querySelector('.badge').textContent, avatar: row.querySelector('.avatar').className,
        })),
        actions: [],
      };
      const { accounts, actions, selected } = demo;
      const person = accounts[selected];
      const visit = path => {
        const url = new URL(path, location.href);
        try {
          // Give each history entry its own selection, even after a deletion.
          const ref = crypto.randomUUID();
          sessionStorage.setItem('mock-people-' + ref, JSON.stringify(demo));
          url.searchParams.set('people', ref);
        } catch { /* storage unavailable */ }
        go(url);
      };
      const back = () => visit('../../pages/people/' + demo.page + '.html');
      const finish = (action, address) => {
        actions.unshift([action, address]);
        actions.length = Math.min(actions.length, 30);
        back();
      };
      list.replaceChildren(...accounts.map((account, index) => {
        const row = rows[0].cloneNode(true), badge = row.querySelector('.badge');
        const avatar = row.querySelector('.avatar'), button = row.querySelector('button');
        if (account.role === 'Owner' && savedName) account.name = savedName;
        avatar.className = account.avatar;
        avatar.textContent = initials(account.name).toUpperCase();
        row.querySelector('b').textContent = account.name;
        row.querySelector('small').textContent = account.address;
        row.classList.toggle('table__row--off', account.role === 'Disabled');
        badge.classList.toggle('badge--accent', account.role === 'Owner');
        badge.textContent = account.role;
        button.setAttribute('aria-label', button.title = 'Manage ' + account.name);
        button.onclick = e => {
          e.stopPropagation();
          demo.selected = index;
          const menu = account.role === 'Owner' ? 'owner' : account.role === 'Disabled' ? 'disabled' : 'default';
          visit('../../dialogs/account-menu/' + menu + '.html');
        };
        return row;
      }));
      if (state === 'owner-only' && accounts.length > 1) $('.page__body .banner--info')?.remove();
      const log = $('.table--log');
      if (log) {
        log.prepend(...actions.map(([action, address]) => {
          const entry = log.firstElementChild.cloneNode(true);
          entry.querySelector('code').textContent = '07:20';
          entry.querySelector('b').textContent = action;
          entry.querySelector('small').textContent = address;
          return entry;
        }));
        while (log.children.length > 30) log.lastElementChild.remove();
      }
      const follow = (link, run) => {
        link.onclick = e => { e.preventDefault(); e.stopPropagation(); run(); };
      };
      if (id === 'people') {
        follow($('.card__actions a'), () => visit('../../dialogs/add-person/default.html'));
        const retry = $('.page__body .banner--warning a');
        if (retry) follow(retry, () => { demo.page = 'default'; back(); });
        return;
      }
      modal.querySelectorAll('[data-close], .dialog__actions a').forEach(link => follow(link, back));
      if (id !== 'add-person') {
        if (!person || (person.role === 'Owner' && !['account-menu', 'rename'].includes(id))) return back();
        for (const el of [$('#dialog-title'), $('#description')]) {
          el.textContent = el.textContent.replace(/Morgan Lee|Priya Raman|Quinntyne|Morgan/, () => person.name);
        }
      }
      if (id === 'account-menu') {
        modal.querySelectorAll('.menu__list a').forEach(link => {
          const action = link.textContent.trim();
          if (person.role === 'Owner' && action !== 'Rename') return link.remove();
          follow(link, () => {
            if (!['Enable', 'Disable'].includes(action)) return visit(link.href);
            person.role = action === 'Enable' ? 'Member' : 'Disabled';
            finish(action === 'Enable' ? 'Account changed' : 'Account disabled', person.address);
          });
        });
        return back;
      }
      const name = modal.querySelector('#name'), local = modal.querySelector('#address');
      const password = modal.querySelector('#password'), submit = modal.querySelector('[type=submit]');
      if (id === 'rename' && state !== 'invalid') name.value = person.name;
      const example = modal.querySelector('[data-example-password]');
      // The design starts with a masked fictional example except on the refused reset.
      const sample = 'Example only';
      if (password && !example) password.value = sample;
      if (example) follow(example, () => {
        password.value = sample;
        password.dispatchEvent(new Event('input', { bubbles: true }));
        password.focus();
      });
      const validate = () => {
        if (state === 'busy') return false;
        const validName = !name || (name.value.trim() && name.value.length <= 100 && !/[\x00-\x1f\x7f-\x9f]/.test(name.value));
        const validAddress = !local || /^[a-z0-9][a-z0-9._-]{0,63}$/.test(local.value);
        submit.disabled = !validName || !validAddress || (!!example && password.value.length < 10);
        return !submit.disabled;
      };
      validate();
      modal.oninput = e => {
        const input = e.target;
        if (example && password.value.length >= 10) example.remove();
        if (input.matches('[aria-invalid]')) {
          input.removeAttribute('aria-invalid');
          input.closest('.field').classList.remove('field--invalid');
          $('#' + input.id + '-help').textContent = input.dataset.hint || '';
        }
        modal.querySelector('.banner--danger')?.remove();
        validate();
      };
      const refuse = (input, message) => {
        input.dataset.hint ??= $('#' + input.id + '-help').textContent;
        input.setAttribute('aria-invalid', 'true');
        input.closest('.field').classList.add('field--invalid');
        $('#' + input.id + '-help').textContent = message;
        input.focus();
      };
      modal.onsubmit = e => {
        e.preventDefault();
        e.stopPropagation();
        if (!validate()) return;
        if (password && (password.value.length < 10 || password.value.length > 256))
          return refuse(password, 'Use 10 to 256 characters.');
        if (id === 'add-person') {
          const address = local.value + '@home.arpa';
          if (accounts.some(a => a.address.toLowerCase() === address))
            return refuse(local, 'This address is in use. Choose another one.');
          accounts.push({ name: name.value.trim(), address, role: 'Member', avatar: 'avatar avatar--blue' });
          return finish('Account created', address);
        }
        if (id === 'rename') {
          person.name = name.value.trim();
          if (person.role === 'Owner') store('mock-name', person.name);
          return finish('Account changed', person.address);
        }
        if (id === 'delete-account') {
          accounts.splice(selected, 1);
          return finish('Account deleted', person.address);
        }
        finish('Password reset', person.address);
      };
      return back;
    }
    const returnToPeople = peopleFlow();

    // Archiving takes mail out of the Inbox only; elsewhere the row stays (L2-032).
    const inInbox = () => ['inbox', 'conversation', 'mail-banner', 'mail-toast'].includes(screenId());
    const checked = () => visible().filter((row) => row.classList.contains('row--checked'));
    // The toolbar and the idle pane follow what is ticked (L2-038).
    const syncSelection = () => {
      const items = visible(), count = checked().length, spare = $('template[data-toolbar]'), shown = $('.list > .toolbar');
      if (spare && shown.classList.contains('toolbar--selection') !== count > 0) {
        const next = spare.content.firstElementChild.cloneNode(true);
        // Its title is no heading until it shows, so that a page has one.
        const title = next.querySelector('.toolbar__title'), heading = document.createElement(shown.querySelector('.toolbar__title').tagName);
        heading.className = title.className;
        heading.textContent = title.textContent;
        title.replaceWith(heading);
        spare.content.replaceChildren(shown);
        spare.before(next);
      }
      for (const scope of [document, spare?.content].filter(Boolean)) {
        const selectAll = scope.querySelector('[aria-label="Select all"]');
        if (selectAll) selectAll.disabled = !items.length;
        const emptyFolder = scope.querySelector('.toolbar a[href$="/confirm.html"]');
        if (emptyFolder) emptyFolder.hidden = !items.length;
      }
      const title = $('.list > .toolbar--selection .toolbar__title');
      if (title) title.textContent = `${count} selected`;
      const idle = $('.pane--idle .idle > p:first-of-type');
      if (idle) idle.textContent = count ? `${count} selected` : 'Pick a conversation to read it here';
      const write = $('.fab');
      if (write) write.hidden = count > 0;
    };
    // A row leaves the list, and the keyboard moves to its neighbour.
    const drop = (target) => {
      const items = visible(), at = items.indexOf(target);
      if (target.classList.contains('row--open')) {
        const pane = $('.pane');
        wasOpen = { row: target, pane: pane?.cloneNode(true), reading: $('.app')?.classList.contains('app--reading') };
        target.classList.remove('row--open');
        $('.app')?.classList.remove('app--reading');
        if (pane) { pane.className = 'pane pane--idle'; pane.innerHTML = '<div class="idle"><p>Pick a conversation to read it here</p></div>'; }
      }
      target.style.height = target.offsetHeight + 'px'; void target.offsetHeight; target.classList.remove('row--cursor'); target.classList.add('row--gone');
      if (cursor === target) {
        cursor = null;
        const next = items[at + 1] || items[at - 1];
        if (next) point(next);
      }
    };
    // A discarded draft and a message deleted for good cannot be brought back, so neither offers Undo.
    const leave = (targets, verb) => {
      targets = [targets].flat().filter((target) => target && !target.classList.contains('row--gone'));
      if (!targets.length || (screenId() === 'bin' && verb === 'moved to the bin')) return;
      const draft = isDraft(targets[0]), many = targets.length > 1;
      const subject = many ? `${targets.length} ${draft ? 'drafts' : 'conversations'}` : draft ? 'Draft' : 'Conversation';
      if (verb === 'archived' && !inInbox()) { last = null; return showToast(`${subject} archived.`, 'Undo'); }
      wasOpen = null;
      targets.forEach(drop);
      if (verb === 'archived' && !many && wasOpen?.pane?.querySelector('.thread__messages') && matchMedia('(min-width: 75rem)').matches) {
        const next = visible().find(row => targets[0].compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) || visible().at(-1);
        if (next) {
          if (wasOpen.reading) $('.app').classList.add('app--reading');
          readRow(next, wasOpen.pane);
        }
      }
      syncSelection();
      if (draft || verb === 'deleted') {
        last = null;
        showToast(`${subject} ${draft ? 'discarded' : 'deleted'}.`);
      } else { last = targets; showToast(`${subject} ${verb}.`, 'Undo'); }
    };
    // A draft can only be discarded (L2-024).
    const unlessDraft = (verb) => { const rows = targets(); if (!isDraft(rows[0])) leave(rows, verb); };
    // The ticked rows, else the one the keyboard is on, else the open one.
    const targets = () => checked().length ? checked() : [cursor || $('.row--open')].filter(Boolean);
    // With nothing pointed at, a key that acts on a conversation points first: you see what it will act on.
    const acting = (run) => () => (targets().length ? run(targets()) : move(1));
    const undo = () => {
      if (!last) return $('.toast')?.remove();
      for (const row of last) {
        row.classList.remove('row--gone', 'row--swiping', 'row--swiping-left', 'row--checked'); row.style.height = '';
        row.querySelector('.row__pick')?.setAttribute('aria-checked', 'false');
      }
      if (wasOpen && !wasOpen.moved && last.includes(wasOpen.row)) {
        $('.row--open')?.classList.remove('row--open');
        point(wasOpen.row);
        wasOpen.row.classList.add('row--open');
        if (wasOpen.reading) $('.app')?.classList.add('app--reading');
        if (wasOpen.pane) $('.pane')?.replaceWith(wasOpen.pane);
      }
      wasOpen = null; last = null; syncSelection(); $('.toast')?.remove();
    };
    // The label picker's icons, kept from the page as built: every list has all three ticks (L2-033).
    const ticks = Object.fromEntries(['true', 'false'].map((on) => [on, $(`.label-dialog__item[aria-checked="${on}"] svg`)?.cloneNode(true)]));
    // A deleted label leaves the list, and its mail is kept (L2-033).
    if (params.get('deleted')) {
      const row = $('.table__row'), name = row?.querySelector('.tag')?.textContent;
      row?.remove();
      const notice = $('.banner--success span');
      if (notice) notice.textContent = `Label ${name} deleted. Its mail is kept.`;
    }
    if (params.get('emptied')) showToast(screenId() === 'bin' ? 'The bin is empty.' : 'Spam is empty.');
    if (params.get('starred')) {
      const star = $('.row--open .row__star');
      star?.classList.add('row__star--on');
      star?.setAttribute('aria-pressed', 'true');
    }
    if (params.get('spam')) leave($('[data-id="m3"]'), 'marked as spam');
    if (params.get('downloaded')) showToast('Original message downloaded.');

    if (location.hash === '#closed') closeReader();

    document.addEventListener('click', (e) => {
      const t = e.target.closest('button, a, [role="option"]');
      if (modal && e.target.matches('.scrim')) return close();
      if (!t) return;
      if (t.matches('[data-close]')) { e.preventDefault(); return close(); }
      if (t.matches('.icon-button[aria-label^="Copy "]') && $('[data-copy-icon]')) {
        const label = t.getAttribute('aria-label');
        const icon = t.querySelector('svg');
        t.replaceChildren($('[data-copy-icon]').content.cloneNode(true));
        t.setAttribute('aria-label', 'Copied in preview');
        setTimeout(() => {
          t.replaceChildren(icon);
          t.setAttribute('aria-label', label);
        }, 1800);
        return;
      }
      if (t.matches('[data-certificate]')) {
        t.nextElementSibling.hidden = false;
        return;
      }
      if (t.matches('[data-dismiss]')) return t.closest('.toast').remove();
      if (t.dataset.action === 'undo') { e.preventDefault(); undo(); return; }
      if (t.dataset.more) {
        e.preventDefault();
        if (t.dataset.more === 'spam') return go('../../pages/inbox/idle.html?spam=1');
        return go(`../../pages/conversation/default.html?${t.dataset.more === 'star' ? 'starred' : 'downloaded'}=1`);
      }
      if (t.textContent.trim() === 'Delete label') { e.preventDefault(); return go('../../pages/labels/success.html?deleted=1'); }
      if (t.matches('a[href]') && !t.getAttribute('href').startsWith('#')) {
        if (t.getAttribute('href').endsWith('notifications/success.html')) store('mock-notifications', 'on');
        const url = new URL(destination(t.href));
        if (['inbox','conversation'].includes(screenId()) && t.matches('.row__link')) url.searchParams.set('row', t.closest('.row').dataset.id);
        if (screenId() === 'search' && t.matches('.row__link') && !isDraft(t.closest('.row'))) url.searchParams.set('from', 'search');
        if (['bin', 'spam'].includes(screenId()) && t.matches('.toolbar a[href$="/empty.html"]')) url.searchParams.set('emptied', '1');
        t.href = url.href;
        return;
      }
      // An operator waits for its value, in place of the last word; anything else runs the search (L2-039).
      if (t.matches('.suggest [role="option"], .suggest .chip')) {
        const text = t.textContent.trim(), box = $('.search__input'), chip = t.matches('.chip');
        if (!text.endsWith(':') && !chip) return openPage('search');
        const before = chip ? box.value.trim() + (box.value.trim() ? ' ' : '') : box.value.slice(0, box.value.lastIndexOf(' ') + 1);
        box.value = before + text;
        return box.focus();
      }
      if (t.matches('[role="option"]')) return openPage('search');
      if (t.matches('.row__star')) {
        const on = t.classList.toggle('row__star--on');
        t.setAttribute('aria-pressed', on);
        // Starred lists only what is starred (L2-032).
        if (!on && screenId() === 'starred') { drop(t.closest('.row')); syncSelection(); }
        return;
      }
      const row = t.closest('.row') || cursor || $('.row--open');
      if (t.matches('.row__pick')) {
        t.setAttribute('aria-checked', row.classList.toggle('row--checked'));
        return syncSelection();
      }
      if (t.matches('[role="switch"]')) {
        if (t.matches('[data-stays-off]')) return;
        const on = t.getAttribute('aria-checked') !== 'true';
        t.setAttribute('aria-checked', on);
        if (t.getAttribute('aria-label') === 'Single-key shortcuts') store('mock-shortcuts', on ? 'on' : 'off');
        if (t.getAttribute('aria-label') === 'Group replies into conversations') store('mock-conversations', on ? 'on' : 'off');
        if (t.getAttribute('aria-label') === 'Tell me about new mail') {
          store('mock-notifications', on ? 'on' : 'off');
          const screen = $('meta[name="mock:screen"]')?.content, st = $('meta[name="mock:state"]')?.content;
          if (screen === 'permission' && ((st === 'info' && on) || (st === 'success' && !on) || (st === 'with-action' && on))) {
            $('.page__body > .banner')?.remove();
          }
          if (!on && st === 'success') {
            document.querySelectorAll('.page__body > .banner--success').forEach((b) => b.remove());
          }
        }
        return;
      }
      if (t.matches('[role="radio"]')) {
        const group = t.closest('[role="radiogroup"]');
        group.querySelectorAll('[role="radio"]').forEach((option) => {
          option.setAttribute('aria-checked', option === t);
          if (option.matches('.choice')) option.classList.toggle('choice--on', option === t);
        });
        if (t.matches('.dot-choice')) t.append(group.querySelector('svg'));
        if (group.getAttribute('aria-label') === 'Theme') {
          const theme = t.textContent.trim().toLowerCase();
          applyTheme(theme, true);
        }
        if (group.getAttribute('aria-label') === 'Density') {
          const density = t.textContent.trim().toLowerCase();
          store('mock-density', density);
          $('.app')?.classList.toggle('app--compact', density === 'compact');
        }
        return;
      }
      if (t.dataset.action && ['drawer','shortcuts','palette'].includes(t.dataset.action)) return openDialog(t.dataset.action);
      const name = t.getAttribute('aria-label') || t.textContent.trim();
      // Ticked on all of the selection: take it off. Mixed or empty: put it on all of it (L2-033).
      if (t.matches('.label-dialog__item')) {
        const on = String(t.getAttribute('aria-checked') !== 'true');
        t.setAttribute('aria-checked', on);
        if (ticks[on]) t.querySelector('svg').replaceWith(ticks[on].cloneNode(true));
        modal?.querySelector('.banner--danger')?.remove();
        return;
      }
      // A toolbar over a selection acts on every ticked row (L2-034).
      if (t.closest('.toolbar--selection')) {
        const verb = { Archive: 'archived', Bin: 'moved to the bin', Restore: 'restored', 'Delete for good': 'deleted',
          'Not spam': 'moved to Inbox', 'Report spam': 'marked as spam', 'Discard drafts': 'discarded' }[name];
        if (verb) return leave(checked(), verb);
        if (name === 'Mark as read or unread') {
          const rows = checked(), unread = !rows.some((row) => row.classList.contains('row--unread'));
          return rows.forEach((row) => toggleRead(row, unread));
        }
      }
      if (/^(Show|Hide) password/.test(name)) {
        const input = t.parentElement.querySelector('input');
        input.type = input.type === 'text' ? 'password' : 'text';
        if (t.closest('.gate')) {
          if (input.placeholder) input.placeholder = input.type === 'text' ? 'Example only' : '••••••••••••';
          const icons = $('[data-hide-icon]').content;
          const current = t.querySelector('svg');
          current.replaceWith(icons.firstElementChild);
          icons.append(current);
        }
        t.setAttribute('aria-label', t.title = input.type === 'text' ? 'Hide password' : 'Show password');
        return;
      }
      if (/^Archive/.test(name)) return leave(row, 'archived');
      if (name === 'Restore') return leave(row, 'restored');
      if (name === 'Delete for good') return leave(row, 'deleted');
      if (name === 'Not spam') return leave(row, 'moved to Inbox');
      if (/^Bin/.test(name)) return leave(row, 'moved to the bin');
      if (/^Mark unread/.test(name)) return toggleRead($('.row--open'), true);
      if (/^Mark/.test(name)) return toggleRead(row);
      if (/^Label/.test(name)) return openDialog('apply-label');
      // A list's More actions opens the command palette; a message's More opens its menu (L2-049, L2-040).
      if (name === 'More actions') return openDialog('palette');
      if (name === 'More') return openDialog('more');
      if (/^Reply|^Forward/.test(name)) return openDialog('compose',{ Forward: 'forward', 'Reply all': 'reply-all' }[name] || 'reply');
      if (/^Edit /.test(name)) return openPage('labels','edit');
      if (/^Delete /.test(name)) return openPage('labels','confirm');
      if (/^Remove /.test(name)) {
        // Taking off the file that was uploading or had failed frees Send (L2-043).
        const file = t.closest('.file');
        if (file && (file.matches('.file--uploading') || /Upload failed/.test(file.textContent))) {
          const send = $('.composer__foot .button--primary');
          send.disabled = false;
          send.type = 'submit';
          $('.composer__sheet > .banner:not(#to-help)')?.remove();
        }
        return t.closest('.file,.person')?.remove();
      }
      if (name === 'Minimise') return openDialog('compose','minimised');
      if (name === 'Link' && modal) return openDialog('compose','link');
      if (/^Discard draft/.test(name)) return t.closest('.row') ? leave(row, 'discarded') : openPage('drafts','empty');
      if (name === 'Insert image') return openDialog('compose','inline-image');
      if (name === 'Attach files') return openDialog('compose','attach');
      if (name === 'Change density') return store('mock-density', $('.app').classList.toggle('app--compact') ? 'compact' : 'comfortable');
      if (name === 'Select all' || name === 'Clear selection') {
        const id = $('meta[name="mock:screen"]').content;
        const screen = ['conversation','mail-banner','mail-toast'].includes(id) ? 'inbox' : id;
        go(`../../pages/${screen}/${name === 'Select all' ? 'selected.html?all=1' : 'default.html'}`);
      }
      if (name === 'Check for new mail') showToast('Mail is up to date.');
    });

    // The review states have sample text. Opening the palette starts a fresh search.
    const command = $('.palette__input input');
    if (command) {
      const results = $('.palette [data-results]');
      const filter = () => {
        const query = command.value.trim();
        const choices = [...$('[data-commands]').content.children].filter(item => {
          if (params.has('start') && item.dataset.needs && !params.has(item.dataset.needs)) return false;
          return item.querySelector('span').textContent.toLowerCase().includes(query.toLowerCase());
        });
        results.replaceChildren(...choices.map(item => item.cloneNode(true)));
        if (!choices.length) results.append($('[data-empty]').content.cloneNode(true));
        else if (query) {
          results.append($('[data-search]').content.cloneNode(true));
          results.lastElementChild.querySelector('span').textContent = `Search all mail for “${query}”`;
        }
        results.querySelector('.suggest__item')?.classList.add('suggest__item--active');
      };
      command.addEventListener('input', filter);
      if (params.get('start') === 'blank') { command.value = ''; filter(); }
      command.addEventListener('keydown', e => {
        if (!['ArrowUp','ArrowDown','Enter'].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        const choices = [...results.querySelectorAll('a')];
        const active = results.querySelector('.suggest__item--active') || choices[0];
        if (e.key === 'Enter') return active?.click();
        if (choices.length < 2) return;
        const step = e.key === 'ArrowDown' ? 1 : -1;
        const next = choices[(choices.indexOf(active) + step + choices.length) % choices.length];
        active.classList.remove('suggest__item--active');
        next.classList.add('suggest__item--active');
        next.scrollIntoView({block:'nearest'});
      });
    }

    document.addEventListener('keydown', (e) => {
      const key = e.key;
      const typing = e.target.matches('input,textarea,select,[contenteditable]');
      if (modal && key === 'Escape') { e.preventDefault(); close(); return; }
      if (modal && key === 'F6' && root.dataset.chrome !== 'off') {
        e.preventDefault();
        (modal.contains(e.target) ? current : modal.querySelector('[autofocus]')).focus();
        return;
      }
      if (modal && key === 'Tab') {
        const scope = e.target.closest('.mock-bar') || modal;
        const items = focusables(scope);
        if (e.target === (e.shiftKey ? items[0] : items.at(-1))) {
          e.preventDefault();
          (e.shiftKey ? items.at(-1) : items[0]).focus();
        }
        return;
      }
      if (key === 't' && pending !== 'g' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
      if (key.startsWith('Arrow') && e.target !== command && !e.target.matches('textarea')) {
        const group = e.target.closest('[role="radiogroup"],[role="tablist"],.dialog__body,.search--open');
        if (group) {
          const items = focusables(group);
          const step = ['ArrowLeft','ArrowUp'].includes(key) ? -1 : 1;
          e.preventDefault();
          const next = items[(items.indexOf(e.target) + step + items.length) % items.length];
          next.focus();
          if (next.matches('[role="radio"]')) next.click();
          return;
        }
      }
      if (key === 'Enter' && e.target.matches('[role="option"]')) e.target.click();
      if (modal) {
        if (key === 'Enter' && (e.ctrlKey || e.metaKey)) modal.querySelector('button[type="submit"]:enabled')?.click();
        // In the composer: attach a file, and the palette still opens (L2-049).
        if ((e.ctrlKey || e.metaKey) && modal.querySelector('.composer__sheet')) {
          if (e.shiftKey && key.toLowerCase() === 'a') { e.preventDefault(); openDialog('compose','attach'); }
          if (key.toLowerCase() === 'k') { e.preventDefault(); openDialog('palette'); }
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && key.toLowerCase() === 'k' && $('.app')) { e.preventDefault(); openDialog('palette'); return; }
      if (key === 'Escape' && $('.app--page') && !(e.target.matches('.search__input') && e.target.value)) { e.preventDefault(); openPage('inbox'); return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey || !$('.app')) return;
      if (keysOff() && key !== 'Escape') return;
      if (pending === 'g') {
        pending = '';
        const to = { i:'inbox',s:'starred',t:'sent',d:'drafts',a:'archive' }[key];
        if (to) openPage(to);
        return;
      }
      if (key.startsWith('Arrow') && (e.shiftKey || !(e.target === document.body || e.target.closest('.row__link')))) return;
      if (key === 'Enter' && !e.target.closest('button,a') && !$('.app--page')) {
        (targets()[0] || visible()[0])?.querySelector('a.row__link')?.click();
        return;
      }
      const onSettings = !!$('.app--page'), hasThread = !!$('.pane:not(.pane--idle) .thread__messages');
      const mailOnly = (fn) => () => { if (!onSettings) fn(); };
      const onThread = (state) => () => { if (!onSettings && hasThread) openDialog('compose', state); };
      const act = {
        j: mailOnly(() => move(1)), k: mailOnly(() => move(-1)), ArrowDown: mailOnly(() => { e.preventDefault(); move(1); }), ArrowUp: mailOnly(() => { e.preventDefault(); move(-1); }), e: mailOnly(acting(() => unlessDraft('archived'))), '#': mailOnly(acting((rows) => leave(rows,'moved to the bin'))),
        '!': mailOnly(acting(() => { if (screenId() !== 'spam') unlessDraft('marked as spam'); })), a: onThread('reply-all'),
        Escape: () => {
          if ($('.row--open')) return closeReader();
          checked().forEach(row => row.querySelector('.row__pick').click());
          cursor?.classList.remove('row--cursor');
          cursor = null;
          e.target.blur();
        },
        z: () => last ? undo() : $('.toast__action[data-undo]')?.click(),
        s: mailOnly(acting((rows) => rows.forEach((row) => row.querySelector('.row__star')?.click()))), x: mailOnly(acting(() => (cursor || $('.row--open'))?.querySelector('.row__pick')?.click())), u: mailOnly(acting((rows) => { if (!isDraft(rows[0])) rows.forEach((row) => toggleRead(row, cursor || checked().length ? undefined : true)); })),
        c: () => openDialog('compose'), r: onThread('reply'), f: onThread('forward'),
        l: mailOnly(acting((rows) => { if (!isDraft(rows[0])) openDialog('apply-label'); })), '/': () => { e.preventDefault(); $('.search__input')?.focus(); },
        '?': () => openDialog('shortcuts'),
        g: () => { pending = 'g'; clearTimeout(forget); forget = setTimeout(() => (pending = ''), 1500); },
      }[key];
      act?.();
    });
    // Swipe on touch: right archives, left bins. The same actions have buttons and keys.
    let swipe = null;
    document.addEventListener('pointerdown', (e) => { const r = e.target.closest('.row'); if (r && e.pointerType === 'touch') swipe = { r, x: e.clientX, y: e.clientY, dx: 0 }; });
    document.addEventListener('pointermove', (e) => {
      if (!swipe) return;
      const dx = e.clientX - swipe.x;
      if (!swipe.dx && Math.abs(e.clientY - swipe.y) > Math.abs(dx)) return void (swipe = null);
      swipe.dx = dx; swipe.r.classList.toggle('row--swiping', dx > 0); swipe.r.classList.toggle('row--swiping-left', dx < 0);
      swipe.r.querySelector('.row__body').style.transform = `translateX(${dx}px)`;
    });
    const end = (e) => {
      if (!swipe) return;
      const { r, dx } = swipe; swipe = null;
      r.querySelector('.row__body').style.transform = ''; r.classList.remove('row--swiping', 'row--swiping-left');
      if (e.type === 'pointerup' && Math.abs(dx) > r.offsetWidth * 0.35) leave(r, dx > 0 && !isDraft(r) ? 'archived' : 'moved to the bin');
    };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  }
})();
