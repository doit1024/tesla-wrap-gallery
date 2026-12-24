import './style.css';
import { startLab } from './lab.js';
import { placementAt } from './liveryProjection.js';
import { LAYOUTS } from './teslaTemplate.js';
import { WRAPS, CATEGORY_LABELS } from './wraps.js';
import { VEHICLES } from './vehicleLoader.js';
import { initTeslaGallery } from './gallery.js';

const canvas = document.querySelector('#gallery');
const loaderEl = document.querySelector('#loader');
const viewToggle = document.querySelector('#view-toggle');
const filterPills = document.querySelector('#filter-pills');
const modelSwitch = document.querySelector('#model-switch');
const swatchEl = document.querySelector('#wrap-swatch');
const nameEl = document.querySelector('#wrap-name');
const badgeEl = document.querySelector('#wrap-badge');
const counterEl = document.querySelector('#wrap-counter');
const descEl = document.querySelector('#wrap-desc');

// Custom Livery Studio DOM refs
const studioDrawer = document.querySelector('#studio-drawer');
const drawerClose = document.querySelector('#drawer-close');
const uploadZone = document.querySelector('#upload-zone');
const fileInput = document.querySelector('#livery-file-input');
const uploadLabel = document.querySelector('#upload-label');
const clearLiveryBtn = document.querySelector('#clear-livery-btn');
const presetGroup = document.querySelector('#livery-presets');
const projGroup = document.querySelector('#livery-proj');
const sideGroup = document.querySelector('#decal-sides');
const layoutSelect = document.querySelector('#template-layout');
const templateNote = document.querySelector('#template-note');
const templateOptions = document.querySelector('#template-options');
const templateLink = document.querySelector('#template-link');
LAYOUTS.forEach((item, i) => layoutSelect.add(new Option(item.label, String(i))));
const repeatCheck = document.querySelector('#livery-repeat');
const finishGroup = document.querySelector('#livery-finish');
const baseColorInput = document.querySelector('#livery-base-color');
const baseSwatches = document.querySelector('#base-swatches');
const placeBtn = document.querySelector('#place-decal');
function setPlacing(active) {
  canvas.dataset.placing = String(active);
  placeBtn.setAttribute('aria-pressed', String(active));
  placeBtn.textContent = active ? '点车门或机盖 · 取消' : '点选位置';
}
placeBtn.addEventListener('click', () => setPlacing(canvas.dataset.placing !== 'true'));
const resetTransformBtn = document.querySelector('#reset-transform-btn');
const quickAngles = document.querySelector('#quick-angles');

const slScale = document.querySelector('#sl-scale');
const slOffsetX = document.querySelector('#sl-offset-x');
const slOffsetY = document.querySelector('#sl-offset-y');
const slRotation = document.querySelector('#sl-rotation');
const slOpacity = document.querySelector('#sl-opacity');
const valScale = document.querySelector('#val-scale');
const valOffsetX = document.querySelector('#val-offset-x');
const valOffsetY = document.querySelector('#val-offset-y');
const valRotation = document.querySelector('#val-rotation');
const valOpacity = document.querySelector('#val-opacity');

const initialLab = !location.hash || location.hash.startsWith('#lab');
let lab;
const CUSTOM_INDEX = WRAPS.findIndex((w) => w.isCustom);
let drawerManuallyClosed = false;

function getInitialId() {
  const fromHash = location.hash.replace(/^#/, '');
  if (fromHash && WRAPS.some((w) => w.id === fromHash)) return fromHash;
  return 'custom-livery';
}

function getInitialVehicle() {
  const param = new URLSearchParams(location.search).get('model');
  return param && VEHICLES[param] ? param : 'model-3';
}

function updateVehicleButtons(vehicleId, loading = false) {
  modelSwitch.querySelectorAll('button[data-vehicle]').forEach((btn) => {
    const isTarget = btn.dataset.vehicle === vehicleId;
    btn.classList.toggle('active', isTarget);
    btn.classList.toggle('loading', loading && isTarget);
    btn.disabled = loading;
  });
}

function setActiveButton(container, attr, value) {
  container.querySelectorAll('button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset[attr] === value);
  });
}

