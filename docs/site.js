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
