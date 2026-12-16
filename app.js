/**
 * Komornik Sądowy przy Sądzie Rejonowym w Wąbrzeźnie — Karolina Pokora-Urbańska
 * 1. Live office status in Europe/Warsaw timezone
 * 2. One-click clipboard copy with fallback & ARIA live toast confirmation
 * 3. Native <dialog> expandable Google Map modal with focus restoration
 * 4. Accessible mobile navigation drawer
 */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Live Office Status (Europe/Warsaw)
     Mon: 8:30–17:00 | Tue–Fri: 8:30–15:15 | Next opening when closed
     ------------------------------------------------------------------------ */
  function getPolishHolidaySet(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;

    const fmt = (dt) => {
      const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const da = String(dt.getUTCDate()).padStart(2, '0');
      return mo + '-' + da;
    };
    const addDays = (offset) => fmt(new Date(Date.UTC(year, month - 1, day + offset)));

    return new Set([
      '01-01', // Nowy Rok
      '01-06', // Trzech Króli
      '05-01', // Święto Pracy
      '05-03', // Święto Konstytucji 3 Maja
      '08-15', // Wniebowzięcie NMP
      '11-01', // Wszystkich Świętych
      '11-11', // Narodowe Święto Niepodległości
      '12-24', // Wigilia Bożego Narodzenia
      '12-25', // Boże Narodzenie (I dzień)
      '12-26', // Boże Narodzenie (II dzień)
      addDays(0),  // Wielkanoc
      addDays(1),  // Poniedziałek Wielkanocny
      addDays(49), // Zielone Świątki
      addDays(60), // Boże Ciało
    ]);
  }

  const holidayCache = new Map();
  function getHolidaysForYear(year) {
    if (!holidayCache.has(year)) {
      holidayCache.set(year, getPolishHolidaySet(year));
    }
    return holidayCache.get(year);
  }

  function isWorkingDayUtc(dt) {
    const dow = dt.getUTCDay();
    if (dow === 0 || dow === 6) return false;
    const y = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return !getHolidaysForYear(y).has(`${mm}-${dd}`);
  }

  const WEEKDAY_LOCATIVE = {
    1: 'w poniedziałek',
    2: 'we wtorek',
    3: 'w środę',
    4: 'w czwartek',
    5: 'w piątek',
  };

  function updateOfficeStatus() {
    const statusWrap = document.getElementById('office-status');
    const statusTextEl = document.getElementById('office-status-text');
    const statusDotEl = document.getElementById('office-status-dot');
    if (!statusWrap || !statusTextEl || !statusDotEl) return;

    try {
      const parts = new Intl.DateTimeFormat('pl-PL', {
        timeZone: 'Europe/Warsaw',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(new Date());

      const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
      const year = parseInt(map.year, 10);
      const month = parseInt(map.month, 10);
      const dayNum = parseInt(map.day, 10);
      const hour = parseInt(map.hour, 10);
      const minute = parseInt(map.minute, 10);

      if ([year, month, dayNum, hour, minute].some(Number.isNaN)) {
        throw new Error('Invalid date parts');
      }

      const todayUtc = new Date(Date.UTC(year, month - 1, dayNum));
      const dow = todayUtc.getUTCDay();
      const mins = hour * 60 + minute;
      const openStart = 8 * 60 + 30;
      const todayWorking = isWorkingDayUtc(todayUtc);

      let isOpen = false;
      let label = '';

      if (todayWorking) {
        if (dow === 1) {
          isOpen = mins >= openStart && mins < 17 * 60;
          if (isOpen) label = 'Kancelaria czynna dziś do 17:00';
        } else if (dow >= 2 && dow <= 5) {
          isOpen = mins >= openStart && mins < 15 * 60 + 15;
          if (isOpen) label = 'Kancelaria czynna dziś do 15:15';
        }
      }

      if (!isOpen) {
        if (todayWorking && mins < openStart) {
          label = 'Otwarcie dziś o 8:30';
        } else {
          for (let offset = 1; offset <= 14; offset += 1) {
            const cand = new Date(Date.UTC(year, month - 1, dayNum + offset));
            if (isWorkingDayUtc(cand)) {
              if (offset === 1) {
                label = 'Otwarcie jutro o 8:30';
              } else if (offset <= 6 && WEEKDAY_LOCATIVE[cand.getUTCDay()]) {
                label = `Otwarcie ${WEEKDAY_LOCATIVE[cand.getUTCDay()]} o 8:30`;
              } else {
                const dd = String(cand.getUTCDate()).padStart(2, '0');
                const mm = String(cand.getUTCMonth() + 1).padStart(2, '0');
                label = `Otwarcie ${dd}.${mm} o 8:30`;
              }
              break;
            }
          }
        }
      }

      if (label) {
        statusTextEl.textContent = label;
        statusDotEl.classList.toggle('status-dot--open', isOpen);
        statusDotEl.classList.toggle('status-dot--next', !isOpen);
        statusWrap.hidden = false;
      } else {
        statusWrap.hidden = true;
        statusTextEl.textContent = '';
        statusDotEl.classList.remove('status-dot--open', 'status-dot--next');
      }
    } catch (_) {
      statusWrap.hidden = true;
      statusTextEl.textContent = '';
      statusDotEl.classList.remove('status-dot--open', 'status-dot--next');
    }
  }

  /* ------------------------------------------------------------------------
     2. One-Click Clipboard Copy + ARIA Live Toast
     ------------------------------------------------------------------------ */
  function initCopyButtons() {
    const toast = document.getElementById('copy-toast');
    let toastTimer = null;

    function showToast(message) {
      if (!toast) return;
      toast.textContent = message;
      toast.setAttribute('data-visible', 'true');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.setAttribute('data-visible', 'false');
      }, 2400);
    }

    document.querySelectorAll('[data-copy]').forEach((btn) => {
      const labelNode = btn.querySelector('.copy-btn__label');
      const originalText = labelNode ? labelNode.textContent : 'Kopiuj';
      let btnTimer = null;

      btn.addEventListener('click', async () => {
        const value = btn.getAttribute('data-copy') || '';
        const label = btn.getAttribute('data-copy-label') || 'Dane';

        let copied = false;
        if (navigator.clipboard && window.isSecureContext) {
          try {
            await navigator.clipboard.writeText(value);
            copied = true;
          } catch (_) {
            copied = false;
          }
        }

        if (!copied) {
          try {
            const ta = document.createElement('textarea');
            ta.value = value;
            ta.setAttribute('readonly', '');
            ta.className = 'sr-only';
            document.body.appendChild(ta);
            ta.select();
            copied = document.execCommand('copy');
            document.body.removeChild(ta);
          } catch (_) {
            copied = false;
          }
        }

        if (copied) {
          btn.setAttribute('data-copied', 'true');
          if (labelNode) labelNode.textContent = 'Skopiowano';
          showToast('Skopiowano: ' + label);
          clearTimeout(btnTimer);
          btnTimer = setTimeout(() => {
            btn.setAttribute('data-copied', 'false');
            if (labelNode) labelNode.textContent = originalText;
          }, 2200);
        } else {
          showToast('Nie udało się skopiować — zaznacz tekst ręcznie.');
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. Accessible Native <dialog> Modals (Expanded Google Map & ZBP QR Code)
     ------------------------------------------------------------------------ */
  function bindDialogModal(modalId, closeId, triggerSelector) {
    const modal = document.getElementById(modalId);
    const closeBtn = document.getElementById(closeId);
    const triggers = Array.from(document.querySelectorAll(triggerSelector));
    if (!modal || !closeBtn || !triggers.length) return;

    let lastTrigger = null;

    function restoreFocus() {
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    }

    function openModal(trigger) {
      lastTrigger = trigger || document.activeElement;
      if (typeof modal.showModal === 'function') {
        modal.showModal();
      } else {
        modal.setAttribute('open', '');
      }
      closeBtn.focus();
    }

    function closeModal() {
      if (typeof modal.close === 'function' && modal.open) {
        modal.close();
      } else {
        modal.removeAttribute('open');
        restoreFocus();
      }
    }

    triggers.forEach((btn) => {
      btn.addEventListener('click', () => openModal(btn));
    });
    closeBtn.addEventListener('click', closeModal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });

    modal.addEventListener('close', restoreFocus);
  }

  function initMapModal() {
    bindDialogModal('map-modal', 'close-map-modal', '#open-map-modal, [data-open-map-modal]');
  }

  function initQrModal() {
    bindDialogModal('qr-modal', 'close-qr-modal', '[data-open-qr-modal]');
  }

  /* ------------------------------------------------------------------------
     4. Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  function initMobileNav() {
    const toggle = document.getElementById('nav-toggle');
    const drawer = document.getElementById('nav-mobile');
    if (!toggle || !drawer) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Zamknij menu nawigacji' : 'Otwórz menu nawigacji');
      drawer.setAttribute('data-open', String(open));
    }

    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!open);
    });

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
    });

    document.addEventListener('click', (e) => {
      if (toggle.getAttribute('aria-expanded') === 'true' && !e.target.closest('.site-header')) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    const desktopMq = window.matchMedia('(min-width: 1181px)');
    const handleMqChange = (e) => {
      if (e.matches && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
      }
    };
    if (typeof desktopMq.addEventListener === 'function') {
      desktopMq.addEventListener('change', handleMqChange);
    }
  }

  /* ------------------------------------------------------------------------
     5. Crisp Mobile Touch & Finger-Press Feedback (.is-pressed)
     ------------------------------------------------------------------------ */
  function initTouchPressFeedback() {
    document.addEventListener('touchstart', () => {}, { passive: true });

    const selector = '.btn, .copy-btn, .topic-link, .faq-item__summary, .nav-cta, .nav-toggle, .nav-mobile a';
    let activeEl = null;
    let activePointerId = null;
    let releaseTimer = null;
    let startX = 0;
    let startY = 0;

    function clearAllPressed() {
      clearTimeout(releaseTimer);
      releaseTimer = null;
      activeEl = null;
      activePointerId = null;
      document.querySelectorAll('.is-pressed').forEach((node) => {
        node.classList.remove('is-pressed');
      });
    }

    document.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      const el = e.target.closest(selector);
      if (!el) return;
      clearAllPressed();
      activeEl = el;
      activePointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      el.classList.add('is-pressed');
    });

    document.addEventListener('pointermove', (e) => {
      if (!activeEl || e.pointerId !== activePointerId) return;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 14) {
        clearAllPressed();
      }
    });

    document.addEventListener('pointerup', (e) => {
      if (!activeEl || e.pointerId !== activePointerId) return;
      const target = activeEl;
      activeEl = null;
      activePointerId = null;
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(() => {
        target.classList.remove('is-pressed');
      }, 220);
    });

    document.addEventListener('pointercancel', clearAllPressed);
    window.addEventListener('pageshow', clearAllPressed);
    window.addEventListener('blur', clearAllPressed);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearAllPressed();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateOfficeStatus();
    setInterval(updateOfficeStatus, 60000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) updateOfficeStatus();
    });
    window.addEventListener('pageshow', updateOfficeStatus);
    initCopyButtons();
    initMapModal();
    initQrModal();
    initMobileNav();
    initTouchPressFeedback();
  });
})();

