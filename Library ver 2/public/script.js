const currentUserId = localStorage.getItem('userId');
if (!currentUserId) {
  window.location.href = 'login.html';
}

let defaultBooks = JSON.parse(localStorage.getItem('books') || '[]');
let userData = JSON.parse(localStorage.getItem('userData') || '{"name":"Читатель","avatar":"","favorites":[],"read":[]}');

const booksContainer = document.getElementById('books-container');
const favoritesListEl = document.getElementById('favorites-list');
const readListEl = document.getElementById('read-list');
const favoritesCountEl = document.getElementById('favorites-count');
const readCountEl = document.getElementById('read-count');
const profileNameEl = document.getElementById('profile-name');
const profileAvatarEl = document.getElementById('profile-avatar');
const avatarUpload = document.getElementById('avatar-upload');
const changeAvatarBtn = document.getElementById('change-avatar-btn');
const editNameBtn = document.getElementById('edit-name-btn');
const editNameModal = document.getElementById('edit-name-modal');
const newNameInput = document.getElementById('new-name-input');
const saveNameBtn = document.getElementById('save-name-btn');
const cancelNameBtn = document.getElementById('cancel-name-btn');
const navBtns = document.querySelectorAll('.nav-btn:not(.logout-btn)');
const tabContents = document.querySelectorAll('.tab-content');
const bookPageContainer = document.getElementById('book-page-container');

async function loadUserData() {
  try {
    const res = await fetch(`/api/user/${currentUserId}`);
    userData = await res.json();
    localStorage.setItem('userData', JSON.stringify(userData));
    applyUserData();
  } catch (e) {
    console.error(e);
  }
}

async function saveUserData() {
  try {
    await fetch(`/api/user/${currentUserId}`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(userData)
    });
    localStorage.setItem('userData', JSON.stringify(userData));
  } catch (e) {
    console.error(e);
  }
}

function applyUserData() {
  profileNameEl.textContent = userData.name;
  if (userData.avatar) {
    profileAvatarEl.src = userData.avatar;
  }
  updateCounts();
  renderProfileLists();
  renderBooks();
}

function updateCounts() {
  favoritesCountEl.textContent = userData.favorites.length;
  readCountEl.textContent = userData.read.length;
}

function renderBooks() {
  booksContainer.innerHTML = '';
  defaultBooks.forEach(book => {
    const card = document.createElement('div');
    card.className = 'book-card';
    card.dataset.id = book.id;
    
    const isFavorite = userData.favorites.includes(book.id);
    
    const coverDiv = document.createElement('div');
    coverDiv.className = 'book-cover';
    
    const img = document.createElement('img');
    img.src = book.cover;
    img.alt = book.title;
    
    const favBtn = document.createElement('button');
    favBtn.className = `favorite-btn ${isFavorite ? 'active' : ''}`;
    favBtn.innerHTML = isFavorite ? '★' : '☆';
    favBtn.dataset.id = book.id;
    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(book.id);
    });
    
    coverDiv.appendChild(img);
    coverDiv.appendChild(favBtn);
    
    const infoDiv = document.createElement('div');
    infoDiv.className = 'book-info';
    infoDiv.innerHTML = `
      <div class="book-title">${book.title}</div>
      <div class="book-author">${book.author}</div>
    `;
    
    card.appendChild(coverDiv);
    card.appendChild(infoDiv);
    
    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('favorite-btn')) return;
      showBookPage(book.id);
    });
    
    booksContainer.appendChild(card);
  });
}

async function toggleFavorite(bookId) {
  const idx = userData.favorites.indexOf(bookId);
  if (idx === -1) userData.favorites.push(bookId);
  else userData.favorites.splice(idx, 1);
  await saveUserData();
  applyUserData();
}

