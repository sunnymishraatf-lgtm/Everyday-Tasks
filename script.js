(() => {
  'use strict';

  // --- Common Elements & Variables ---
  const navToggle = document.getElementById('nav-toggle');
  const siteNav = document.getElementById('site-nav');
  const STORAGE_KEY = 'everyday-task.tasks.v1';
  let tasks = loadTasks();

  // Render hooks — assigned by whichever page-specific block below actually
  // runs on this page. Declaring them here (instead of as `function` inside
  // an `if` block) keeps them reachable from addTask/toggleTask/deleteTask,
  // which live outside those blocks. Without this, the list never
  // re-rendered after adding/checking/deleting a task until a manual refresh.
  let renderAddTaskPage = null;
  let renderDashboardPage = null;

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      // Backfill createdAt for any tasks saved before this field existed,
      // otherwise date grouping breaks on "Invalid Date".
      parsed.forEach((t) => {
        if (!t.createdAt) t.createdAt = new Date().toISOString();
      });
      return parsed;
    } catch (err) {
      console.warn('Failed to load tasks from storage:', err);
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (err) {
      console.warn('Failed to save tasks to storage:', err);
    }
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function findIndexById(id) {
    return tasks.findIndex((task) => task.id === id);
  }

  // Get local date string (YYYY-MM-DD) from a date string or Date object
  function getLocalDateKey(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function addTask(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    tasks.push({
      id: generateId(),
      text: trimmed,
      completed: false,
      createdAt: new Date().toISOString(),
    });
    saveTasks();
    if (renderAddTaskPage) renderAddTaskPage();
    if (renderDashboardPage) renderDashboardPage();
  }

  function toggleTask(id) {
    const index = findIndexById(id);
    if (index === -1) return;
    tasks[index].completed = !tasks[index].completed;
    saveTasks();
    if (renderAddTaskPage) renderAddTaskPage();
    if (renderDashboardPage) renderDashboardPage();
  }

  function deleteTask(id) {
    tasks = tasks.filter((task) => task.id !== id);
    saveTasks();
    if (renderAddTaskPage) renderAddTaskPage();
    if (renderDashboardPage) renderDashboardPage();
  }

  // --- Nav Menu (defensive: only attach if elements exist) ---
  if (navToggle && siteNav) {
    const openMenu = () => {
      navToggle.setAttribute('aria-expanded', 'true');
      siteNav.hidden = false;
    };

    const closeMenu = () => {
      navToggle.setAttribute('aria-expanded', 'false');
      siteNav.hidden = true;
    };

    const toggleMenu = () => {
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      if (isOpen) closeMenu();
      else openMenu();
    };

    navToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu();
    });

    document.addEventListener('click', (e) => {
      if (!siteNav.contains(e.target) && !navToggle.contains(e.target)) {
        closeMenu();
      }
    });

    siteNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });
  }

  // --- Page-specific Logic ---

  // Logic for index.html (Add Task page)
  if (document.getElementById('todo-form')) {
    const form = document.getElementById('todo-form');
    const input = document.getElementById('todo-input');
    const list = document.getElementById('todo-list');
    const emptyState = document.getElementById('empty-state');
    const footer = document.getElementById('todo-footer');
    const countEl = document.getElementById('todo-count');
    const progressEl = document.getElementById('todo-progress');

    function getTodaysTasks() {
      const todayKey = getLocalDateKey(new Date());
      return tasks.filter((task) => getLocalDateKey(task.createdAt) === todayKey);
    }

    function updateFooter() {
      const todaysTasks = getTodaysTasks();
      const total = todaysTasks.length;
      const completedCount = todaysTasks.filter((t) => t.completed).length;
      const remainingCount = total - completedCount;
      footer.hidden = total === 0;
      countEl.textContent = `${remainingCount} ${remainingCount === 1 ? 'item' : 'items'} left`;
      progressEl.textContent = `${completedCount} of ${total} done`;
    }

    function createTaskElement(task) {
      const li = document.createElement('li');
      li.className = 'todo-item' + (task.completed ? ' completed' : '');
      li.dataset.id = task.id;

      const mainContent = document.createElement('div');
      mainContent.className = 'todo-item-main';

      const label = document.createElement('label');
      label.className = 'todo-checkbox-label';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'todo-checkbox';
      checkbox.checked = task.completed;
      checkbox.setAttribute('aria-label', `Mark "${task.text}" as ${task.completed ? 'active' : 'completed'}`);

      const customSpan = document.createElement('span');
      customSpan.className = 'todo-checkbox-custom';
      label.append(checkbox, customSpan);

      const textEl = document.createElement('p');
      textEl.className = 'todo-text';
      textEl.textContent = task.text;

      const actionsWrapper = document.createElement('div');
      actionsWrapper.className = 'todo-item-actions';

      const detailsBtn = document.createElement('button');
      detailsBtn.type = 'button';
      detailsBtn.className = 'btn btn-ghost btn-details';
      detailsBtn.textContent = 'Details';
      detailsBtn.setAttribute('aria-label', `Show details for "${task.text}"`);

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger btn-delete';
      deleteBtn.setAttribute('aria-label', `Delete "${task.text}"`);
      deleteBtn.textContent = '✕';

      actionsWrapper.append(detailsBtn, deleteBtn);
      mainContent.append(label, textEl, actionsWrapper);

      const detailsContent = document.createElement('div');
      detailsContent.className = 'todo-item-details';
      const createdDate = new Date(task.createdAt);
      detailsContent.textContent = `Created: ${createdDate.toLocaleString()}`;
      detailsContent.hidden = true;

      checkbox.addEventListener('change', () => toggleTask(task.id));
      deleteBtn.addEventListener('click', () => deleteTask(task.id));
      detailsBtn.addEventListener('click', () => {
        detailsContent.hidden = !detailsContent.hidden;
      });

      li.append(mainContent, detailsContent);
      return li;
    }

    renderAddTaskPage = function () {
      const todaysTasks = getTodaysTasks();
      list.innerHTML = '';

      if (todaysTasks.length === 0) {
        list.hidden = true;
        emptyState.hidden = false;
        footer.hidden = true;
        return;
      }

      list.hidden = false;
      emptyState.hidden = true;
      footer.hidden = false;

      for (const task of todaysTasks) {
        list.appendChild(createTaskElement(task));
      }
      updateFooter();
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      addTask(input.value);
      input.value = '';
      input.focus();
    });

    renderAddTaskPage();
  }

  // Logic for dashboard.html
  if (document.getElementById('dashboard-page')) {
    const container = document.getElementById('todo-list-container');
    const emptyState = document.getElementById('empty-state');
    const datePicker = document.getElementById('date-picker');
    const clearFilterBtn = document.getElementById('clear-filter-btn');

    function groupTasksByDate(tasksToGroup) {
      return tasksToGroup.reduce((acc, task) => {
        const date = getLocalDateKey(task.createdAt);
        if (!acc[date]) {
          acc[date] = [];
        }
        acc[date].push(task);
        return acc;
      }, {});
    }

    function createDashboardTaskElement(task) {
      const li = document.createElement('li');
      li.className = 'todo-item' + (task.completed ? ' completed' : '');
      li.dataset.id = task.id;

      const mainContent = document.createElement('div');
      mainContent.className = 'todo-item-main';

      const label = document.createElement('label');
      label.className = 'todo-checkbox-label';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'todo-checkbox';
      checkbox.checked = task.completed;
      checkbox.setAttribute('aria-label', `Mark "${task.text}" as ${task.completed ? 'active' : 'completed'}`);

      const customSpan = document.createElement('span');
      customSpan.className = 'todo-checkbox-custom';
      label.append(checkbox, customSpan);

      const textEl = document.createElement('p');
      textEl.className = 'todo-text';
      textEl.textContent = task.text;

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger btn-delete';
      deleteBtn.setAttribute('aria-label', `Delete "${task.text}"`);
      deleteBtn.textContent = '✕';

      mainContent.append(label, textEl, deleteBtn);

      checkbox.addEventListener('change', () => toggleTask(task.id));
      deleteBtn.addEventListener('click', () => deleteTask(task.id));

      li.append(mainContent);
      return li;
    }

    renderDashboardPage = function () {
      const filterDate = datePicker.value || null;
      container.innerHTML = '';
      let tasksToRender = tasks;

      if (filterDate) {
        tasksToRender = tasks.filter((t) => getLocalDateKey(t.createdAt) === filterDate);
      }

      if (tasksToRender.length === 0) {
        emptyState.hidden = false;
        const titleEl = emptyState.querySelector('.empty-title');
        const subEl = emptyState.querySelector('.empty-sub');
        if (filterDate) {
          titleEl.textContent = 'No tasks for this date';
          subEl.textContent = 'Try selecting another date or showing all tasks.';
        } else {
          titleEl.textContent = 'Your list is empty';
          subEl.textContent = 'Go to the "Add New Task" page to get started.';
        }
        return;
      }

      emptyState.hidden = true;
      const groupedTasks = groupTasksByDate(tasksToRender);
      const sortedDates = Object.keys(groupedTasks).sort(
        (a, b) => new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')
      );

      for (const date of sortedDates) {
        const dateHeader = document.createElement('h3');
        dateHeader.className = 'dashboard-date-header';
        dateHeader.textContent = new Date(date + 'T00:00:00').toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
        container.appendChild(dateHeader);

        const list = document.createElement('ul');
        list.className = 'todo-list';
        groupedTasks[date].forEach((task) => list.appendChild(createDashboardTaskElement(task)));
        container.appendChild(list);
      }
    };

    datePicker.addEventListener('change', () => {
      clearFilterBtn.hidden = !datePicker.value;
      renderDashboardPage();
    });

    clearFilterBtn.addEventListener('click', () => {
      datePicker.value = '';
      clearFilterBtn.hidden = true;
      renderDashboardPage();
    });

    renderDashboardPage();
  }
})();