// Search the published list locally. No address or search term leaves the page.
(() => {
  const box = document.getElementById('town-search');
  if (!box) return;
  const input = box.querySelector('input');
  const output = box.querySelector('.town-results');
  const normalize = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł','l').replace(/[-\s]+/g,' ').trim();
  const towns = [['Wąbrzeźno', 'Miasto Wąbrzeźno']];
  for (const row of document.querySelectorAll('#wykaz-miejscowosci details')) {
    const district = row.querySelector('summary').textContent.trim();
    const names = row.querySelector('.faq-item__body').textContent.trim().replace(/\.$/,'');
    for (const name of names.split(',')) towns.push([name.trim(), district]);
  }
  input.addEventListener('input', () => {
    const query = normalize(input.value);
    output.replaceChildren();
    if (!query) return;
    const matches = towns.filter(([town]) => normalize(town).includes(query));
    if (!matches.length) {
      output.textContent = 'Brak miejscowości w wykazie. Sprawdź pisownię lub skontaktuj się z kancelarią, aby ustalić właściwość.';
      return;
    }
    const list = document.createElement('ul');
    for (const [town, district] of matches) {
      const item = document.createElement('li');
      item.textContent = town + ' — ' + district;
      list.append(item);
    }
    output.append(list);
  });
  function openDistrict() {
    const row = document.getElementById(location.hash.slice(1));
    if (row?.matches('#wykaz-miejscowosci details')) row.open = true;
  }
  window.addEventListener('hashchange', openDistrict);
  for (const link of document.querySelectorAll('.tag-cloud a')) {
    link.addEventListener('click', () => {
      const row = document.getElementById(link.hash.slice(1));
      if (row?.matches('details')) row.open = true;
    });
  }
  openDistrict();
  box.hidden = false;
})();

