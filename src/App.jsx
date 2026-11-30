import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Tasks from './pages/Tasks'
import Absences from './pages/Absences'
import Admin from './pages/Admin'
import MailCode from './pages/MailCode'
import Roommates from './pages/Roommates'
import { getToken, clearSession } from './api'
import { useI18n, LanguageSwitcher } from './i18n'
import { ThemeToggle } from './theme'

function Navigation({ user, onLogout }) {
  const location = useLocation()
  const { t } = useI18n()
  if (!user || location.pathname === '/login') return null

  return (
    <nav className="nav-container">
      <div className="nav-inner">
        <div className="nav-brand">
          <span className="nav-logo">{t('nav.brand')}</span>
          <div className="nav-links">
            <Link to="/" className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}>{t('nav.dashboard')}</Link>
            <Link to="/tasks" className={`nav-link ${location.pathname === '/tasks' ? 'active' : ''}`}>{t('nav.tasks')}</Link>
            <Link to="/absences" className={`nav-link ${location.pathname === '/absences' ? 'active' : ''}`}>{t('nav.absences')}</Link>
            <Link to="/mail-code" className={`nav-link ${location.pathname === '/mail-code' ? 'active' : ''}`}>{t('nav.mailCode')}</Link>
            <Link to="/mitbewohner" className={`nav-link ${location.pathname === '/mitbewohner' ? 'active' : ''}`}>{t('nav.roommates')}</Link>
            <Link to="/admin" className={`nav-link ${location.pathname === '/admin' ? 'active' : ''}`}>{t('nav.admin')}</Link>
          </div>
        </div>
        <div className="nav-actions">
          <ThemeToggle />
          <LanguageSwitcher />
          <button onClick={onLogout} className="nav-logout">{t('nav.logout')}</button>
        </div>
      </div>
    </nav>
  )
}

function App() {
  const [user, setUser] = useState(null)
  
  useEffect(() => {
    // Check if user is logged in (from localStorage for now)
    const storedUser = localStorage.getItem('user')
    if (storedUser && getToken()) {
      setUser(JSON.parse(storedUser))
    } else if (storedUser) {
      // Old login without server token -> log in once again
      clearSession()
    }
  }, [])

  const handleLogout = () => {
    const token = getToken()
    if (token) {
      fetch('/api/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {})
    }
    clearSession()
    setUser(null)
  }

  return (
    <div className="app-container">
      <Navigation user={user} onLogout={handleLogout} />
      <Routes>
        <Route path="/login" element={
          user ? <Navigate to="/" replace /> : <Login setUser={setUser} />
        } />
        <Route path="/" element={
          user ? <Dashboard user={user} setUser={setUser} /> : <Navigate to="/login" replace />
        } />
        <Route path="/tasks" element={
          user ? <Tasks /> : <Navigate to="/login" replace />
        } />
        <Route path="/absences" element={
          user ? <Absences user={user} /> : <Navigate to="/login" replace />
        } />
        <Route path="/mail-code" element={
          user ? <MailCode /> : <Navigate to="/login" replace />
        } />
        <Route path="/mitbewohner" element={
          user ? <Roommates user={user} onLogout={handleLogout} /> : <Navigate to="/login" replace />
        } />
        {/* Admin area has its own password and also works without a roommate login */}
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </div>
  )
}

export default App
