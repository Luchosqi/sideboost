const Settings = (() => {
  const PRESETS = {
    blue: { name: 'Azul', color: '#0A84FF' },
    purple: { name: 'Morado', color: '#BF5AF2' },
    teal: { name: 'Verde azulado', color: '#64D2FF' },
    green: { name: 'Verde', color: '#30D158' },
    graphite: { name: 'Grafito', color: '#8E8E93' },
  };

  const SECTION_TITLES = {
    general: 'General',
    appearance: 'Apariencia',
    backgrounds: 'Fondos',
    spotify: 'Spotify',
  };

  let settings = null;
  let scrimEl, dialogEl, btnEl, closeEl, sectionTitleEl;
  let swatchesEl, accentInput;
  let packListEl, packAddToggle, packForm, packNameInput, packQueriesInput, packCancelBtn, packSubmitBtn;
  let editingPackId = null;

  function getPath(obj, path) {
    return path.split('.').reduce((o, k) => (o ? o[k] : undefined), obj);
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const value = parseInt(clean, 16);
    return `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
  }

  function resolveAccent() {
    if (settings.colorPreset === 'custom') return settings.customAccent;
    return (PRESETS[settings.colorPreset] || PRESETS.blue).color;
  }

  function applyTheme() {
    const accent = resolveAccent();
    const root = document.documentElement.style;
    root.setProperty('--accent', accent);
    root.setProperty('--accent-rgb', hexToRgb(accent));
  }

  async function persistSetting(path, value) {
    const keys = path.split('.');
    let cur = settings;
    for (let i = 0; i < keys.length - 1; i++) cur = cur[keys[i]];
    cur[keys[keys.length - 1]] = value;

    const topKey = keys[0];
    settings = await window.api.settingsUpdate({ [topKey]: settings[topKey] });
  }

  function applySideEffect(path, value) {
    if (path === 'clockFormat' && typeof setClockFormat === 'function') setClockFormat(value);
    if (path === 'idleTimeoutSec' && typeof setIdleTimeoutSeconds === 'function') setIdleTimeoutSeconds(value);
    if (path === 'carouselIntervalSec') Carousel.setIntervalSeconds(value);
    if (path === 'spotify.pollIntervalSec') NowPlaying.setPollIntervalSeconds(value);
    if (path === 'spotify.showVolume') NowPlaying.setShowVolume(value);
  }

  function renderSwatches() {
    swatchesEl.innerHTML = '';
    Object.entries(PRESETS).forEach(([id, preset]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-swatch' + (settings.colorPreset === id ? ' active' : '');
      btn.style.background = preset.color;
      btn.title = preset.name;
      btn.addEventListener('click', async () => {
        settings = await window.api.settingsUpdate({ colorPreset: id });
        applyTheme();
        renderSwatches();
      });
      swatchesEl.appendChild(btn);
    });
    accentInput.value = resolveAccent();
  }

  async function applyCustomAccent() {
    settings = await window.api.settingsUpdate({
      colorPreset: 'custom',
      customAccent: accentInput.value,
    });
    applyTheme();
    renderSwatches();
  }

  function activePack() {
    return settings.backgroundPacks.find((p) => p.id === settings.activePackId) || settings.backgroundPacks[0];
  }

  async function persistPacks() {
    settings = await window.api.settingsUpdate({
      backgroundPacks: settings.backgroundPacks,
      activePackId: settings.activePackId,
    });
    renderPacks();
  }

  function renderPacks() {
    packListEl.innerHTML = '';
    settings.backgroundPacks.forEach((pack) => {
      const li = document.createElement('li');
      li.className = pack.id === settings.activePackId ? 'active' : '';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'pack-name';
      nameSpan.textContent = pack.name;
      nameSpan.addEventListener('click', async () => {
        if (settings.activePackId === pack.id) return;
        settings.activePackId = pack.id;
        await persistPacks();
        Carousel.switchPack(activePack());
      });
      li.appendChild(nameSpan);

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'pack-edit';
      editBtn.setAttribute('aria-label', `Editar paquete ${pack.name}`);
      editBtn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showPackForm(pack);
      });
      li.appendChild(editBtn);

      if (settings.backgroundPacks.length > 1) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'pack-delete';
        delBtn.setAttribute('aria-label', `Eliminar paquete ${pack.name}`);
        delBtn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>';
        delBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const wasActive = pack.id === settings.activePackId;
          settings.backgroundPacks = settings.backgroundPacks.filter((p) => p.id !== pack.id);
          if (wasActive) settings.activePackId = settings.backgroundPacks[0]?.id;
          await persistPacks();
          if (wasActive) Carousel.switchPack(activePack());
        });
        li.appendChild(delBtn);
      }

      packListEl.appendChild(li);
    });
  }

  function showPackForm(pack) {
    editingPackId = pack ? pack.id : null;
    packNameInput.value = pack ? pack.name : '';
    packQueriesInput.value = pack ? pack.queries.join('\n') : '';
    packSubmitBtn.textContent = pack ? 'Guardar cambios' : 'Agregar paquete';
    packAddToggle.classList.add('hidden');
    packForm.classList.remove('hidden');
    packNameInput.focus();
  }

  function hidePackForm() {
    editingPackId = null;
    packForm.reset();
    packForm.classList.add('hidden');
    packAddToggle.classList.remove('hidden');
  }

  async function savePack(name, rawQueries) {
    const queries = rawQueries
      .split('\n')
      .map((q) => q.trim())
      .filter(Boolean);
    if (!name || !queries.length) return;

    if (editingPackId) {
      const pack = settings.backgroundPacks.find((p) => p.id === editingPackId);
      if (pack) {
        pack.name = name;
        pack.queries = queries;
      }
      await persistPacks();
      if (editingPackId === settings.activePackId) Carousel.switchPack(activePack());
    } else {
      const id = `custom-${Date.now()}`;
      settings.backgroundPacks.push({ id, name, queries });
      await persistPacks();
    }
  }

  function initStepper(el) {
    const settingPath = el.dataset.setting;
    const min = Number(el.dataset.min);
    const max = Number(el.dataset.max);
    const step = Number(el.dataset.step);
    const unit = el.dataset.unit || '';
    const valueEl = el.querySelector('.stepper-value');

    function render() {
      valueEl.textContent = `${getPath(settings, settingPath)}${unit}`;
    }

    el.querySelectorAll('.stepper-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const dir = Number(btn.dataset.dir);
        const current = getPath(settings, settingPath);
        const next = Math.min(max, Math.max(min, current + dir * step));
        if (next === current) return;
        await persistSetting(settingPath, next);
        render();
        applySideEffect(settingPath, next);
      });
    });

    render();
  }

  function initSegmented(el) {
    const settingPath = el.dataset.setting;

    function render() {
      const current = getPath(settings, settingPath);
      el.querySelectorAll('.segmented-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.value === current);
      });
    }

    el.querySelectorAll('.segmented-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const value = btn.dataset.value;
        await persistSetting(settingPath, value);
        render();
        applySideEffect(settingPath, value);
      });
    });

    render();
  }

  function initToggle(el) {
    const settingPath = el.dataset.setting;

    function render() {
      const current = Boolean(getPath(settings, settingPath));
      el.setAttribute('aria-checked', String(current));
    }

    el.addEventListener('click', async () => {
      const current = Boolean(getPath(settings, settingPath));
      const next = !current;
      await persistSetting(settingPath, next);
      render();
      applySideEffect(settingPath, next);
    });

    render();
  }

  function initSidebar() {
    const navItems = document.querySelectorAll('.settings-nav-item');
    const sections = document.querySelectorAll('.settings-section');

    navItems.forEach((item) => {
      item.addEventListener('click', () => {
        const target = item.dataset.section;
        navItems.forEach((n) => n.setAttribute('aria-selected', String(n === item)));
        sections.forEach((s) => s.classList.toggle('active', s.dataset.section === target));
        sectionTitleEl.textContent = SECTION_TITLES[target] || '';
      });
    });
  }

  function openDialog() {
    scrimEl.classList.remove('hidden');
    dialogEl.classList.remove('hidden');
  }

  function closeDialog() {
    scrimEl.classList.add('hidden');
    dialogEl.classList.add('hidden');
  }

  async function start() {
    scrimEl = document.getElementById('settings-scrim');
    dialogEl = document.getElementById('settings-dialog');
    btnEl = document.getElementById('settings-btn');
    closeEl = document.getElementById('settings-close');
    sectionTitleEl = document.getElementById('settings-section-title');
    swatchesEl = document.getElementById('preset-swatches');
    accentInput = document.getElementById('color-accent');
    packListEl = document.getElementById('pack-list');
    packAddToggle = document.getElementById('pack-add-toggle');
    packForm = document.getElementById('pack-form');
    packNameInput = document.getElementById('pack-name');
    packQueriesInput = document.getElementById('pack-queries');
    packCancelBtn = document.getElementById('pack-cancel');
    packSubmitBtn = document.getElementById('pack-submit');

    settings = await window.api.settingsGet();

    btnEl.addEventListener('click', openDialog);
    closeEl.addEventListener('click', closeDialog);
    scrimEl.addEventListener('click', closeDialog);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !dialogEl.classList.contains('hidden')) closeDialog();
    });

    initSidebar();
    accentInput.addEventListener('input', applyCustomAccent);
    packAddToggle.addEventListener('click', () => showPackForm(null));
    packCancelBtn.addEventListener('click', hidePackForm);
    packForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      await savePack(packNameInput.value.trim(), packQueriesInput.value);
      hidePackForm();
    });

    document.querySelectorAll('.stepper').forEach(initStepper);
    document.querySelectorAll('.segmented').forEach(initSegmented);
    document.querySelectorAll('.toggle-switch').forEach(initToggle);

    applyTheme();
    renderSwatches();
    renderPacks();

    return settings;
  }

  return { start, getActivePack: activePack };
})();
