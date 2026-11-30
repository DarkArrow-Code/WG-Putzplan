import { useState, useEffect } from 'react'
import { Calendar as CalendarIcon, Plus, Trash2, AlertCircle } from 'lucide-react'
import { useI18n } from '../i18n'
import { authFetch } from '../api'

export default function Absences({ user }) {
  const [absences, setAbsences] = useState([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { t, locale } = useI18n()

  const loadAbsences = () => {
    authFetch('/api/absences')
      .then(res => res.json())
      .then(data => setAbsences(data))
  }

  useEffect(() => {
    loadAbsences()
  }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!startDate || !endDate) return
    
    setIsSubmitting(true)
    await authFetch('/api/absences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: user.id, start_date: startDate, end_date: endDate })
    })
    
    setStartDate('')
    setEndDate('')
    setIsSubmitting(false)
    loadAbsences()
  }

  const handleDelete = async (id) => {
    if (!confirm(t('abs.confirmDelete'))) return
    await authFetch(`/api/absences/${id}`, { method: 'DELETE' })
    loadAbsences()
  }

  return (
    <div className="absences-container">
      <header className="absences-header">
        <h1 className="absences-title">{t('abs.title')}</h1>
        <p className="absences-subtitle">{t('abs.subtitle')}</p>
      </header>

      <div className="rule-alert">
        <AlertCircle className="rule-icon" />
        <div className="rule-text">
          <strong>{t('abs.ruleLabel')}</strong> {t('abs.ruleText')}
        </div>
      </div>

      <div className="form-card">
        <h2 className="form-title">
          <CalendarIcon className="form-title-icon" />
          {t('abs.newTitle')}
        </h2>
        <form onSubmit={handleAdd} className="form-wrapper">
          <div className="form-group">
            <label className="form-label">{t('abs.from')}</label>
            <input 
              type="date" 
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="form-input"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">{t('abs.to')}</label>
            <input 
              type="date" 
              value={endDate}
              min={startDate}
              onChange={e => setEndDate(e.target.value)}
              className="form-input"
              required
            />
          </div>
          <button 
            type="submit" 
            disabled={isSubmitting || !startDate || !endDate}
            className="btn-submit"
          >
            <Plus className="w-5 h-5" /> {t('abs.submit')}
          </button>
        </form>
      </div>

      <div>
        <h3 className="list-title">{t('abs.listTitle')}</h3>
        {absences.length === 0 ? (
          <p className="list-empty">{t('abs.empty')}</p>
        ) : (
          <div className="absences-list">
            {absences.map(abs => (
              <div 
                key={abs.id} 
                className={`absence-card ${abs.user_id !== user.id ? 'hidden md:flex' : ''}`}
              >
                <div className="absence-info">
                  <div className="absence-icon-wrapper">
                    <CalendarIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-800 flex items-center gap-2">
                      {abs.user_name}
                      {abs.user_id === user.id && (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                          {t('common.you')}
                        </span>
                      )}
                    </p>
                    <p className="text-slate-500 text-sm mt-0.5">
                      {new Date(abs.start_date).toLocaleDateString(locale)} - {new Date(abs.end_date).toLocaleDateString(locale)}
                    </p>
                  </div>
                </div>
                {abs.user_id === user.id && (
                  <button 
                    onClick={() => handleDelete(abs.id)}
                    className="btn-delete"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