function syncStudioControls(st) {
  setActiveButton(presetGroup, 'preset', st.presetId || '');
  setActiveButton(projGroup, 'proj', st.projection);
  setActiveButton(finishGroup, 'finish', st.finish);
  sideGroup.hidden = !st.customFileName || st.projection !== 'side';
  setActiveButton(sideGroup, 'side', String(st.side));
  setPlacing(false);
  placeBtn.hidden = !st.customFileName || st.repeat || !['side', 'top'].includes(st.projection);
  const template = st.projection === 'template';
  templateOptions.hidden = !template;
  layoutSelect.value = String(st.layout);
  const layout = LAYOUTS[st.layout];
  templateLink.href = 'https://github.com/teslamotors/custom-wraps/tree/master/' + layout.id;
  templateNote.textContent = layout.vehicle !== st.vehicle
    ? '请切换至 ' + VEHICLES[layout.vehicle].label + ' 或选择与当前车型对应的模板。'
    : '按车身分区近似预览，请上传对应版本的方形 PNG。';
  repeatCheck.closest('label').style.display = template ? 'none' : '';
  for (const slider of [slOffsetX, slOffsetY, slRotation, slScale]) {
    slider.closest('label').style.display = template ? 'none' : '';
  }
  repeatCheck.checked = Boolean(st.repeat);
  baseColorInput.value = st.baseColor;

  slScale.value = String(st.scale);
  slOffsetX.value = String(st.offsetX);
  slOffsetY.value = String(st.offsetY);
  slRotation.value = String(st.rotation);
  slOpacity.value = String(st.opacity);

  valScale.textContent = `${Number(st.scale).toFixed(2)}×`;
  valOffsetX.textContent = `${Math.round(st.offsetX * 100)}%`;
  valOffsetY.textContent = `${Math.round(st.offsetY * 100)}%`;
  valRotation.textContent = `${Math.round(st.rotation)}°`;
  valOpacity.textContent = `${Math.round(st.opacity * 100)}%`;

  if (st.customFileName) {
    uploadLabel.textContent = `已加载：${st.customFileName}（点击更换）`;
  } else {
    uploadLabel.textContent = '点击或拖拽上传贴图（支持透明 PNG）';
  }
}

const hintsEl = document.querySelector('#hints');
const brandEl = document.querySelector('.brand');

let currentWrap = WRAPS[0];
let gridFilterCategory = 'all';
let hashTimer = 0;

function setActiveTab(cat) {
  filterPills.querySelectorAll('.pill').forEach((p) => {
    p.classList.toggle('active', p.dataset.category === cat);
  });
}

function updateHints(isStudio, isGrid) {
  if (isStudio) {
    hintsEl.innerHTML =
      '<span>自由拖拽 360° 俯仰旋转</span><span>滚轮缩放</span><span>双击复位 · Esc 返回展廊</span>';
  } else if (isGrid) {
    hintsEl.innerHTML = '<span>悬停预览车衣</span><span>点击放大聚焦</span><span>Esc 返回</span>';
  } else {
    hintsEl.innerHTML = '<span>滚轮 / ↑↓ 切换</span><span>左右拖拽旋转</span><span>右上角网格总览</span>';
  }
}

function updateWrapHud(wrap, index, total, isGrid = false, isStudio = false) {
  currentWrap = wrap;
  swatchEl.style.background = wrap.swatch;
  nameEl.textContent = wrap.name;
  badgeEl.textContent = CATEGORY_LABELS[wrap.category] || wrap.category;
  counterEl.textContent = (isStudio || wrap.isCustom)
    ? '沉浸工坊'
    : `${String(index + 1).padStart(2, '0')} / ${String(total - 1).padStart(2, '0')}`;
  descEl.textContent = wrap.desc;
  document.title = `${wrap.name} — tesla.gallery`;

  // Keep top category tab synced live with scroll progress in Focus & Studio views
  if (!isGrid) {
    setActiveTab(isStudio ? 'custom' : wrap.category);
  }

  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    const nextHash = `#${wrap.id}`;
    if (location.hash !== nextHash) {
      if (!document.body.classList.contains('lab')) history.replaceState(history.state, '', nextHash);
    }
  }, 120);
}

