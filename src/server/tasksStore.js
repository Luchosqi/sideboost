const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function storePath() {
  return path.join(app.getPath('userData'), 'tasks.json');
}

function readAll() {
  try {
    return JSON.parse(fs.readFileSync(storePath(), 'utf8'));
  } catch {
    return [];
  }
}

function writeAll(tasks) {
  fs.writeFileSync(storePath(), JSON.stringify(tasks, null, 2), 'utf8');
}

function getAll() {
  return readAll().sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
}

function add({ text, dueAt, category }) {
  const tasks = readAll();
  const task = { id: crypto.randomUUID(), text, dueAt: dueAt || null, category: category || null, done: false };
  tasks.push(task);
  writeAll(tasks);
  return getAll();
}

function toggle(id) {
  const tasks = readAll();
  const task = tasks.find((t) => t.id === id);
  if (task) task.done = !task.done;
  writeAll(tasks);
  return getAll();
}

function remove(id) {
  const tasks = readAll().filter((t) => t.id !== id);
  writeAll(tasks);
  return getAll();
}

module.exports = { getAll, add, toggle, remove };
