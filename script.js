/**
 * Rick & Morty — Multiversal Database
 * script.js — Vanilla JS, sem dependências externas
 *
 * Fluxo:
 *  1. Ao carregar a página, busca a primeira página de personagens.
 *  2. Filtros de busca e status são aplicados localmente (sobre os dados já carregados).
 *  3. A paginação carrega novas páginas da API.
 *  4. Erros de rede são tratados e exibidos de forma amigável.
 */

/* ─────────────────────────────────────────────────────────
   CONSTANTES E ESTADO GLOBAL
   ───────────────────────────────────────────────────────── */
const API_BASE = 'https://rickandmortyapi.com/api/character';

/** Estado da aplicação */
const state = {
  allCharacters: [],   // Personagens da página atual (sem filtro)
  filtered: [],        // Personagens após aplicar filtros locais
  currentPage: 1,
  totalPages: 1,
  loading: false,
  searchQuery: '',
  statusFilter: '',
};

/* ─────────────────────────────────────────────────────────
   SELEÇÃO DE ELEMENTOS DO DOM
   ───────────────────────────────────────────────────────── */
const elLoading    = document.getElementById('loading');
const elError      = document.getElementById('error');
const elErrorMsg   = document.getElementById('error-message');
const elEmpty      = document.getElementById('empty');
const elGrid       = document.getElementById('cards-grid');
const elPagination = document.getElementById('pagination');
const elResultsBar = document.getElementById('results-bar');
const elSearch     = document.getElementById('search-input');
const elStatus     = document.getElementById('status-filter');
const elRetryBtn   = document.getElementById('retry-btn');

/* ─────────────────────────────────────────────────────────
   FUNÇÕES DE UI — CONTROLE DE ESTADOS
   ───────────────────────────────────────────────────────── */

/** Exibe o estado de carregamento */
function showLoading() {
  elLoading.classList.remove('hidden');
  elError.classList.add('hidden');
  elEmpty.classList.add('hidden');
  elGrid.classList.add('hidden');
  elPagination.classList.add('hidden');
  elResultsBar.textContent = '';
}

/** Exibe o estado de erro com mensagem */
function showError(message) {
  elLoading.classList.add('hidden');
  elError.classList.remove('hidden');
  elGrid.classList.add('hidden');
  elPagination.classList.add('hidden');
  elResultsBar.textContent = '';
  elErrorMsg.textContent = message || 'Erro desconhecido. Tente novamente.';
}

/** Exibe o estado "sem resultados" */
function showEmpty() {
  elLoading.classList.add('hidden');
  elError.classList.add('hidden');
  elEmpty.classList.remove('hidden');
  elGrid.classList.add('hidden');
  elPagination.classList.add('hidden');
}

/** Exibe o grid de cards */
function showGrid() {
  elLoading.classList.add('hidden');
  elError.classList.add('hidden');
  elEmpty.classList.add('hidden');
  elGrid.classList.remove('hidden');
  elPagination.classList.remove('hidden');
}

/* ─────────────────────────────────────────────────────────
   FETCH — BUSCA DE DADOS NA API
   ───────────────────────────────────────────────────────── */

/**
 * Busca personagens na API.
 * @param {number} page - Número da página.
 * @param {string} name - Nome para filtro (opcional).
 * @param {string} status - Status para filtro (opcional).
 */
async function fetchCharacters(page = 1, name = '', status = '') {
  if (state.loading) return;
  state.loading = true;
  showLoading();

  // Monta a URL com query params
  const params = new URLSearchParams({ page });
  if (name)   params.append('name', name);
  if (status) params.append('status', status);

  const url = `${API_BASE}?${params.toString()}`;

  try {
    const response = await fetch(url);

    // Trata resposta 404 (nenhum personagem encontrado com os filtros)
    if (response.status === 404) {
      state.allCharacters = [];
      state.filtered = [];
      state.totalPages = 1;
      showEmpty();
      elResultsBar.textContent = '0 personagens encontrados';
      return;
    }

    // Trata outros erros HTTP
    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    // Atualiza o estado
    state.allCharacters = data.results;
    state.filtered      = data.results;
    state.currentPage   = page;
    state.totalPages    = data.info.pages;

    renderCards(state.filtered);
    renderPagination();
    updateResultsBar(data.info.count, page, data.info.pages);
    showGrid();

  } catch (error) {
    // Distingue erro de rede de outros erros
    if (error instanceof TypeError && error.message.includes('fetch')) {
      showError('Sem conexão com a internet. Verifique sua rede e tente novamente.');
    } else {
      showError(error.message || 'Não foi possível carregar os personagens.');
    }
    console.error('[RickMortyDB] Erro ao buscar personagens:', error);
  } finally {
    state.loading = false;
  }
}

/* ─────────────────────────────────────────────────────────
   RENDERIZAÇÃO — CARDS
   ───────────────────────────────────────────────────────── */

/**
 * Renderiza a lista de cards no grid.
 * @param {Array} characters - Array de personagens.
 */
function renderCards(characters) {
  // Limpa o grid
  elGrid.innerHTML = '';

  if (!characters.length) {
    showEmpty();
    return;
  }

  // Cria um fragmento para melhor performance
  const fragment = document.createDocumentFragment();

  characters.forEach((char) => {
    const card = createCard(char);
    fragment.appendChild(card);
  });

  elGrid.appendChild(fragment);
}

/**
 * Cria o elemento HTML de um card de personagem.
 * @param {Object} char - Objeto do personagem.
 * @returns {HTMLElement}
 */