// Shortcuts appear only after scrolling, leaving room for the menu and keyboard.
(() => {
  const bar = document.querySelector('.mobile-actions');
  if (!bar) return;
  const refresh = () => { bar.hidden = window.scrollY < 70 && !bar.matches(':focus-within'); };
  window.addEventListener('scroll', refresh, {passive: true});
  window.addEventListener('pageshow', refresh);
  bar.addEventListener('focusout', () => requestAnimationFrame(refresh));
  refresh();
})();

(() => {
  const select = document.getElementById('purpose');
  if (!select) return;
  const picker = select.closest('.form-picker');
  const cards = [...document.querySelectorAll('#forms .doc-row')];
  function filter() {
    for (const card of cards) card.hidden = !!select.value && select.value !== card.id;
    picker.querySelector('[role=status]').textContent = select.value
      ? cards.find(card => !card.hidden).querySelector('h2').textContent
      : 'Widoczne są wszystkie wnioski.';
  }
  function followLink() {
    const target = cards.find(card => '#' + card.id === location.hash);
    select.value = target?.id || '';
    filter();
    if (target) picker.scrollIntoView({block: 'start'});
  }
  select.addEventListener('change', () => {
    filter();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  });
  picker.hidden = false;
  window.addEventListener('hashchange', followLink);
  followLink();
})();

