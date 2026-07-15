const NowPlaying = (() => {
  let elConnected, elNotConnected, elArt, elPlaceholder, elTrack, elArtist, elProgressFill, connectBtn;
  let prevBtn, playPauseBtn, nextBtn, volumeSlider, iconPlay, iconPause;
  let isCurrentlyPlaying = false;
  let volumeDebounce = null;
  let pollTimer = null;
  let pollIntervalMs = 5000;

  function render(state) {
    const hasTrack = Boolean(state && state.track);
    isCurrentlyPlaying = Boolean(state && state.isPlaying);

    elTrack.textContent = hasTrack ? state.track : 'Nada sonando';
    elArtist.textContent = hasTrack ? state.artist : '';

    if (hasTrack && state.albumArt) {
      elArt.src = state.albumArt;
      elArt.classList.remove('hidden');
      elPlaceholder.classList.add('hidden');
    } else {
      elArt.classList.add('hidden');
      elPlaceholder.classList.remove('hidden');
    }

    const pct = hasTrack && state.durationMs ? Math.min(100, (state.progressMs / state.durationMs) * 100) : 0;
    elProgressFill.style.width = `${pct}%`;
    iconPlay.classList.toggle('hidden', isCurrentlyPlaying);
    iconPause.classList.toggle('hidden', !isCurrentlyPlaying);
  }

  async function poll() {
    try {
      const authorized = await window.api.spotifyIsAuthorized();
      if (!authorized) {
        elNotConnected.classList.remove('hidden');
        elConnected.classList.add('hidden');
        return;
      }
      elNotConnected.classList.add('hidden');
      elConnected.classList.remove('hidden');
      const state = await window.api.spotifyGetNowPlaying();
      render(state);
    } catch (err) {
      console.error('Error consultando Spotify', err);
    }
  }

  function restartPoll() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(poll, pollIntervalMs);
  }

  function setPollIntervalSeconds(sec) {
    pollIntervalMs = sec * 1000;
    restartPoll();
  }

  function setShowVolume(show) {
    volumeSlider.classList.toggle('hidden', !show);
  }

  function start(options = {}) {
    elNotConnected = document.getElementById('np-not-connected');
    elConnected = document.getElementById('np-connected');
    elArt = document.getElementById('np-art');
    elPlaceholder = document.getElementById('np-placeholder');
    elTrack = document.getElementById('np-track');
    elArtist = document.getElementById('np-artist');
    elProgressFill = document.getElementById('np-progress-fill');
    connectBtn = document.getElementById('np-connect-btn');
    prevBtn = document.getElementById('np-prev');
    playPauseBtn = document.getElementById('np-play-pause');
    nextBtn = document.getElementById('np-next');
    volumeSlider = document.getElementById('np-volume');
    iconPlay = document.getElementById('icon-play');
    iconPause = document.getElementById('icon-pause');

    if (options.pollIntervalSec) pollIntervalMs = options.pollIntervalSec * 1000;
    if (options.showVolume === false) setShowVolume(false);

    connectBtn.addEventListener('click', async () => {
      connectBtn.disabled = true;
      connectBtn.textContent = 'Autorizando...';
      try {
        await window.api.spotifyAuthorize();
      } catch (err) {
        console.error('Error autorizando Spotify', err);
      } finally {
        connectBtn.disabled = false;
        connectBtn.textContent = 'Conectar Spotify';
      }
      poll();
    });

    prevBtn.addEventListener('click', async () => {
      await window.api.spotifyPrevious();
      poll();
    });

    nextBtn.addEventListener('click', async () => {
      await window.api.spotifyNext();
      poll();
    });

    playPauseBtn.addEventListener('click', async () => {
      if (isCurrentlyPlaying) {
        await window.api.spotifyPause();
      } else {
        await window.api.spotifyPlay();
      }
      poll();
    });

    volumeSlider.addEventListener('input', () => {
      clearTimeout(volumeDebounce);
      volumeDebounce = setTimeout(() => {
        window.api.spotifySetVolume(Number(volumeSlider.value));
      }, 400);
    });

    poll();
    restartPoll();
  }

  return { start, setPollIntervalSeconds, setShowVolume };
})();
