const Tasks = (() => {
  let groupsEl, addToggleBtn, formEl, textEl, categoryEl, datetimeEl, cancelBtn;
  let completedOpen = false;

  function formatAbsolute(due) {
    return due.toLocaleString('es-CL', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function formatRelativeDue(iso) {
    if (!iso) return '';
    const due = new Date(iso);
    const now = new Date();
    const diffMs = due - now;
    const diffDays = Math.abs(diffMs) / 86_400_000;
    if (diffDays > 7) return formatAbsolute(due);

    const timeStr = due.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
    const sameDay = due.toDateString() === now.toDateString();
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow = due.toDateString() === tomorrow.toDateString();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = due.toDateString() === yesterday.toDateString();

    if (diffMs < 0) {
      if (isYesterday) return `Ayer ${timeStr}`;
      if (sameDay) return `Hoy ${timeStr}`;
      return `Hace ${Math.floor(Math.abs(diffMs) / 86_400_000)} d`;
    }

    if (sameDay) {
      const diffMin = Math.round(diffMs / 60_000);
      if (diffMin < 60) return `En ${diffMin} min`;
      return `Hoy ${timeStr}`;
    }

    if (isTomorrow) return `Mañana ${timeStr}`;
    return `En ${Math.ceil(diffMs / 86_400_000)} d`;
  }

  function urgencyClass(task) {
    if (task.done || !task.dueAt) return '';
    const diff = new Date(task.dueAt).getTime() - Date.now();
    if (diff < 0) return 'task-overdue';
    if (diff < 2 * 60 * 60 * 1000) return 'task-soon';
    return '';
  }

  function categoryColor(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue}, 65%, 62%)`;
  }

  function groupTasks(tasks) {
    const pending = tasks.filter((t) => !t.done);
    const done = tasks.filter((t) => t.done);
    const todayStr = new Date().toDateString();
    const now = new Date();

    const overdue = [];
    const today = [];
    const upcoming = [];

    pending.forEach((t) => {
      if (!t.dueAt) {
        upcoming.push(t);
        return;
      }
      const due = new Date(t.dueAt);
      if (due < now) overdue.push(t);
      else if (due.toDateString() === todayStr) today.push(t);
      else upcoming.push(t);
    });

    return { overdue, today, upcoming, done };
  }

  function createTaskRow(task) {
    const li = document.createElement('li');
    const classes = ['task-row', urgencyClass(task)];
    if (task.done) classes.push('done');
    li.className = classes.filter(Boolean).join(' ');

    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'task-check';
    checkBtn.setAttribute('role', 'checkbox');
    checkBtn.setAttribute('aria-checked', String(task.done));
    checkBtn.setAttribute('aria-label', task.done ? 'Marcar como pendiente' : 'Marcar como completada');
    checkBtn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>';
    checkBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const updated = await window.api.tasksToggle(task.id);
      render(updated);
    });

    const main = document.createElement('div');
    main.className = 'task-main';

    const textDiv = document.createElement('div');
    textDiv.className = 'task-text';
    textDiv.textContent = task.text;

    const dueDiv = document.createElement('div');
    dueDiv.className = 'task-due';
    if (task.category) {
      const dot = document.createElement('span');
      dot.className = 'task-cat-dot';
      dot.style.setProperty('--cat-color', categoryColor(task.category));
      dueDiv.appendChild(dot);
      dueDiv.appendChild(document.createTextNode(task.category));
      if (task.dueAt) dueDiv.appendChild(document.createTextNode(` · ${formatRelativeDue(task.dueAt)}`));
    } else {
      dueDiv.textContent = formatRelativeDue(task.dueAt);
    }

    main.appendChild(textDiv);
    main.appendChild(dueDiv);

    const delBtn = document.createElement('button');
    delBtn.className = 'task-delete';
    delBtn.setAttribute('aria-label', 'Eliminar tarea');
    delBtn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>';
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const updated = await window.api.tasksDelete(task.id);
      render(updated);
    });

    li.appendChild(checkBtn);
    li.appendChild(main);
    li.appendChild(delBtn);

    li.addEventListener('click', async (e) => {
      if (e.target.closest('.task-check') || e.target.closest('.task-delete')) return;
      const updated = await window.api.tasksToggle(task.id);
      render(updated);
    });

    return li;
  }

  function createGroup(label, tasks) {
    const wrap = document.createElement('div');
    wrap.className = 'task-group';

    const title = document.createElement('div');
    title.className = 'task-group-title';
    title.textContent = label;

    const ul = document.createElement('ul');
    tasks.forEach((task) => ul.appendChild(createTaskRow(task)));

    wrap.appendChild(title);
    wrap.appendChild(ul);
    return wrap;
  }

  function render(tasks) {
    groupsEl.innerHTML = '';
    const { overdue, today, upcoming, done } = groupTasks(tasks);

    if (!overdue.length && !today.length && !upcoming.length) {
      const empty = document.createElement('div');
      empty.id = 'task-empty';
      empty.textContent = 'Sin tareas pendientes.';
      groupsEl.appendChild(empty);
    } else {
      if (overdue.length) groupsEl.appendChild(createGroup('Vencidas', overdue));
      if (today.length) groupsEl.appendChild(createGroup('Hoy', today));
      if (upcoming.length) groupsEl.appendChild(createGroup('Próximas', upcoming));
    }

    if (done.length) {
      const details = document.createElement('details');
      details.id = 'task-completed-details';
      details.open = completedOpen;
      details.addEventListener('toggle', () => {
        completedOpen = details.open;
      });

      const summary = document.createElement('summary');
      summary.textContent = `Completadas (${done.length})`;

      const ul = document.createElement('ul');
      ul.id = 'task-completed-list';
      done.forEach((task) => ul.appendChild(createTaskRow(task)));

      details.appendChild(summary);
      details.appendChild(ul);
      groupsEl.appendChild(details);
    }
  }

  function showForm() {
    addToggleBtn.classList.add('hidden');
    formEl.classList.remove('hidden');
    textEl.focus();
  }

  function hideForm() {
    formEl.reset();
    formEl.classList.add('hidden');
    addToggleBtn.classList.remove('hidden');
  }

  async function start() {
    groupsEl = document.getElementById('task-groups');
    addToggleBtn = document.getElementById('task-add-toggle');
    formEl = document.getElementById('task-form');
    textEl = document.getElementById('task-text');
    categoryEl = document.getElementById('task-category');
    datetimeEl = document.getElementById('task-datetime');
    cancelBtn = document.getElementById('task-cancel');

    addToggleBtn.addEventListener('click', showForm);
    cancelBtn.addEventListener('click', hideForm);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !formEl.classList.contains('hidden')) hideForm();
    });

    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = textEl.value.trim();
      const category = categoryEl.value.trim();
      const dueAt = datetimeEl.value ? new Date(datetimeEl.value).toISOString() : null;
      if (!text) return;
      const updated = await window.api.tasksAdd({ text, dueAt, category: category || null });
      render(updated);
      hideForm();
    });

    const tasks = await window.api.tasksGet();
    render(tasks);

    setInterval(async () => {
      render(await window.api.tasksGet());
    }, 60_000);
  }

  return { start };
})();
