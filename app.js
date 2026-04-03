const STORAGE_KEY = 'tv-tracker-data';

let state = {
  year: new Date().getFullYear(),
  filter: 'all',
  shows: {},  // keyed by year
};

// --- Persistence ---
function load() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) state = { ...state, ...JSON.parse(saved) };
  } catch (_) {}
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// --- Data helpers ---
function getShows(year = state.year) {
  return state.shows[year] || [];
}

function setShows(shows, year = state.year) {
  state.shows[year] = shows;
}

function addShow(show) {
  const shows = getShows();
  shows.unshift({ id: Date.now(), ...show });
  setShows(shows);
  save();
}

function updateShow(id, updates) {
  const shows = getShows().map(s => s.id === id ? { ...s, ...updates } : s);
  setShows(shows);
  save();
}

function deleteShow(id) {
  setShows(getShows().filter(s => s.id !== id));
  save();
}

// --- Stats ---
function updateStats() {
  const shows = getShows();
  const visible = shows; // stats always for full year

  document.getElementById('total-shows').textContent = visible.length;
  document.getElementById('total-episodes').textContent =
    visible.reduce((sum, s) => sum + (Number(s.episodes) || 0), 0);
  document.getElementById('completed-shows').textContent =
    visible.filter(s => s.status === 'completed').length;
  document.getElementById('watching-shows').textContent =
    visible.filter(s => s.status === 'watching').length;
}

// --- Render ---
function renderStars(rating) {
  if (!rating) return '';
  const r = Number(rating);
  return '★'.repeat(r) + '☆'.repeat(5 - r);
}

function createShowCard(show) {
  const card = document.createElement('div');
  card.className = 'show-card';
  card.dataset.id = show.id;

  const statusLabel = show.status.replace(/-/g, ' ');
  const episodes = show.episodes ? `${show.episodes} ep` : '';
  const metaParts = [episodes, show.rating ? renderStars(show.rating) : ''].filter(Boolean);

  card.innerHTML = `
    <div class="status-dot ${show.status}"></div>
    <div class="show-info">
      <div class="show-title">${escapeHtml(show.title)}</div>
      <div class="show-meta">
        <span class="badge ${show.status}">${statusLabel}</span>
        ${metaParts.length ? ' &middot; ' + metaParts.join(' &middot; ') : ''}
      </div>
    </div>
    <div class="show-actions">
      <button class="btn-edit" data-id="${show.id}">Edit</button>
      <button class="btn-delete" data-id="${show.id}">Delete</button>
    </div>
  `;

  card.querySelector('.btn-edit').addEventListener('click', () => startEdit(show, card));
  card.querySelector('.btn-delete').addEventListener('click', () => {
    deleteShow(show.id);
    render();
  });

  return card;
}

function startEdit(show, card) {
  card.classList.add('editing');
  card.querySelector('.show-actions').style.display = 'none';

  const editRow = document.createElement('div');
  editRow.className = 'edit-row';
  editRow.innerHTML = `
    <input type="text" class="edit-title" value="${escapeHtml(show.title)}" placeholder="Title" />
    <select class="edit-status">
      <option value="watching" ${show.status==='watching'?'selected':''}>Watching</option>
      <option value="completed" ${show.status==='completed'?'selected':''}>Completed</option>
      <option value="dropped" ${show.status==='dropped'?'selected':''}>Dropped</option>
      <option value="plan-to-watch" ${show.status==='plan-to-watch'?'selected':''}>Plan to Watch</option>
    </select>
    <input type="number" class="edit-episodes" value="${show.episodes || ''}" placeholder="Episodes" min="0" />
    <select class="edit-rating">
      <option value="">Rating</option>
      <option value="5" ${show.rating==='5'?'selected':''}>★★★★★</option>
      <option value="4" ${show.rating==='4'?'selected':''}>★★★★☆</option>
      <option value="3" ${show.rating==='3'?'selected':''}>★★★☆☆</option>
      <option value="2" ${show.rating==='2'?'selected':''}>★★☆☆☆</option>
      <option value="1" ${show.rating==='1'?'selected':''}>★☆☆☆☆</option>
    </select>
    <button class="btn-save">Save</button>
    <button class="btn-cancel-edit">Cancel</button>
  `;

  card.appendChild(editRow);

  editRow.querySelector('.btn-save').addEventListener('click', () => {
    const title = editRow.querySelector('.edit-title').value.trim();
    if (!title) return;
    updateShow(show.id, {
      title,
      status: editRow.querySelector('.edit-status').value,
      episodes: editRow.querySelector('.edit-episodes').value,
      rating: editRow.querySelector('.edit-rating').value,
    });
    render();
  });

  editRow.querySelector('.btn-cancel-edit').addEventListener('click', () => render());
  editRow.querySelector('.edit-title').focus();
}

function render() {
  document.getElementById('current-year').textContent = state.year;

  const shows = getShows();
  const filtered = state.filter === 'all'
    ? shows
    : shows.filter(s => s.status === state.filter);

  updateStats();

  const list = document.getElementById('shows-list');
  list.innerHTML = '';

  if (filtered.length === 0) {
    const msg = document.createElement('p');
    msg.className = 'empty-state';
    msg.textContent = shows.length === 0
      ? 'No shows added yet. Start tracking your watchlist!'
      : 'No shows match this filter.';
    list.appendChild(msg);
    return;
  }

  filtered.forEach(show => list.appendChild(createShowCard(show)));
}

// --- Escape HTML ---
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// --- Event Listeners ---
document.getElementById('prev-year').addEventListener('click', () => {
  state.year--;
  render();
});

document.getElementById('next-year').addEventListener('click', () => {
  state.year++;
  render();
});

document.getElementById('add-show-btn').addEventListener('click', () => {
  const title = document.getElementById('show-title').value.trim();
  if (!title) {
    document.getElementById('show-title').focus();
    return;
  }
  addShow({
    title,
    status: document.getElementById('show-status').value,
    episodes: document.getElementById('show-episodes').value,
    rating: document.getElementById('show-rating').value,
  });
  document.getElementById('show-title').value = '';
  document.getElementById('show-status').value = 'watching';
  document.getElementById('show-episodes').value = '';
  document.getElementById('show-rating').value = '';
  render();
});

document.getElementById('show-title').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('add-show-btn').click();
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.filter = btn.dataset.filter;
    render();
  });
});

// --- Init ---
load();
render();