async function showBookPage(bookId) {
  const book = defaultBooks.find(b => b.id === bookId);
  if (!book) return;
  
  if (!userData.read.includes(bookId)) {
    userData.read.push(bookId);
    await saveUserData();
    applyUserData();
  }
  
  bookPageContainer.innerHTML = `
    <button class="back-btn" id="back-from-book">← Назад к библиотеке</button>
    <div class="book-page-content">
      <div class="book-page-cover">
        <img src="${book.cover}" alt="${book.title}">
      </div>
      <div class="book-page-details">
        <h2>${book.title}</h2>
        <div class="book-page-author">${book.author}</div>
        <div class="book-description">${book.description}</div>
        <button class="read-btn" disabled>Читать</button>
      </div>
    </div>
  `;
  
  document.getElementById('back-from-book').addEventListener('click', () => {
    switchTab('library');
    history.pushState(null, '', '#');
  });
  
  switchTab('book-page');
  history.pushState(null, '', `#book/${bookId}`);
}

function renderProfileLists() {
  favoritesListEl.innerHTML = '';
  readListEl.innerHTML = '';
  
  const favoriteBooks = defaultBooks.filter(b => userData.favorites.includes(b.id));
  const readBooks = defaultBooks.filter(b => userData.read.includes(b.id));
  
  favoriteBooks.forEach(book => {
    favoritesListEl.appendChild(createListItem(book, 'favorite'));
  });
  
  readBooks.forEach(book => {
    readListEl.appendChild(createListItem(book, 'read'));
  });
}

function createListItem(book, type) {
  const item = document.createElement('div');
  item.className = 'list-book-item';
  item.innerHTML = `
    <div class="list-book-info">
      <div class="list-book-title">${book.title}</div>
      <div class="list-book-author">${book.author}</div>
    </div>
    <button class="btn-remove" data-id="${book.id}" data-type="${type}">Удалить</button>
  `;
  item.querySelector('.btn-remove').addEventListener('click', async (e) => {
    e.stopPropagation();
    const id = parseInt(e.currentTarget.dataset.id);
    const listType = e.currentTarget.dataset.type;
    if (listType === 'favorite') {
      userData.favorites = userData.favorites.filter(fid => fid !== id);
    } else {
      userData.read = userData.read.filter(rid => rid !== id);
    }
    await saveUserData();
    applyUserData();
  });
  return item;
}

function switchTab(tabId) {
  navBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  tabContents.forEach(content => {
    content.classList.toggle('active', content.id === `${tabId}-section`);
  });
}

function handleHashChange() {
  const hash = window.location.hash;
  if (hash.startsWith('#book/')) {
    const bookId = parseInt(hash.split('/')[1]);
    if (!isNaN(bookId) && defaultBooks.some(b => b.id === bookId)) {
      showBookPage(bookId);
    } else {
      switchTab('library');
    }
  } else {
    switchTab('library');
  }
}

// Обработчики профиля
changeAvatarBtn.addEventListener('click', () => avatarUpload.click());

avatarUpload.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const formData = new FormData();
  formData.append('avatar', file);
  try {
    const res = await fetch(`/api/user/${currentUserId}/avatar`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    userData.avatar = data.avatar;
    profileAvatarEl.src = data.avatar;
    await saveUserData();
  } catch (err) {
    console.error(err);
  }
});

editNameBtn.addEventListener('click', () => {
  newNameInput.value = userData.name;
  editNameModal.style.display = 'flex';
});

saveNameBtn.addEventListener('click', async () => {
  const newName = newNameInput.value.trim();
  if (newName) {
    userData.name = newName;
    profileNameEl.textContent = newName;
    await saveUserData();
  }
  editNameModal.style.display = 'none';
});

cancelNameBtn.addEventListener('click', () => {
  editNameModal.style.display = 'none';
});

window.addEventListener('click', (e) => {
  if (e.target === editNameModal) editNameModal.style.display = 'none';
});

navBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    switchTab(btn.dataset.tab);
    if (btn.dataset.tab === 'library') history.pushState(null, '', '#');
    else history.pushState(null, '', `#${btn.dataset.tab}`);
  });
});

document.getElementById('logout-btn').addEventListener('click', () => {
  localStorage.clear();
  window.location.href = 'login.html';
});

window.addEventListener('hashchange', handleHashChange);
window.addEventListener('load', async () => {
  await loadUserData();
  handleHashChange();
});