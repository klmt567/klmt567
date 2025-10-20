/* 交互逻辑（主题切换、移动端菜单、文章列表渲染/筛选） */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // 主题切换持久化
  const THEME_KEY = 'blog-theme';
  function getSystemTheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const icon = theme === 'dark' ? '🌙' : '☀️';
    const btn = $('#theme-toggle');
    if (btn) btn.setAttribute('aria-label', theme === 'dark' ? '切换为亮色' : '切换为暗色');
    if (btn) btn.textContent = icon;
  }
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const theme = saved || getSystemTheme();
    applyTheme(theme);
  }
  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || getSystemTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  }

  // 移动端菜单
  function initMenu() {
    const toggle = $('#menu-toggle');
    const menu = $('#menu');
    if (!toggle || !menu) return;
    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  // 文章列表渲染/筛选
  async function loadPosts() {
    const listEl = $('#posts-list');
    if (!listEl) return; // 非首页不执行

    const searchInput = $('#search');
    const tagsEl = $('#tags');

    try {
      const res = await fetch('posts/posts.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('加载文章失败');
      const posts = await res.json();
      posts.sort((a, b) => new Date(b.date) - new Date(a.date));

      // 初始化标签集合
      const tagSet = new Set();
      posts.forEach(p => (p.tags || []).forEach(t => tagSet.add(t)));

      let activeTag = '';
      let keyword = '';

      function renderTags() {
        const all = ['全部', ...Array.from(tagSet)];
        tagsEl.innerHTML = '';
        all.forEach(t => {
          const btn = document.createElement('button');
          btn.className = 'tag-btn' + ((activeTag === '' && t === '全部') || activeTag === t ? ' active' : '');
          btn.textContent = t;
          btn.type = 'button';
          btn.addEventListener('click', () => {
            activeTag = (t === '全部') ? '' : t;
            render();
          });
          tagsEl.appendChild(btn);
        });
      }

      function match(post) {
        const inTag = !activeTag || (post.tags || []).includes(activeTag);
        if (!inTag) return false;
        if (!keyword) return true;
        const text = (post.title + ' ' + (post.excerpt || '') + ' ' + (post.tags || []).join(' ')).toLowerCase();
        return text.includes(keyword.toLowerCase());
      }

      function formatDate(d) {
        try {
          return new Date(d).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
        } catch { return d; }
      }

      function renderList(items) {
        listEl.innerHTML = '';
        if (items.length === 0) {
          const empty = document.createElement('p');
          empty.textContent = '没有找到匹配的文章。';
          empty.setAttribute('role', 'status');
          listEl.appendChild(empty);
          return;
        }
        items.forEach(post => {
          const li = document.createElement('article');
          li.className = 'post-item';
          li.innerHTML = `
            <a class="title" href="posts/${post.slug}.html">${post.title}</a>
            <div class="post-meta">
              <time datetime="${post.date}">${formatDate(post.date)}</time>
              <div class="post-tags">${(post.tags||[]).map(t=>`<span class=post-tag>${t}</span>`).join('')}</div>
            </div>
            <p class="excerpt">${post.excerpt || ''}</p>
          `;
          listEl.appendChild(li);
        });
      }

      function render() {
        const filtered = posts.filter(match);
        renderTags();
        renderList(filtered);
      }

      searchInput.addEventListener('input', (e) => {
        keyword = e.target.value.trim();
        render();
      });

      render();
    } catch (err) {
      listEl.innerHTML = '<p role="alert">文章加载失败，请稍后重试。</p>';
      // eslint-disable-next-line no-console
      console.error(err);
    }
  }

  // 初始化
  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
    initMenu();
    loadPosts();
  });
})();
