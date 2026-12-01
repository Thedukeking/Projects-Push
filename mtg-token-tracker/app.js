// MTG Token Tracker - starter app.js
// Dual view: single swipeable / 6-up grid
// Add tokens via Scryfall type list → image picker
// Persist in localStorage

const STORAGE_KEY = 'mtg-tokens-v1';

let tokens = []; // { id, name, image, count }
let currentView = 'single'; // 'single' | 'grid'
let nextId = 1;

const app = document.getElementById('app');
const modal = document.getElementById('add-modal');
const modalBody = document.getElementById('modal-body');
const toggleBtn = document.getElementById('toggle-view');
const closeModalBtn = document.getElementById('close-modal');

// Load saved
function load() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const data = JSON.parse(saved);
    tokens = data.tokens || [];
    nextId = data.nextId || 1;
    currentView = data.view || 'single';
  }
  // Ensure at least one empty for demo if none
  if (tokens.length === 0) {
    // will show empties
  }
  render();
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ tokens, nextId, view: currentView }));
}

function render() {
  app.innerHTML = '';
  if (currentView === 'single') {
    renderSingle();
  } else {
    renderGrid();
  }
  save();
}

function renderSingle() {
  const container = document.createElement('div');
  container.className = 'single-view';

  const displayTokens = tokens.length ? tokens : [{ id: 'empty', empty: true }];

  displayTokens.forEach(t => {
    const card = document.createElement('div');
    card.className = 'token-card full';
    if (t.empty) {
      card.innerHTML = `<div class="empty-slot" data-action="add">+</div>`;
    } else {
      card.innerHTML = `
        <img src="${t.image}" alt="${t.name}">
        <div class="token-name">${t.name}</div>
        <div class="counter">
          <button data-id="${t.id}" data-delta="-1">−</button>
          <span>${t.count}</span>
          <button data-id="${t.id}" data-delta="1">+</button>
        </div>
      `;
    }
    container.appendChild(card);
  });

  // Always allow adding more via FAB
  const fab = document.createElement('button');
  fab.className = 'add-fab';
  fab.textContent = '+';
  fab.dataset.action = 'add';
  app.appendChild(container);
  app.appendChild(fab);

  container.addEventListener('click', handleClick);
  fab.addEventListener('click', openAdd);
}

function renderGrid() {
  const container = document.createElement('div');
  container.className = 'grid-view';

  // Always show 6 slots
  for (let i = 0; i < 6; i++) {
    const t = tokens[i];
    const card = document.createElement('div');
    card.className = 'token-card grid';
    if (!t) {
      card.innerHTML = `<div class="empty-slot" data-action="add">+</div>`;
    } else {
      card.innerHTML = `
        <img src="${t.image}" alt="${t.name}">
        <div class="counter">
          <button data-id="${t.id}" data-delta="-1">−</button>
          <span>${t.count}</span>
          <button data-id="${t.id}" data-delta="1">+</button>
        </div>
      `;
    }
    container.appendChild(card);
  }

  app.appendChild(container);
  container.addEventListener('click', handleClick);
}

function handleClick(e) {
  const btn = e.target.closest('button[data-delta]');
  if (btn) {
    const id = btn.dataset.id;
    const delta = parseInt(btn.dataset.delta, 10);
    const token = tokens.find(t => t.id == id);
    if (token) {
      token.count = Math.max(0, token.count + delta);
      render();
    }
    return;
  }
  if (e.target.closest('[data-action="add"]') || e.target.dataset.action === 'add') {
    openAdd();
  }
}

async function openAdd() {
  modal.classList.remove('hidden');
  modalBody.innerHTML = '<p>Loading token types...</p>';

  try {
    // Fetch unique token names from Scryfall
    const res = await fetch('https://api.scryfall.com/cards/search?q=type:token&unique=cards&order=name');
    const data = await res.json();
    const names = [...new Set(data.data.map(c => c.name))].sort();

    modalBody.innerHTML = '<h3>Select token type</h3><div class="type-list"></div>';
    const list = modalBody.querySelector('.type-list');
    names.forEach(name => {
      const btn = document.createElement('button');
      btn.textContent = name;
      btn.onclick = () => showImages(name);
      list.appendChild(btn);
    });
  } catch (err) {
    modalBody.innerHTML = '<p>Error loading tokens. Check connection.</p>';
  }
}

async function showImages(name) {
  modalBody.innerHTML = `<h3>${name}</h3><p>Loading images...</p>`;
  try {
    const q = encodeURIComponent(`type:token name:"${name}"`);
    const res = await fetch(`https://api.scryfall.com/cards/search?q=${q}`);
    const data = await res.json();
    const grid = document.createElement('div');
    grid.className = 'image-grid';
    data.data.forEach(card => {
      const imgUrl = card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal;
      if (!imgUrl) return;
      const img = document.createElement('img');
      img.src = imgUrl;
      img.onclick = () => addToken(name, imgUrl);
      grid.appendChild(img);
    });
    modalBody.innerHTML = `<h3>${name}</h3>`;
    modalBody.appendChild(grid);
  } catch (err) {
    modalBody.innerHTML = '<p>Error loading images.</p>';
  }
}

function addToken(name, image) {
  tokens.push({ id: nextId++, name, image, count: 0 });
  modal.classList.add('hidden');
  render();
}

function closeModal() {
  modal.classList.add('hidden');
}

toggleBtn.onclick = () => {
  currentView = currentView === 'single' ? 'grid' : 'single';
  render();
};

closeModalBtn.onclick = closeModal;

// Register SW
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js');
}

load();
