import { useState, useEffect, useCallback } from 'react'
import { Users, UserMinus, UserPlus } from 'lucide-react'
import { authFetch, clearSession } from '../api'
import { useI18n } from '../i18n'

const KNOWN_FLOORS = ['EG', 'OG1', 'OG2']

export default function Roommates({ user, onLogout }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const { t, tError } = useI18n()

  const load = useCallback(() => {
    return fetch('/api/users')
      .then(res => res.json())
      .then(data => setUsers(data))
      .catch(() => setError(t('rm.loadError')))
      .finally(() => setLoading(false))
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  const handleRemove = async (u) => {
    const isSelf = u.id === user.id
    const question = isSelf
      ? t('rm.confirmSelf')
      : t('rm.confirmOther', { name: u.name })
    if (!confirm(question)) return

    setError('')
    setMessage('')
    const res = await authFetch(`/api/users/${u.id}`, { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setError(data.error ? tError(data.error) : t('rm.removeFailed'))
      return
    }
    if (data.wasSelf) {
      clearSession()
      onLogout()
      return
    }
    setMessage(t('rm.removed', { name: data.removedName }))
    load()
  }

  const freeSlots = users.filter(u => !u.is_setup).length

  return (
    <div className="max-w-2xl mx-auto p-6">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">{t('rm.title')}</h1>
        <p className="text-slate-500 mt-1">{t('rm.subtitle')}</p>
      </header>

      {error && <div className="bg-red-50 text-red-700 rounded-xl p-4 mb-6">{error}</div>}
      {message && <div className="bg-green-50 text-green-700 rounded-xl p-4 mb-6">{message}</div>}

      <section className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-slate-800">
          <Users className="w-5 h-5 text-blue-600" /> {t('rm.occupancy', { used: users.length - freeSlots, total: users.length })}
        </h2>

        {loading ? (
          <p className="text-slate-500">{t('common.loading')}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {users.map(u => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  {u.is_setup ? (
                    <p className="font-medium text-slate-800 truncate">
                      {u.name}
                      {u.id === user.id && (
                        <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{t('common.you')}</span>
                      )}
                    </p>
                  ) : (
                    <p className="font-medium text-slate-400 italic flex items-center gap-1">
                      <UserPlus className="w-4 h-4" /> {t('rm.freeSlot')}
                    </p>
                  )}
                  <p className="text-xs text-slate-400">{KNOWN_FLOORS.includes(u.floor) ? t(`floorShort.${u.floor}`) : u.floor}</p>
                </div>
                {u.is_setup ? (
                  <button
                    onClick={() => handleRemove(u)}
                    className="shrink-0 inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <UserMinus className="w-4 h-4" /> {t('rm.remove')}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {freeSlots > 0 && !loading && (
          <p className="text-sm text-slate-500 mt-4">
            {t('rm.registerHint')}
          </p>
        )}
      </section>
    </div>
  )
}
