let clockFormat = '24h';
let idleTimeoutMs = 4000;
let idleTimer = null;

function updateClock() {
  const now = new Date();
  document.getElementById('time').textContent = now.toLocaleTimeString('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: clockFormat === '12h',
  });
  document.getElementById('date').textContent = now.toLocaleDateString('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function setClockFormat(format) {
  clockFormat = format === '12h' ? '12h' : '24h';
  updateClock();
}

function resetIdle() {
  document.body.classList.remove('ui-idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add('ui-idle'), idleTimeoutMs);
}

function setIdleTimeoutSeconds(sec) {
  idleTimeoutMs = Math.max(1, sec) * 1000;
  resetIdle();
}

updateClock();
setInterval(updateClock, 30_000);

['mousemove', 'mousedown'].forEach((evt) => window.addEventListener(evt, resetIdle));
resetIdle();

Settings.start().then((settings) => {
  setClockFormat(settings.clockFormat);
  setIdleTimeoutSeconds(settings.idleTimeoutSec);
  Carousel.start(Settings.getActivePack(), settings.carouselIntervalSec);
  NowPlaying.start({
    pollIntervalSec: settings.spotify.pollIntervalSec,
    showVolume: settings.spotify.showVolume,
  });
});

Tasks.start();
