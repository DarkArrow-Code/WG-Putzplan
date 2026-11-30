import { useState, useEffect } from 'react'
import { CheckCircle2, Clock } from 'lucide-react'
import { useI18n } from '../i18n'

export default function Admin() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const { t, locale, taskTitle } = useI18n()

  useEffect(() => {
    fetch('/api/admin/logs')
      .then(res => res.json())
      .then(data => {
        setLogs(data)
        setLoading(false)
      })
      .catch(err => {
        console.error('Failed to fetch logs', err)
        setLoading(false)
      })
  }, [])

  return (
    <div className="max-w-4xl mx-auto p-6 hidden md:block">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">{t('admin.title')}</h1>
        <p className="text-slate-500 mt-1">{t('admin.subtitle')}</p>
      </header>

      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
        <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
          <Clock className="w-5 h-5 text-blue-600" />
          {t('admin.logTitle')}
        </h2>

        {loading ? (
          <p className="text-slate-500">{t('admin.loading')}</p>
        ) : logs.length === 0 ? (
          <p className="text-slate-500 italic">{t('admin.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="pb-3 font-semibold text-slate-600">{t('admin.colDate')}</th>
                  <th className="pb-3 font-semibold text-slate-600">{t('admin.colRoommate')}</th>
                  <th className="pb-3 font-semibold text-slate-600">{t('admin.colTask')}</th>
                  <th className="pb-3 font-semibold text-slate-600">{t('admin.colStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(log => (
                  <tr key={log.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                    <td className="py-3 text-sm text-slate-600 whitespace-nowrap">
                      {new Date(log.completed_at + 'Z').toLocaleString(locale)}
                    </td>
                    <td className="py-3 font-medium text-slate-800">
                      {log.user_name}
                    </td>
                    <td className="py-3 text-slate-700">
                      {taskTitle(log)}
                    </td>
                    <td className="py-3">
                      <span className="inline-flex items-center gap-1 text-xs font-medium bg-green-100 text-green-700 px-2 py-1 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        {t('common.done')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
