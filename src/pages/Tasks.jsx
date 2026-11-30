import { useState, useEffect } from 'react'
import { Plus, Trash2, Edit2, Save, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { authFetch } from '../api'

export default function Tasks() {
  const [tasks, setTasks] = useState([])
  const [isEditing, setIsEditing] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [isAdding, setIsAdding] = useState(false)
  const { t, lang, taskTitle, taskDescription } = useI18n()

  const loadTasks = () => {
    authFetch('/api/tasks')
      .then(res => res.json())
      .then(data => setTasks(data))
  }

  useEffect(() => {
    loadTasks()
  }, [])

  const handleSave = async (id, data) => {
    const url = id ? `/api/tasks/${id}` : '/api/tasks'
    const method = id ? 'PUT' : 'POST'
    
    await authFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    
    setIsEditing(null)
    setIsAdding(false)
    loadTasks()
  }

  const handleDelete = async (id) => {
    if(!confirm(t('tasks.confirmDelete'))) return
    await authFetch(`/api/tasks/${id}`, { method: 'DELETE' })
    loadTasks()
  }

  const startEdit = (task) => {
    setEditForm(task)
    setIsEditing(task.id)
  }

  const TaskForm = ({ initialData, onSave, onCancel }) => {
    const [formData, setFormData] = useState({
      title: '', description: '', type: 'weekly', default_priority: 5,
      ...initialData,
      title_en: initialData?.title_en || '',
      description_en: initialData?.description_en || ''
    })
    
    return (
      <div className="task-form-card">
        <div className="form-grid">
          <div>
            <label className="form-label">{t('tasks.fieldTitle')}</label>
            <input 
              type="text" 
              value={formData.title} 
              onChange={e => setFormData({...formData, title: e.target.value})}
              className="form-input"
              placeholder={t('tasks.titlePlaceholder')}
            />
          </div>
          <div>
            <label className="form-label">{t('tasks.fieldDescription')}</label>
            <textarea 
              value={formData.description} 
              onChange={e => setFormData({...formData, description: e.target.value})}
              className="form-input"
              rows="2"
            />
          </div>
          <div>
            <label className="form-label">{t('tasks.fieldTitleEn')}</label>
            <input
              type="text"
              value={formData.title_en}
              onChange={e => setFormData({...formData, title_en: e.target.value})}
              className="form-input"
              placeholder="e.g. Clean the kitchen"
            />
          </div>
          <div>
            <label className="form-label">{t('tasks.fieldDescriptionEn')}</label>
            <textarea
              value={formData.description_en}
              onChange={e => setFormData({...formData, description_en: e.target.value})}
              className="form-input"
              rows="2"
            />
          </div>
          <div className="form-grid-2">
            <div>
              <label className="form-label">{t('tasks.fieldType')}</label>
              <select 
                value={formData.type} 
                onChange={e => setFormData({...formData, type: e.target.value})}
                className="form-input"
              >
                <option value="weekly">{t('common.weekly')}</option>
                <option value="monthly">{t('common.monthly')}</option>
              </select>
            </div>
            <div>
              <label className="form-label">{t('tasks.fieldPriority')}</label>
              <input 
                type="number" 
                min="1" max="10"
                value={formData.default_priority} 
                onChange={e => setFormData({...formData, default_priority: parseInt(e.target.value)})}
                className="form-input"
              />
            </div>
          </div>
        </div>
        <div className="form-actions">
          <button onClick={onCancel} className="btn-secondary">
            <X className="btn-save-icon" /> {t('common.cancel')}
          </button>
          <button onClick={() => onSave(formData)} className="btn-save">
            <Save className="btn-save-icon" /> {t('common.save')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="tasks-container">
      <div className="tasks-header">
        <div>
          <h1 className="tasks-title">{t('tasks.title')}</h1>
          <p className="tasks-subtitle">{t('tasks.subtitle')}</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="btn-primary"
        >
          <Plus className="btn-icon" /> {t('tasks.new')}
        </button>
      </div>

      {isAdding && (
        <TaskForm onSave={(data) => handleSave(null, data)} onCancel={() => setIsAdding(false)} />
      )}

      <div className="tasks-list">
        {tasks.map(task => (
          isEditing === task.id ? (
            <TaskForm key={task.id} initialData={task} onSave={(data) => handleSave(task.id, data)} onCancel={() => setIsEditing(null)} />
          ) : (
            <div key={task.id} className="task-card group">
              <div>
                <div className="task-card-header">
                  <h3 className="task-card-title">{taskTitle(task)}</h3>
                  <span className="badge-prio">
                    {t('common.prio', { n: task.default_priority })}
                  </span>
                  <span className={task.type === 'weekly' ? 'badge-type-weekly' : 'badge-type-monthly'}>
                    {task.type === 'weekly' ? t('common.weekly') : t('common.monthly')}
                  </span>
                  {task.floor_restriction && (
                    <span className="badge-prio">{t('tasks.bathBadge', { floor: task.floor_restriction })}</span>
                  )}
                  {lang === 'en' && !task.title_en && (
                    <span className="badge-missing-translation">{t('tasks.missingEn')}</span>
                  )}
                </div>
                <p className="task-card-desc">{taskDescription(task)}</p>
              </div>
              <div className="task-card-actions">
                <button onClick={() => startEdit(task)} className="btn-action-edit">
                  <Edit2 className="w-5 h-5" />
                </button>
                <button onClick={() => handleDelete(task.id)} className="btn-action-delete">
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          )
        ))}
      </div>
    </div>
  )
}
