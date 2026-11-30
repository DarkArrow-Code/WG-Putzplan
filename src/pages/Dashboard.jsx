import { useState, useEffect } from 'react'
import { CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react'
import { useI18n } from '../i18n'
import { authFetch } from '../api'

export default function Dashboard({ user, setUser }) {
  const [assignments, setAssignments] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const { t, locale, taskTitle, taskDescription } = useI18n()

  const loadAssignments = async () => {
    setIsLoading(true)
    // Attempt to fetch current week assignments
    const res = await authFetch('/api/assignments')
    let data = await res.json()
    
    // If no assignments exist yet for this week, generate them
    // (overdue tasks from earlier weeks don't count here)
    if (!data.some(a => !a.is_overdue)) {
      await authFetch('/api/assignments/generate', { method: 'POST' })
      const res2 = await authFetch('/api/assignments')
      data = await res2.json()
    }
    
    setAssignments(data)
    setIsLoading(false)
  }

  useEffect(() => {
    loadAssignments()
  }, [])

  const handleComplete = async (id) => {
    await authFetch(`/api/assignments/${id}/complete`, { method: 'POST' })
    loadAssignments()
  }

  const handleReassign = async () => {
    if(!confirm(t('dash.confirmReassign'))) return
    
    await authFetch('/api/assignments/reassign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: user.id })
    })
    loadAssignments()
  }

  const myAssignments = assignments.filter(a => a.user_id === user.id)
  const myOverdue = myAssignments.filter(a => a.is_overdue && a.status !== 'completed')
  // "Spontan abwesend" only works for tasks of the current week – overdue ones can't be handed off
  const canReassign = myAssignments.some(a => !a.is_overdue && a.status !== 'completed')

  const formatWeek = (weekStart) => new Date(weekStart + 'T00:00:00').toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })
  const overdueLabel = (a) => t('dash.overdueFrom', { date: formatWeek(a.week_start_date) })

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h1 className="dashboard-title">{t('dash.hello', { name: user.name })}</h1>
        <p className="dashboard-subtitle">{t('dash.subtitle')}</p>
      </header>

      {isLoading ? (
        <div className="loading-spinner-wrapper">
          <RefreshCw className="loading-spinner" />
        </div>
      ) : (
        <>
          <section className="section-mb">
            <div className="section-header">
              <h2 className="section-title">
                {myAssignments.length > 1 ? t('dash.myTasks') : t('dash.myTask')}
              </h2>
              {canReassign && (
                <button onClick={handleReassign} className="btn-danger-outline">
                  <AlertCircle className="w-4 h-4" /> {t('dash.spontaneouslyAway')}
                </button>
              )}
            </div>

            {myOverdue.length > 0 && (
              <div className="overdue-alert">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{t(myOverdue.length === 1 ? 'dash.overdueAlertOne' : 'dash.overdueAlertMany', { n: myOverdue.length })}</span>
              </div>
            )}

            {myAssignments.length === 0 ? (
              <div className="empty-task-card">
                <p className="empty-task-title">{t('dash.noTaskTitle')}</p>
                <p className="empty-task-subtitle">{t('dash.noTaskSubtitle')}</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {myAssignments.map(assignment => (
                  <div key={assignment.id} className={`hero-card ${assignment.status === 'completed' ? 'completed' : (assignment.is_overdue ? 'overdue' : 'pending')}`}>
                    <div className="hero-bg-icon">
                      <CheckCircle2 className="w-48 h-48" />
                    </div>
                    <div className="hero-content">
                      <div className="hero-badge">
                        <span className={`hero-badge-dot ${assignment.status === 'completed' ? 'completed' : 'pending'}`}></span>
                        {assignment.type === 'monthly' ? t('common.monthlyTask') : t('common.prio', { n: assignment.current_priority })}
                        {assignment.is_overdue ? <span className="hero-overdue-tag">{overdueLabel(assignment)}</span> : null}
                      </div>
                      <h3 className="hero-task-title">{taskTitle(assignment)}</h3>
                      <p className="hero-task-desc">
                        {taskDescription(assignment)}
                      </p>
                      
                      <div className="hero-actions">
                        {assignment.status === 'completed' ? (
                          <div className="hero-btn-completed">
                            <CheckCircle2 className="w-5 h-5" /> {t('common.done')}
                          </div>
                        ) : (
                          <button 
                            onClick={() => handleComplete(assignment.id)}
                            className="hero-btn-complete"
                          >
                            {t('dash.markDone')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="section-title mb-4">{t('dash.weekPlan')}</h2>
            <div className="tasks-grid">
              {assignments.length === 0 ? (
                <p className="text-slate-500 col-span-2">{t('dash.noAssignments')}</p>
              ) : (
                assignments.map(task => (
                  <div key={task.id} className={`other-task-card ${task.user_id === user.id ? 'active-user' : ''} ${task.status === 'completed' ? 'completed' : (task.is_overdue ? 'overdue' : 'pending')}`}>
                    <div>
                      <p className="other-task-user">
                        {task.user_name}
                        {task.user_id === user.id && <span className="user-badge">{t('common.you')}</span>}
                        {task.type === 'monthly' && <span className="monthly-badge ml-2">{t('common.monthly')}</span>}
                        {task.is_overdue ? <span className="overdue-badge ml-2">{overdueLabel(task)}</span> : null}
                      </p>
                      <p className="other-task-title">{taskTitle(task)} <span className="other-task-prio">({task.type === 'monthly' ? t('common.monthlyTask') : t('common.prio', { n: task.current_priority })})</span></p>
                    </div>
                    {task.status === 'completed' ? (
                      <div className="status-icon-completed">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                    ) : (
                      <div className="status-icon-pending">
                        <div className="status-dot" />
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