// Static, same-origin index. The query stays in the input and is never part of a URL.
(() => {
  const search = document.getElementById('find');
  if (!search) return;
  const matches = document.getElementById('matches');
  const plain = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ł','l').replace(/[^a-z0-9]+/g,' ').trim();
  let index;
  function show() {
    matches.replaceChildren();
    const q = plain(search.value);
    if (!q) return;
    if (q.length < 2) { matches.textContent = 'Wpisz co najmniej dwa znaki.'; return; }
    if (!index) { matches.textContent = 'Wczytuję wykaz…'; return; }
    const terms = q.split(' ');
    const found = index.filter(row => terms.every(word => row.text.includes(word)));
    if (!found.length) {
      matches.textContent = 'Brak wyników. Sprawdź pisownię lub skontaktuj się z kancelarią.';
      return;
    }
    const score = row => {
      let s = row.isMain ? 20 : row.district ? 8 : 0;
      if (row.name === q) s += 120;
      if (row.kwPhrases.includes(q)) s += 105;
      if (terms.every(t => row.nameWords.includes(t))) s += 80;
      if (terms.every(t => row.kwWordSet.has(t))) s += 75;
      if (row.name.startsWith(q)) s += 60;
      if (terms.every(t => row.nameWords.some(w => w.startsWith(t)))) s += 45;
      if (terms.every(t => row.kwWords.some(w => w.startsWith(t)))) s += 40;
      if (terms.every(t => row.wordSet.has(t))) s += 25;
      if (terms.every(t => row.words.some(w => w.startsWith(t)))) s += 15;
      return s;
    };
    found.sort((a,b) => score(b) - score(a));
    const list = document.createElement('ul');
    for (const row of found.slice(0,8)) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.textContent = row.title;
      link.href = row.path;
      item.append(link);
      list.append(item);
    }
    matches.append(list);
    if (found.slice(0,8).some(row => row.district)) matches.append('Właściwość kancelarii zależy też od rodzaju sprawy.');
    if (found.length > 8) matches.append(' Doprecyzuj zapytanie, aby zawęzić wyniki.');
  }
  let loading = false;
  async function load() {
    if (index || loading) return;
    loading = true;
    try {
      const response = await fetch('/assets/szukaj.json?v=5');
      if (!response.ok) throw Error();
      index = (await response.json()).map(([title,path,content,district,keywords]) => {
        const name = plain(district ? title.split(' — ')[0] : title);
        const kwRaw = keywords || '';
        const kwPhrases = kwRaw ? kwRaw.split('|').map(plain).filter(Boolean) : [];
        const kwWords = kwRaw ? plain(kwRaw).split(' ').filter(Boolean) : [];
        const text = plain(district ? title.split(' — ')[0] : title+' '+content+' '+kwRaw);
        const words = text ? text.split(' ') : [];
        const isFaq = path.includes('#pytanie-');
        return {
          title,
          path,
          district,
          name,
          nameWords: name ? name.split(' ') : [],
          kwPhrases,
          kwWords,
          kwWordSet: new Set(kwWords),
          text,
          words,
          wordSet: new Set(words),
          isFaq,
          isMain: !district && !isFaq
        };
      });
      show();
    } catch {
      matches.textContent = 'Nie udało się pobrać wykazu. Skorzystaj z tematów poniżej.';
    } finally { loading = false; }
  }
  search.addEventListener('focus',load);
  search.addEventListener('input', () => { show(); load(); });
  search.closest('search').hidden = false;
})();

function revealQuestion() {
  const item = document.getElementById(location.hash.slice(1));
  if (item?.matches('details[id^="pytanie-"]')) item.open = true;
}
window.addEventListener('hashchange', revealQuestion);
revealQuestion();
