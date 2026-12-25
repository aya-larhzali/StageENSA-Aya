// Mode sombre
const read = () => { try { return localStorage.getItem('theme') } catch { return null } }
const write = (value: string) => { try { localStorage.setItem('theme', value) } catch { /* facultatif */ } }

export function startPreferences() {
  const root = document.documentElement
  const bar = document.createElement('div')
  bar.className = 'prefs'
  const button = document.createElement('button')
  button.type = 'button'
  const show = () => {
    const dark = root.classList.contains('dark')
    button.textContent = dark ? '☀️' : '🌙'
    button.title = dark ? 'Mode clair' : 'Mode sombre'
    button.setAttribute('aria-label', button.title)
  }
  button.onclick = () => { write(root.classList.toggle('dark') ? 'dark' : 'light'); show() }
  root.classList.toggle('dark', read() === 'dark')
  show()
  bar.append(button)
  document.body.append(bar)
}
