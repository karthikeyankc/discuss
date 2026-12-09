// Shared by the landing page and the demo threads.
function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('theme', dark ? 'dark' : 'light');
}

// The GitHub buttons render once, in the theme the page had when it loaded.
const githubScheme = document.documentElement.classList.contains('dark')
  ? 'no-preference: dark; light: dark; dark: dark;'
  : 'no-preference: light; light: light; dark: light;';
for (const button of document.querySelectorAll('.github-button')) button.dataset.colorScheme = githubScheme;

// The comparison shows the most popular projects first. More wait behind a button.
const compareToggle = document.getElementById('compare-toggle');
if (compareToggle) {
  const table = document.getElementById('compare-table');
  const extra = table.querySelectorAll('thead th.more').length;
  compareToggle.addEventListener('click', () => {
    const open = table.classList.toggle('collapsed') === false;
    compareToggle.setAttribute('aria-expanded', String(open));
    compareToggle.textContent = open ? 'Show fewer projects' : `Show ${extra} more projects`;
  });
}

// The comparison's last-commit dates come from GitHub and GitLab when the table
// is about to be seen. The dates in the page are the fallback if a request fails.
const commitCells = document.querySelectorAll('#compare-table td[data-repo]');
if (commitCells.length && 'IntersectionObserver' in window) {
  const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const lastCommit = async (repo) => {
    const key = `discuss-commit:${repo}`;
    const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (cached && Date.now() - cached.at < 3600000) return cached.date;
    const [host, path] = repo.split(':');
    const url = host === 'gitlab'
      ? `https://gitlab.com/api/v4/projects/${encodeURIComponent(path)}/repository/commits?per_page=1`
      : `https://api.github.com/repos/${path}/commits?per_page=1`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const [commit] = await res.json();
    const date = host === 'gitlab' ? commit.committed_date : commit.commit.committer.date;
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), date }));
    return date;
  };
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some(e => e.isIntersecting)) return;
    observer.disconnect();
    for (const cell of commitCells) {
      lastCommit(cell.dataset.repo)
        .then(date => { cell.textContent = fmt.format(new Date(date)); })
        .catch(() => {});
    }
  }, { rootMargin: '600px 0px' });
  observer.observe(document.getElementById('compare-table'));
}

// The hero's tabs: the live thread first, the embed code second.
const demoTabs = [...document.querySelectorAll('.demo-tabs [role="tab"]')];
if (demoTabs.length) {
  const select = (tab, focus) => {
    for (const t of demoTabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
  };
  for (const tab of demoTabs) {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const i = demoTabs.indexOf(tab);
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: demoTabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select(demoTabs[(next + demoTabs.length) % demoTabs.length], true);
    });
  }
  // "Try it live" opens the thread, wherever the reader left the tabs.
  for (const link of document.querySelectorAll('[data-demo-tab="preview"], a[href="#try"]')) {
    link.addEventListener('click', () => select(demoTabs[0]));
  }
}
