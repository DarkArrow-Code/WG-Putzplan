/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useI18n } from './i18n'

// Light / dark mode. Without a saved choice the system setting is used.
const STORAGE_KEY = 'theme'
const ThemeContext = createContext(null)

function systemPrefersDark() {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

function initialTheme() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'dark' || stored === 'light') return { theme: stored, explicit: true }
  } catch {
    // ignore
  }
  return { theme: systemPrefersDark() ? 'dark' : 'light', explicit: false }
}

export function ThemeProvider({ children }) {
  const [state, setState] = useState(initialTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark')
  }, [state.theme])

  // Follow system changes as long as the user hasn't chosen explicitly
  useEffect(() => {
    if (state.explicit) return
    let mq
    try {
      mq = window.matchMedia('(prefers-color-scheme: dark)')
    } catch {
      return
    }
    const onChange = (e) => setState({ theme: e.matches ? 'dark' : 'light', explicit: false })
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [state.explicit])

  const toggleTheme = useCallback(() => {
    setState(prev => {
      const next = prev.theme === 'dark' ? 'light' : 'dark'
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        // ignore
      }
      return { theme: next, explicit: true }
    })
  }, [])

  return <ThemeContext.Provider value={{ theme: state.theme, toggleTheme }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>')
  return ctx
}

export function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useTheme()
  const { t } = useI18n()
  const label = theme === 'dark' ? t('theme.toLight') : t('theme.toDark')
  return (
    <button type="button" onClick={toggleTheme} className={`theme-toggle ${className}`} title={label} aria-label={label}>
      {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  )
}
