const Carousel = (() => {
  let photos = [];
  let index = 0;
  let layers = [];
  let activeLayer = 0;
  let timer = null;
  let intervalMs = 20000;

  function preload(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = url;
    });
  }

  async function showNext() {
    if (!photos.length) return;
    const photo = photos[index % photos.length];
    index++;
    await preload(photo.url);

    const current = layers[activeLayer];
    const next = layers[1 - activeLayer];
    next.style.backgroundImage = `url("${photo.url}")`;
    next.classList.add('visible');
    current.classList.remove('visible');
    activeLayer = 1 - activeLayer;
  }

  function restartTimer() {
    if (timer) clearInterval(timer);
    if (!photos.length) return;
    timer = setInterval(showNext, intervalMs);
  }

  async function loadPack(pack) {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    index = 0;
    try {
      photos = await window.api.getPhotos({ packId: pack.id, queries: pack.queries });
    } catch (err) {
      console.error('No se pudieron obtener fotos del fondo', err);
      photos = [];
    }
    if (!photos.length) return;
    await showNext();
    restartTimer();
  }

  async function start(pack, intervalSec) {
    layers = [document.getElementById('layer-a'), document.getElementById('layer-b')];
    if (intervalSec) intervalMs = intervalSec * 1000;
    await loadPack(pack);
  }

  function switchPack(pack) {
    return loadPack(pack);
  }

  function setIntervalSeconds(sec) {
    intervalMs = sec * 1000;
    restartTimer();
  }

  return { start, switchPack, setIntervalSeconds };
})();
