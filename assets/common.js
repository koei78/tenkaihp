// Simple CSV loader that works on both hosted and local environments.
// On file://, browsers block path-based fetch, so pickCsvFile() should be used.
const optionalPageVisibility = {
  cases: false,
  members: true,
};

window.CSVLoader = (() => {
  const parseCSV = (text, delimiter = ',') => {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      const next = text[i + 1];

      if (ch === '"') {
        if (inQuotes && next === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (!inQuotes && ch === delimiter) {
        row.push(field);
        field = '';
      } else if (!inQuotes && (ch === '\n' || ch === '\r')) {
        if (ch === '\r' && next === '\n') i += 1;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter(r => !(r.length === 1 && r[0] === ''));
  };

  const toObjects = (rows) => {
    if (!rows.length) return [];
    const headers = rows[0].map(h => h.trim());
    return rows.slice(1).map((r) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h || `col_${idx + 1}`] = r[idx] ?? '';
      });
      return obj;
    });
  };

  const pickCsvFile = () => new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.style.display = 'none';
    document.body.appendChild(input);

    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      document.body.removeChild(input);
      if (!file) {
        reject(new Error('CSVファイルが選択されませんでした。'));
        return;
      }
      resolve(file);
    }, { once: true });

    input.click();
  });

  const loadCSV = async (source, options = {}) => {
    const delimiter = options.delimiter || ',';
    const asObjects = options.asObjects !== false;
    let text = '';

    if (source instanceof File) {
      text = await source.text();
    } else if (typeof source === 'string') {
      const looksLikeCsvText = source.includes('\n') && source.includes(delimiter);
      if (looksLikeCsvText) {
        text = source;
      } else if (window.location.protocol === 'file:') {
        throw new Error(
          'file://環境ではパス指定のCSV読み込みはブラウザ制限で不可です。CSVLoader.pickCsvFile()で選択するか、ローカルサーバーで開いてください。'
        );
      } else {
        const res = await fetch(source, { cache: 'no-store' });
        if (!res.ok) throw new Error(`CSV取得に失敗しました: ${res.status}`);
        text = await res.text();
      }
    } else {
      throw new Error('CSVソースは File または文字列パスで指定してください。');
    }

    const rows = parseCSV(text, delimiter);
    return asObjects ? toObjects(rows) : rows;
  };

  return {
    parseCSV,
    loadCSV,
    pickCsvFile,
  };
})();

// Reveal on scroll
document.addEventListener('DOMContentLoaded', () => {
  const animatedHero = document.querySelector('[data-hero-animated]');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const supportsFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (animatedHero && !prefersReducedMotion && supportsFinePointer) {
    let frameId = 0;
    let nextX = 0;
    let nextY = 0;

    const commitHeroShift = () => {
      animatedHero.style.setProperty('--hero-shift-x', `${nextX}px`);
      animatedHero.style.setProperty('--hero-shift-y', `${nextY}px`);
      frameId = 0;
    };

    const updateHeroShift = (clientX, clientY) => {
      const rect = animatedHero.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width - 0.5) * 2;
      const py = ((clientY - rect.top) / rect.height - 0.5) * 2;
      nextX = Math.max(-18, Math.min(18, px * 18));
      nextY = Math.max(-14, Math.min(14, py * 14));

      if (!frameId) {
        frameId = window.requestAnimationFrame(commitHeroShift);
      }
    };

    animatedHero.addEventListener('pointermove', (event) => {
      updateHeroShift(event.clientX, event.clientY);
    });

    animatedHero.addEventListener('pointerleave', () => {
      nextX = 0;
      nextY = 0;
      if (!frameId) {
        frameId = window.requestAnimationFrame(commitHeroShift);
      }
    });
  }

  // Keep hero visual above text on mobile while preserving desktop order.
  const heroShell = document.querySelector('.hero-shell');
  const heroCopy = heroShell ? heroShell.querySelector('.hero-copy') : null;
  const heroVisual = heroShell ? heroShell.querySelector('.hero-visual') : null;

  if (heroShell && heroCopy && heroVisual) {
    const heroMq = window.matchMedia('(max-width: 960px)');

    const syncHeroOrder = () => {
      if (heroMq.matches) {
        if (heroShell.firstElementChild !== heroVisual) {
          heroShell.insertBefore(heroVisual, heroCopy);
        }
      } else if (heroShell.firstElementChild !== heroCopy) {
        heroShell.insertBefore(heroCopy, heroVisual);
      }
    };

    syncHeroOrder();
    if (typeof heroMq.addEventListener === 'function') {
      heroMq.addEventListener('change', syncHeroOrder);
    } else if (typeof heroMq.addListener === 'function') {
      heroMq.addListener(syncHeroOrder);
    }
  }

  const routeVisibility = [
    { key: 'cases', href: 'cases.html' },
    { key: 'members', href: 'members.html' },
  ];

  routeVisibility.forEach(({ key, href }) => {
    if (optionalPageVisibility[key]) return;

    document.querySelectorAll(`a[href="${href}"]`).forEach((link) => {
      const listItem = link.closest('li');
      (listItem || link).remove();
    });

    document.querySelectorAll(`[data-optional-section="${key}"]`).forEach((section) => {
      section.remove();
    });
  });

  // Build a mobile drawer menu from the existing desktop nav.
  document.querySelectorAll('.site-header .inner').forEach((inner) => {
    const desktopNav = inner.querySelector('.nav');
    if (!desktopNav || inner.querySelector('.mobile-nav-toggle')) return;

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'mobile-nav-toggle';
    toggle.setAttribute('aria-label', 'メニューを開く');
    toggle.innerHTML = '<span></span><span></span><span></span>';
    inner.appendChild(toggle);

    const backdrop = document.createElement('div');
    backdrop.className = 'mobile-nav-backdrop';

    const panel = document.createElement('aside');
    panel.className = 'mobile-nav-panel';
    panel.setAttribute('aria-hidden', 'true');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'close-btn';
    closeBtn.setAttribute('aria-label', 'メニューを閉じる');
    closeBtn.textContent = '×';
    panel.appendChild(closeBtn);

    const mobileNav = desktopNav.cloneNode(true);
    mobileNav.classList.remove('nav');
    mobileNav.classList.add('mobile-nav-list');
    panel.appendChild(mobileNav);

    document.body.appendChild(backdrop);
    document.body.appendChild(panel);

    const closeMenu = () => {
      document.body.classList.remove('mobile-nav-open');
      panel.setAttribute('aria-hidden', 'true');
    };
    const openMenu = () => {
      document.body.classList.add('mobile-nav-open');
      panel.setAttribute('aria-hidden', 'false');
    };

    toggle.addEventListener('click', openMenu);
    closeBtn.addEventListener('click', closeMenu);
    backdrop.addEventListener('click', closeMenu);
    panel.addEventListener('click', (event) => {
      const target = event.target;
      if (target instanceof HTMLAnchorElement) closeMenu();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu();
    });
  });

  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach(el => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('is-visible');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  els.forEach(el => io.observe(el));
});
