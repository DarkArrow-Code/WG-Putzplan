import { useState, useEffect, useCallback } from 'react'
import {
  Shield, LogOut, RefreshCw, Trash2, CheckCircle2, RotateCcw, Plus, History, LayoutDashboard, Users, ListChecks, Eraser, BarChart3
} from 'lucide-react'
import { adminFetch, getAdminToken, setAdminToken } from '../api'
import { useI18n } from '../i18n'

const LOG_FILTERS = ['', 'assignment', 'admin', 'user', 'task', 'absence', 'week']

function AdminLogin({ onLoggedIn }) {
  const { t, tError } = useI18n()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const data = await adminFetch('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) })
      setAdminToken(data.token)
      onLoggedIn()
    } catch (err) {
      setError(tError(err.message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-login-wrapper">
      <form onSubmit={submit} className="admin-card admin-login-card">
        <div className="admin-login-icon"><Shield className="w-7 h-7" /></div>
        <h1 className="text-2xl font-bold text-slate-900">{t('adm.title')}</h1>
        <p className="text-slate-500 text-sm mb-6">{t('adm.loginHint')}</p>
        {error && <div className="admin-error">{error}</div>}
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="form-input w-full"
          placeholder={t('adm.password')}
          autoFocus
        />
        <button type="submit" disabled={busy || !password} className="admin-btn-primary w-full mt-4 justify-center">
          <Shield className="w-4 h-4" /> {t('adm.login')}
        </button>
      </form>
    </div>
  )
}

function Overview({ onError }) {
  const { t, tError, locale, taskTitle } = useI18n()
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [newTask, setNewTask] = useState('')
  const [newUser, setNewUser] = useState('')

  const load = useCallback(async () => {
    try {
      setData(await adminFetch('/api/admin/overview'))
    } catch (err) {
      onError(err)
    }
  }, [onError])

  useEffect(() => {
    // Deferred so the effect itself doesn't set state synchronously
    const id = setTimeout(() => load(), 0)
    return () => clearTimeout(id)
  }, [load])

  // Run an admin action, then reload the overview
  const act = async (url, options, confirmText) => {
    if (confirmText && !confirm(confirmText)) return
    setBusy(true)
    try {
      await adminFetch(url, options)
      await load()
    } catch (err) {
      if (err.status === 401) onError(err)
      else alert(tError(err.message))
    } finally {
      setBusy(false)
    }
  }

  if (!data) {
    return <div className="flex justify-center p-12"><RefreshCw className="w-8 h-8 text-blue-500 animate-spin" /></div>
  }

  const fmtDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })
  const fmtDateTime = (d) => d ? new Date(d.replace(' ', 'T') + 'Z').toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) : '–'
  const activeUsers = data.users.filter(u => u.is_setup)

  return (
    <div className="flex flex-col gap-6">
      <div className="admin-toolbar">
        <p className="text-slate-600">{t('adm.weekOf', { date: fmtDate(data.weekStart) })}</p>
        <div className="flex gap-2 flex-wrap">
          <button onClick={load} disabled={busy} className="admin-btn-secondary">
            <RefreshCw className="w-4 h-4" /> {t('adm.reload')}
          </button>
          <button
            onClick={() => act('/api/admin/week/regenerate', { method: 'POST' }, t('adm.confirmRegenerate'))}
            disabled={busy}
            className="admin-btn-primary"
          >
            <RotateCcw className="w-4 h-4" /> {t('adm.regenerate')}
          </button>
        </div>
      </div>

      <section className="admin-card">
        <div className="admin-toolbar mb-4">
          <h2 className="admin-section-title mb-0"><Users className="w-5 h-5 text-blue-600" /> {t('adm.roommates')}</h2>
          <button
            onClick={() => act('/api/admin/stats/reset', { method: 'POST' }, t('adm.confirmStatsReset'))}
            disabled={busy}
            className="admin-btn-danger"
          >
            <BarChart3 className="w-4 h-4" /> {t('adm.statsReset')}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('adm.colName')}</th>
                <th>{t('adm.colDone')}</th>
                <th>{t('adm.colOverdue')}</th>
                <th>{t('adm.colLastDone')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.users.map(u => (
                <tr key={u.id} className={u.is_setup ? '' : 'text-slate-400 italic'}>
                  <td>
                    <span className="font-medium">{u.is_setup ? u.name : t('rm.freeSlot')}</span>
                    <span className="text-xs text-slate-400 ml-2">{u.floor}</span>
                  </td>
                  <td>
                    {u.completed} / {u.assigned}
                    {u.assigned > 0 && <span className="text-xs text-slate-400 ml-1">({Math.round(u.completed / u.assigned * 100)} %)</span>}
                  </td>
                  <td>{u.overdue > 0 ? <span className="overdue-badge">{u.overdue}</span> : '0'}</td>
                  <td className="whitespace-nowrap">{fmtDateTime(u.last_completed_at)}</td>
                  <td className="text-right">
                    {u.overdue > 0 && (
                      <button
                        onClick={() => act('/api/admin/overdue/clear', { method: 'POST', body: JSON.stringify({ user_id: u.id }) }, t('adm.confirmClearOverdue', { name: u.name, n: u.overdue }))}
                        disabled={busy}
                        className="admin-btn-link"
                      >
                        <Eraser className="w-4 h-4" /> {t('adm.clearOverdue')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400 mt-3">{t('adm.statsHint')}</p>
      </section>

      <section className="admin-card">
        <h2 className="admin-section-title"><ListChecks className="w-5 h-5 text-blue-600" /> {t('adm.assignments')}</h2>
        {data.assignments.length === 0 ? (
          <p className="text-slate-500 italic">{t('dash.noAssignments')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t('admin.colTask')}</th>
                  <th>{t('admin.colRoommate')}</th>
                  <th>{t('admin.colStatus')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.assignments.map(a => (
                  <tr key={a.id} className={a.is_overdue ? 'bg-red-50/60' : ''}>
                    <td>
                      <span className="font-medium text-slate-800">{taskTitle(a)}</span>
                      {a.is_overdue ? <span className="overdue-badge ml-2">{t('dash.overdueFrom', { date: fmtDate(a.week_start_date) })}</span> : null}
                    </td>
                    <td>
                      <select
                        value={a.user_id}
                        disabled={busy}
                        onChange={e => act(`/api/admin/assignments/${a.id}/reassign`, { method: 'POST', body: JSON.stringify({ user_id: Number(e.target.value) }) })}
                        className="admin-select"
                      >
                        {!activeUsers.some(u => u.id === a.user_id) && <option value={a.user_id}>{a.user_name} ({t('rm.freeSlot')})</option>}
                        {activeUsers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </select>
                    </td>
                    <td>
                      <button
                        disabled={busy}
                        onClick={() => act(`/api/admin/assignments/${a.id}/status`, { method: 'POST', body: JSON.stringify({ status: a.status === 'completed' ? 'pending' : 'completed' }) })}
                        className={a.status === 'completed' ? 'admin-status-done' : 'admin-status-open'}
                        title={a.status === 'completed' ? t('adm.markOpen') : t('adm.markDone')}
                      >
                        {a.status === 'completed' ? <><CheckCircle2 className="w-4 h-4" /> {t('common.done')}</> : t('adm.open')}
                      </button>
                    </td>
                    <td className="text-right">
                      <button
                        disabled={busy}
                        onClick={() => act(`/api/admin/assignments/${a.id}`, { method: 'DELETE' }, t('adm.confirmDelete', { task: taskTitle(a), name: a.user_name }))}
                        className="btn-action-delete"
                        title={t('adm.delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="admin-add-row">
          <select value={newTask} onChange={e => setNewTask(e.target.value)} className="admin-select flex-1">
            <option value="">{t('adm.chooseTask')}</option>
            {data.tasks.map(tk => <option key={tk.id} value={tk.id}>{taskTitle(tk)}</option>)}
          </select>
          <select value={newUser} onChange={e => setNewUser(e.target.value)} className="admin-select flex-1">
            <option value="">{t('adm.choosePerson')}</option>
            {activeUsers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <button
            disabled={busy || !newTask || !newUser}
            onClick={async () => {
              await act('/api/admin/assignments', { method: 'POST', body: JSON.stringify({ task_id: Number(newTask), user_id: Number(newUser) }) })
              setNewTask('')
              setNewUser('')
            }}
            className="admin-btn-primary"
          >
            <Plus className="w-4 h-4" /> {t('adm.add')}
          </button>
        </div>
      </section>
    </div>
  )
}

function ActivityLog({ onError }) {
  const { t, lang, locale } = useI18n()
  const [entries, setEntries] = useState([])
  const [filter, setFilter] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)

  const PAGE = 100
  const load = useCallback(async (before) => {
    try {
      const params = new URLSearchParams({ limit: PAGE })
      if (filter) params.set('type', filter)
      if (before) params.set('before', before)
      const rows = await adminFetch(`/api/admin/activity?${params}`)
      setEntries(prev => before ? prev.concat(rows) : rows)
      setHasMore(rows.length === PAGE)
    } catch (err) {
      onError(err)
    } finally {
      setLoading(false)
    }
  }, [filter, onError])

  useEffect(() => {
    // Deferred so the effect itself doesn't set state synchronously
    const id = setTimeout(() => load(), 0)
    return () => clearTimeout(id)
  }, [load])

  const clearLog = async () => {
    if (!confirm(t('adm.confirmClearLog'))) return
    try {
      await adminFetch('/api/admin/activity/clear', { method: 'POST' })
      setLoading(true)
      await load()
    } catch (err) {
      onError(err)
    }
  }

  const fmtValue = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v))
    ? new Date(v + 'T00:00:00').toLocaleDateString(locale)
    : v
  const message = (e) => {
    const d = e.details || {}
    const vars = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, fmtValue(v)]))
    if (lang === 'en') {
      if (d.task_en) vars.task = d.task_en
      if (d.dropped_en) vars.dropped = d.dropped_en
    }
    const key = `act.${e.action}`
    const text = t(key, vars)
    return text === key ? e.action : text
  }

  return (
    <section className="admin-card">
      <div className="admin-toolbar mb-4">
        <h2 className="admin-section-title mb-0"><History className="w-5 h-5 text-blue-600" /> {t('adm.activity')}</h2>
        <div className="flex gap-2 flex-wrap">
          <select value={filter} onChange={e => { setLoading(true); setFilter(e.target.value) }} className="admin-select">
            {LOG_FILTERS.map(f => <option key={f} value={f}>{t(`adm.filter.${f || 'all'}`)}</option>)}
          </select>
          <button onClick={clearLog} className="admin-btn-danger">
            <Trash2 className="w-4 h-4" /> {t('adm.clearLog')}
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-slate-500">{t('common.loading')}</p>
      ) : entries.length === 0 ? (
        <p className="text-slate-500 italic">{t('adm.noActivity')}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {entries.map(e => (
            <li key={e.id} className="py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-x-4 gap-y-0.5">
              <span className="text-xs text-slate-400 whitespace-nowrap sm:w-36 shrink-0">
                {new Date(e.created_at.replace(' ', 'T') + 'Z').toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
              </span>
              <span className={`text-sm font-semibold shrink-0 sm:w-32 truncate ${e.action.startsWith('admin') ? 'text-purple-700' : 'text-slate-700'}`}>
                {e.actor || '–'}
              </span>
              <span className={`text-sm ${e.action.endsWith('failed') ? 'text-red-600' : 'text-slate-600'}`}>{message(e)}</span>
            </li>
          ))}
        </ul>
      )}

      {hasMore && !loading && (
        <button onClick={() => load(entries[entries.length - 1].id)} className="admin-btn-secondary mt-4">
          {t('adm.loadMore')}
        </button>
      )}
    </section>
  )
}

export default function Admin() {
  const { t } = useI18n()
  const [loggedIn, setLoggedIn] = useState(() => Boolean(getAdminToken()))
  const [tab, setTab] = useState('overview')

  // Expired/invalid admin session -> back to the password form
  const handleError = useCallback((err) => {
    if (err.status === 401) {
      setAdminToken(null)
      setLoggedIn(false)
    } else {
      console.error(err)
    }
  }, [])

  const logout = async () => {
    try {
      await adminFetch('/api/admin/logout', { method: 'POST' })
    } catch {
      // ignore
    }
    setAdminToken(null)
    setLoggedIn(false)
  }

  if (!loggedIn) return <AdminLogin onLoggedIn={() => setLoggedIn(true)} />

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6">
      <header className="admin-header">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2"><Shield className="w-7 h-7 text-purple-600" /> {t('adm.title')}</h1>
          <p className="text-slate-500 mt-1">{t('adm.subtitle')}</p>
        </div>
        <button onClick={logout} className="admin-btn-secondary"><LogOut className="w-4 h-4" /> {t('adm.logout')}</button>
      </header>

      <div className="admin-tabs">
        <button onClick={() => setTab('overview')} className={`admin-tab ${tab === 'overview' ? 'active' : ''}`}>
          <LayoutDashboard className="w-4 h-4" /> {t('adm.tabOverview')}
        </button>
        <button onClick={() => setTab('activity')} className={`admin-tab ${tab === 'activity' ? 'active' : ''}`}>
          <History className="w-4 h-4" /> {t('adm.tabActivity')}
        </button>
      </div>

      {tab === 'overview' ? <Overview onError={handleError} /> : <ActivityLog onError={handleError} />}
    </div>
  )
}
