const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const CAR_QUERIES = [
  'tuned car night',
  'jdm car meet',
  'modified car garage',
  'custom car neon',
  'street racing car',
  'stance car show',
  'drift car',
];

const ANIME_QUERIES = [
  'anime aesthetic',
  'anime style illustration',
  'japanese pop culture art',
  'manga art',
  'cosplay anime',
];

function defaultSettings() {
  return {
    colorPreset: 'blue',
    customAccent: '#0A84FF',
    clockFormat: '24h',
    carouselIntervalSec: 20,
    idleTimeoutSec: 4,
    spotify: { showVolume: true, pollIntervalSec: 5 },
    activePackId: 'autos',
    backgroundPacks: [
      { id: 'autos', name: 'Autos', queries: CAR_QUERIES },
      { id: 'anime', name: 'Anime', queries: ANIME_QUERIES },
    ],
  };
}

function storePath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function readAll() {
  try {
    const stored = JSON.parse(fs.readFileSync(storePath(), 'utf8'));
    return { ...defaultSettings(), ...stored, spotify: { ...defaultSettings().spotify, ...stored.spotify } };
  } catch {
    return defaultSettings();
  }
}

function writeAll(settings) {
  fs.writeFileSync(storePath(), JSON.stringify(settings, null, 2), 'utf8');
}

function getAll() {
  const settings = readAll();
  if (!fs.existsSync(storePath())) {
    writeAll(settings);
  }
  return settings;
}

function update(partial) {
  const current = readAll();
  const merged = { ...current, ...partial };
  writeAll(merged);
  return merged;
}

module.exports = { getAll, update, defaultSettings };