function updateGridHud(isGrid) {
  viewToggle.setAttribute('aria-pressed', String(isGrid));
  viewToggle.setAttribute('aria-label', isGrid ? '返回聚焦展示视图' : '切换全局网格视图');
  viewToggle.title = isGrid ? '聚焦视图' : '网格视图';
  canvas.dataset.view = isGrid ? 'grid' : 'focus';
  if (isGrid) {
    studioDrawer.hidden = true;
    setActiveTab(gridFilterCategory);
  } else if (currentWrap) {
    setActiveTab(currentWrap.isCustom ? 'custom' : currentWrap.category);
  }
}

async function boot() {
  try {
    let galleryRef = null;

    const handleStudioChange = (isStudio) => {
      setPlacing(false);
      studioDrawer.hidden = !isStudio;
      if (isStudio) {
        drawerManuallyClosed = false;
        setActiveTab('custom');
      } else if (!(galleryRef?.getGrid() ?? false)) {
        setActiveTab(currentWrap?.category || 'oem');
      }
      updateHints(isStudio, galleryRef?.getGrid() ?? false);
    };

    const initialVehicle = getInitialVehicle();
    updateVehicleButtons(initialVehicle, true);

    const handleVehicleChange = (vehicleId, isLoading) => {
      updateVehicleButtons(vehicleId, isLoading);
      lab?.vehicleChanged(vehicleId,isLoading);
      if (isLoading) {
        const info = VEHICLES[vehicleId];
        loaderEl.innerHTML = `<span class="loader-dot"></span><span>正在加载 ${info?.fullName || vehicleId} 3D 模型…</span>`;
        loaderEl.classList.remove('hidden');
      } else {
        loaderEl.classList.add('hidden');
        if (galleryRef) syncStudioControls(galleryRef.customLivery.getState());
        const url = new URL(location.href);
        if (vehicleId === 'model-3') url.searchParams.delete('model');
        else url.searchParams.set('model', vehicleId);
        const nextUrl = `${url.pathname}${url.search}${location.hash}`;
        if (location.protocol !== 'file:' && `${location.pathname}${location.search}${location.hash}` !== nextUrl) {
          history.replaceState(history.state, '', nextUrl);
        }
      }
    };

    const gallery = await initTeslaGallery(canvas, {
      initialId: getInitialId(),
      initialVehicle,
      onActiveChange: (wrap, idx, total) =>
        updateWrapHud(
          wrap,
          idx,
          total,
          galleryRef?.getGrid() ?? false,
          galleryRef?.getStudio() ?? false
        ),
      onGridChange: (isGrid) => {
        if (isGrid) {
          gridFilterCategory = 'all';
          galleryRef?.setCategory('all');
        }
        updateGridHud(isGrid);
        updateHints(galleryRef?.getStudio() ?? false, isGrid);
      },
      onStudioTap: (point, normal) => {
        if (canvas.dataset.placing !== 'true') return;
        const patch = placementAt(customLivery.getState(), point, normal);
        if (!patch) return;
        customLivery.update(patch);
        syncStudioControls(customLivery.getState());
      },
      onStudioChange: handleStudioChange,
      onVehicleChange: handleVehicleChange,
    });
    galleryRef = gallery;

    modelSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-vehicle]');
      if (!btn || btn.disabled) return;
      gallery.setVehicle(btn.dataset.vehicle).catch((err) => {
        console.error('Failed to switch vehicle model:', err);
        loaderEl.classList.add('hidden');
        updateVehicleButtons(gallery.getVehicle(), false);
      });
    });

    // Ensure initial top tab reflects the initial focused wrap or studio mode
    if (gallery.getStudio()) {
      setActiveTab('custom');
    } else if (currentWrap) {
      setActiveTab(currentWrap.category);
    }

    const { customLivery } = gallery;
    syncStudioControls(customLivery.getState());

    canvas.dataset.ready = 'true';
    loaderEl.classList.add('hidden');
    viewToggle.disabled = false;

    const focusCustomAndOpenDrawer = () => {
      drawerManuallyClosed = false;
      if (!gallery.getStudio()) {
        gallery.setStudio(true);
      } else {
        studioDrawer.hidden = false;
        gallery.setStudioDrawerOpen(true);
      }
    };

    brandEl.addEventListener('click', (e) => {
      e.preventDefault();
      if (gallery.getStudio()) gallery.setStudio(false);
      if (gallery.getGrid()) gallery.setGrid(false);
      gallery.goToIndex(0);
    });

    viewToggle.addEventListener('click', () => {
      gallery.setGrid(!gallery.getGrid());
    });

    filterPills.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-category]');
      if (!btn) return;
      const cat = btn.dataset.category;

      if (cat === 'custom') {
        focusCustomAndOpenDrawer();
      } else if (cat === 'all') {
        gridFilterCategory = 'all';
        studioDrawer.hidden = true;
        gallery.setCategory('all');
        if (!gallery.getGrid()) {
          gallery.setGrid(true);
        } else {
          setActiveTab('all');
        }
      } else {
        gridFilterCategory = cat;
        studioDrawer.hidden = true;
        setActiveTab(cat);
        gallery.setCategory(cat);
      }
    });

    drawerClose.addEventListener('click', () => {
      setPlacing(false);
      drawerManuallyClosed = true;
      studioDrawer.hidden = true;
      gallery.setStudioDrawerOpen(false);
    });

    // Click & Drag-and-Drop image upload
    const handleFileUpload = async (file) => {
      if (!file || !file.type.startsWith('image/')) return;
      try {
        uploadLabel.textContent = '正在应用贴图…';
        await customLivery.loadUserFile(file);
        const state = customLivery.getState();
        if (state.projection === 'template') {
          gallery.setViewAngle(0.36, -0.26);
          if (LAYOUTS[state.layout].vehicle !== gallery.getVehicle()) {
            await gallery.setVehicle(LAYOUTS[state.layout].vehicle).catch(() => {
              loaderEl.classList.add('hidden');
              updateVehicleButtons(gallery.getVehicle(), false);
            });
          }
        } else if (state.projection === 'top') gallery.setViewAngle(Math.PI / 2, -0.96);
        else gallery.setViewAngle(state.side > 0 ? Math.PI - 0.12 : 0.12, -0.08);
        syncStudioControls(customLivery.getState());
      } catch (err) {
        uploadLabel.textContent = err.message || '图片加载失败';
      }
    };

    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (file) handleFileUpload(file);
      fileInput.value = '';
    });

    uploadZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadZone.classList.add('dragover');
    });
    uploadZone.addEventListener('dragleave', () => {
      uploadZone.classList.remove('dragover');
    });
    uploadZone.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadZone.classList.remove('dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleFileUpload(file);
    });

    // Built-in presets
    presetGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-preset]');
      if (!btn) return;
      const presetId = btn.dataset.preset;
      customLivery.applyPreset(presetId);
      syncStudioControls(customLivery.getState());
      // Auto-tilt to hood view when selecting Le Mans top stripes so the user immediately sees them!
      if (presetId === 'lemans-stripes') {
        gallery.setViewAngle(Math.PI / 2, -0.96);
      } else if (presetId === 'cyber-stripe') {
        gallery.setViewAngle(0.28, -0.14);
      }
    });

    clearLiveryBtn.addEventListener('click', () => {
      customLivery.clearImage();
      syncStudioControls(customLivery.getState());
    });

    // Projection mode & repeat
    projGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-proj]');
      if (!btn) return;
      const proj = btn.dataset.proj;
      const state = customLivery.getState();
      if (proj === state.projection) return;
      if (proj === 'template' && state.presetId) customLivery.clearImage();
      customLivery.update({
        projection: proj,
        offsetX: 0,
        offsetY: 0,
        repeat: proj === 'triplanar',
      });
      syncStudioControls(customLivery.getState());
      if (proj === 'top') gallery.setViewAngle(Math.PI / 2, -0.96);
      else if (proj === 'side') gallery.setViewAngle(state.side > 0 ? Math.PI - 0.28 : 0.28, -0.14);
    });

    sideGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-side]');
      if (!btn) return;
      const side = Number(btn.dataset.side);
      customLivery.update({ side });
      syncStudioControls(customLivery.getState());
      gallery.setViewAngle(side > 0 ? Math.PI - 0.12 : 0.12, -0.08);
    });

    layoutSelect.addEventListener('change', () => {
      customLivery.update({ layout: Number(layoutSelect.value) });
      syncStudioControls(customLivery.getState());
    });

    repeatCheck.addEventListener('change', () => {
      customLivery.update({ repeat: repeatCheck.checked });
      syncStudioControls(customLivery.getState());
    });

    // Surface finish
    finishGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-finish]');
      if (!btn) return;
      customLivery.update({ finish: btn.dataset.finish });
      syncStudioControls(customLivery.getState());
    });

    // Base color picker & quick swatches
    baseColorInput.addEventListener('input', () => {
      customLivery.update({ baseColor: baseColorInput.value });
    });

    baseSwatches.addEventListener('click', (e) => {
      const dot = e.target.closest('button[data-color]');
      if (!dot) return;
      const col = dot.dataset.color;
      baseColorInput.value = col;
      customLivery.update({ baseColor: col });
    });

    // Sliders
    slScale.addEventListener('input', () => {
      const v = parseFloat(slScale.value);
      valScale.textContent = `${v.toFixed(2)}×`;
      customLivery.update({ scale: v });
    });
    slOffsetX.addEventListener('input', () => {
      const v = parseFloat(slOffsetX.value);
      valOffsetX.textContent = `${Math.round(v * 100)}%`;
      customLivery.update({ offsetX: v });
    });
    slOffsetY.addEventListener('input', () => {
      const v = parseFloat(slOffsetY.value);
      valOffsetY.textContent = `${Math.round(v * 100)}%`;
      customLivery.update({ offsetY: v });
    });
    slRotation.addEventListener('input', () => {
      const v = parseFloat(slRotation.value);
      valRotation.textContent = `${Math.round(v)}°`;
      customLivery.update({ rotation: v });
    });
    slOpacity.addEventListener('input', () => {
      const v = parseFloat(slOpacity.value);
      valOpacity.textContent = `${Math.round(v * 100)}%`;
      customLivery.update({ opacity: v });
    });

    resetTransformBtn.addEventListener('click', () => {
      customLivery.resetTransform();
      syncStudioControls(customLivery.getState());
    });

    // Quick camera inspection angles
    quickAngles.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-angle]');
      if (!btn) return;
      const angle = btn.dataset.angle;
      if (angle === 'side') {
        const state = customLivery.getState();
        const right = state.projection === 'side' && state.side > 0;
        gallery.setViewAngle(right ? Math.PI - 0.28 : 0.28, -0.14);
      } else if (angle === 'hood') gallery.setViewAngle(Math.PI / 2, -0.96);
      else if (angle === 'rear') gallery.setViewAngle(-2.45, -0.22);
    });

    lab = startLab({ gallery, initialLab, openEditor: focusCustomAndOpenDrawer,
      upload: handleFileUpload, current: () => currentWrap });
    window.addEventListener('hashchange', () => {
      const id = location.hash.replace(/^#/, '');
      const idx = WRAPS.findIndex((w) => w.id === id);
      if (idx !== -1) { lab.leave(); gallery.goToIndex(idx); }
    });

    window.addEventListener('pagehide', () => gallery.pause());
    window.addEventListener('pageshow', () => gallery.resume());
  } catch (err) {
    console.error('Failed to initialize Tesla Wrap Gallery:', err);
    loaderEl.innerHTML = '<span>3D 画廊初始化失败，请确认浏览器支持 WebGL 并刷新重试。</span>';
  }
}

boot();