function createCard(char) {
  const article = document.createElement('article');
  article.className = 'card';
  article.setAttribute('role', 'listitem');
  article.setAttribute('aria-label', `Personagem: ${char.name}`);

  // Normaliza o status para classe CSS (lowercase, sem espaços)
  const statusClass = char.status.toLowerCase().replace(/\s+/g, '-');
  const statusLabel = char.status; // Alive, Dead, Unknown

  article.innerHTML = `
    <img
      class="card-image"
      src="${char.image}"
      alt="Foto de ${escapeHTML(char.name)}"
      loading="lazy"
    />
    <div class="card-body">
      <h2 class="card-name">${escapeHTML(char.name)}</h2>
      <p class="card-species">${escapeHTML(char.species)}</p>
      <div class="card-status status-${statusClass}">
        <span class="status-dot" aria-hidden="true"></span>
        <span>${escapeHTML(statusLabel)}</span>
      </div>
    </div>
  `;

  return article;
}

/**
 * Escapa caracteres HTML para evitar XSS.
 * @param {string} str
 * @returns {string}
 */
function escapeHTML(str) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(str).replace(/[&<>"']/g, (char) => map[char]);
}

/* ─────────────────────────────────────────────────────────
   RENDERIZAÇÃO — PAGINAÇÃO
   ───────────────────────────────────────────────────────── */

/**
 * Renderiza os controles de paginação.
 * Exibe: << Anterior | páginas numéricas | Próximo >>
 */
function renderPagination() {
  elPagination.innerHTML = '';

  const { currentPage, totalPages } = state;
  if (totalPages <= 1) return;

  const fragment = document.createDocumentFragment();

  // Botão "Anterior"
  const btnPrev = createPageButton('‹ Ant', currentPage - 1, currentPage === 1);
  fragment.appendChild(btnPrev);

  // Páginas numéricas — exibe janela de ±2 ao redor da página atual
  const pages = getPageRange(currentPage, totalPages);

  let lastPage = null;
  pages.forEach((p) => {
    // Adiciona reticências se houver salto
    if (lastPage !== null && p - lastPage > 1) {
      const ellipsis = document.createElement('span');
      ellipsis.className = 'page-info';
      ellipsis.textContent = '…';
      fragment.appendChild(ellipsis);
    }

    const btn = createPageButton(String(p), p, false, p === currentPage);
    fragment.appendChild(btn);
    lastPage = p;
  });

  // Botão "Próximo"
  const btnNext = createPageButton('Próx ›', currentPage + 1, currentPage === totalPages);
  fragment.appendChild(btnNext);

  elPagination.appendChild(fragment);
}

/**
 * Cria um botão de paginação.
 * @param {string} label
 * @param {number} page
 * @param {boolean} disabled
 * @param {boolean} active
 * @returns {HTMLElement}
 */
function createPageButton(label, page, disabled = false, active = false) {
  const btn = document.createElement('button');
  btn.className = 'page-btn' + (active ? ' active' : '');
  btn.textContent = label;
  btn.disabled = disabled;
  btn.setAttribute('aria-label', `Ir para página ${page}`);
  if (active) btn.setAttribute('aria-current', 'page');

  if (!disabled && !active) {
    btn.addEventListener('click', () => {
      // Ao paginar, usa os filtros atuais
      fetchCharacters(page, state.searchQuery, state.statusFilter);
      // Rola suavemente para o topo
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  return btn;
}

/**
 * Gera o array de páginas a serem exibidas.
 * Sempre mostra: 1, últimas, e ±2 ao redor da atual.
 * @param {number} current
 * @param {number} total
 * @returns {number[]}
 */
function getPageRange(current, total) {
  const delta = 2;
  const range = new Set();

  range.add(1);
  range.add(total);

  for (let i = Math.max(2, current - delta); i <= Math.min(total - 1, current + delta); i++) {
    range.add(i);
  }

  return Array.from(range).sort((a, b) => a - b);
}

/* ─────────────────────────────────────────────────────────
   BARRA DE RESULTADOS
   ───────────────────────────────────────────────────────── */

/**
 * Atualiza o texto de contagem de resultados.
 * @param {number} total - Total de personagens na API com os filtros.
 * @param {number} page
 * @param {number} pages
 */
function updateResultsBar(total, page, pages) {
  elResultsBar.textContent =
    `${total} personagem${total !== 1 ? 's' : ''} encontrado${total !== 1 ? 's' : ''} — página ${page} de ${pages}`;
}

/* ─────────────────────────────────────────────────────────
   FILTROS — BUSCA E STATUS
   ───────────────────────────────────────────────────────── */

/** Timer para debounce do campo de busca */
let searchDebounceTimer = null;

/**
 * Dispara uma nova requisição à API com os filtros atuais.
 * Sempre volta para a página 1 ao filtrar.
 */
function applyFilters() {
  fetchCharacters(1, state.searchQuery, state.statusFilter);
}

// Listener: campo de busca com debounce de 400ms
elSearch.addEventListener('input', (e) => {
  state.searchQuery = e.target.value.trim();
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(applyFilters, 400);
});

// Listener: select de status
elStatus.addEventListener('change', (e) => {
  state.statusFilter = e.target.value;
  applyFilters();
});

/* ─────────────────────────────────────────────────────────
   BOTÃO DE NOVA TENTATIVA
   ───────────────────────────────────────────────────────── */
elRetryBtn.addEventListener('click', () => {
  fetchCharacters(state.currentPage, state.searchQuery, state.statusFilter);
});

/* ─────────────────────────────────────────────────────────
   INICIALIZAÇÃO
   ───────────────────────────────────────────────────────── */

/** Ponto de entrada: carrega a primeira página ao iniciar */
function init() {
  fetchCharacters(1);
}

// Aguarda o DOM estar pronto (o script está no final do body, mas por segurança)
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}