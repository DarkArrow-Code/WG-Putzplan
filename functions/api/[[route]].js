import { Hono } from 'hono'
import { handle } from 'hono/cloudflare-pages'

const app = new Hono().basePath('/api')

app.onError((err, c) => {
  console.error('Server error:', err)
  return c.json({ error: err.message || 'Server-Fehler', stack: err.stack }, 500)
})

let dbCleaned = false

// English texts for the default tasks from schema.sql (matched by German title, only filled if empty)
const DEFAULT_TASK_TRANSLATIONS = [
  ['Bad OG1 (Klo & Waschbecken)', 'Bathroom 1st floor (toilet & sink)', 'Clean the bathroom on the 1st floor (toilet and sink only).'],
  ['Bad OG1 Spezial (inkl. Dusche & Spiegel)', 'Bathroom 1st floor deep clean (incl. shower & mirror)', 'Thoroughly clean the bathroom on the 1st floor (toilet, sink, shower and mirror).'],
  ['Bad OG2 (Klo & Waschbecken)', 'Bathroom 2nd floor (toilet & sink)', 'Clean the bathroom on the 2nd floor (toilet and sink only).'],
  ['Bad OG2 Spezial (inkl. Dusche & Spiegel)', 'Bathroom 2nd floor deep clean (incl. shower & mirror)', 'Thoroughly clean the bathroom on the 2nd floor (toilet, sink, shower and mirror).'],
  ['Treppenhaus saugen', 'Vacuum the staircase', 'Vacuum the whole staircase (from the attic down to the basement).'],
  ['Küchenoberflächen', 'Kitchen surfaces', 'Wipe down and tidy the worktops, stove and sink thoroughly.'],
  ['Bad EG', 'Bathroom ground floor', 'Clean the guest bathroom on the ground floor (toilet, sink and mirror).'],
  ['Kühlschrank ausräumen & wischen', 'Empty & wipe the fridge', 'Empty all fridge compartments, throw out expired food and wipe the compartments.'],
  ['Backofen putzen', 'Clean the oven', 'Spray the oven with oven cleaner, let it soak and clean it thoroughly.'],
  ['Abzugshaube putzen', 'Clean the extractor hood', 'Clean/wash the grease filters of the extractor hood and wipe the housing.'],
  ['Treppenhaus wischen', 'Mop the staircase', 'Mop the staircase (from the attic down to the basement).']
]

async function cleanAndIndexDatabase(db) {
  if (dbCleaned) return
  try {
    // 1. Delete redundant duplicate entries in weekly_assignments grouped by (task_id, week_start_date, status) keeping only the minimum ID
    await db.prepare(`
      DELETE FROM weekly_assignments
      WHERE id NOT IN (
        SELECT MIN(id)
        FROM weekly_assignments
        GROUP BY task_id, week_start_date, status
      )
    `).run()

    // 2. If there are still duplicates for the same task in the same week (e.g. one completed and one pending), delete the pending one
    await db.prepare(`
      DELETE FROM weekly_assignments
      WHERE status = 'pending'
      AND EXISTS (
        SELECT 1 FROM weekly_assignments a2
        WHERE a2.task_id = weekly_assignments.task_id
        AND a2.week_start_date = weekly_assignments.week_start_date
        AND a2.status = 'completed'
      )
    `).run()

    // 3. Delete any remaining duplicates for safety, keeping only one unique task entry per week
    await db.prepare(`
      DELETE FROM weekly_assignments
      WHERE id NOT IN (
        SELECT MIN(id)
        FROM weekly_assignments
        GROUP BY task_id, week_start_date
      )
    `).run()

    // 4. Create the unique index to prevent future race conditions
    await db.prepare(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_weekly_assignments_task_week 
      ON weekly_assignments (task_id, week_start_date)
    `).run()

    // 5. Add completed_at column if it doesn't exist
    try {
      await db.prepare('ALTER TABLE weekly_assignments ADD COLUMN completed_at TEXT').run()
    } catch (err) {
      // Ignore if column already exists
    }

    // 6. Server-side login sessions (token is only stored as SHA-256 hash)
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
      )
    `).run()

    // 7. Security codes received by mail (filled by the email worker)
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS security_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL,
        source TEXT,
        received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `).run()

    // 8. English task texts and bathroom variant (basic / special)
    for (const col of ['title_en TEXT', 'description_en TEXT', 'bath_variant TEXT']) {
      try {
        await db.prepare(`ALTER TABLE task_templates ADD COLUMN ${col}`).run()
      } catch {
        // column already exists
      }
    }
    await db.prepare(`
      UPDATE task_templates
      SET bath_variant = CASE WHEN title LIKE '%Spezial%' THEN 'special' ELSE 'basic' END
      WHERE bath_variant IS NULL AND floor_restriction IN ('OG1', 'OG2')
    `).run()
    await db.batch(DEFAULT_TASK_TRANSLATIONS.map(([title, titleEn, descriptionEn]) =>
      db.prepare('UPDATE task_templates SET title_en = ?, description_en = ? WHERE title = ? AND title_en IS NULL')
        .bind(titleEn, descriptionEn, title)
    ))

    // 10. Rename "Gartenarbeit" -> "Garten aufräumen" (incl. English title if none was set yet)
    await db.prepare(`
      UPDATE task_templates
      SET title = 'Garten aufräumen',
          title_en = CASE WHEN title_en IS NULL OR title_en = '' THEN 'Tidy up the garden' ELSE title_en END
      WHERE title = 'Gartenarbeit'
    `).run()

    // 9. Activity log (everything that happens) and admin sessions
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS activity_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        actor TEXT,
        action TEXT NOT NULL,
        details TEXT
      )
    `).run()
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_activity_log_created ON activity_log (created_at)').run()
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash TEXT PRIMARY KEY,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `).run()

    dbCleaned = true
  } catch (err) {
    console.error('Failed to clean database or create unique index:', err)
  }
}

// Middleware to verify D1 database binding exists
app.use('*', async (c, next) => {
  if (!c.env || !c.env.DB) {
    return c.json({
      error: 'D1-Datenbankbindung "DB" fehlt!',
      details: 'Bitte stelle sicher, dass du in den Cloudflare Pages-Einstellungen unter "Settings" -> "Functions" -> "D1 database bindings" eine D1-Datenbank mit dem Bindungsnamen "DB" verknüpft hast, und das Projekt danach neu gebaut/deployed hast.'
    }, 500)
  }
  await cleanAndIndexDatabase(c.env.DB)
  await next()
})

// --- Activity tracking ---

// Optional: find out who sends the request (logged-in roommate and/or admin), never blocks
app.use('*', async (c, next) => {
  const header = c.req.header('Authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (token) {
    const session = await c.env.DB.prepare(`
      SELECT s.user_id, u.name FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.created_at > datetime('now', '-90 days')
    `).bind(await sha256(token)).first()
    if (session) c.set('actor', session)
  }
  const adminToken = c.req.header('X-Admin-Token') || ''
  if (adminToken) {
    const adminSession = await c.env.DB.prepare(
      `SELECT token_hash FROM admin_sessions WHERE token_hash = ? AND created_at > datetime('now', '-${ADMIN_SESSION_HOURS} hours')`
    ).bind(await sha256(adminToken)).first()
    if (adminSession) c.set('isAdmin', true)
  }
  await next()
})

// Write an entry to the activity log. Logging must never break the actual request.
async function logActivity(c, action, details = {}, actor) {
  try {
    const who = actor || (c.get('isAdmin') && c.req.path.startsWith('/api/admin') ? 'Admin' : c.get('actor')?.name) || null
    await c.env.DB.prepare('INSERT INTO activity_log (actor, action, details) VALUES (?, ?, ?)')
      .bind(who, action, JSON.stringify(details)).run()
  } catch (err) {
    console.error('Failed to write activity log', err)
  }
}

// Title (de/en), assignee and week of an assignment – for log entries
async function assignmentInfo(db, id) {
  return db.prepare(`
    SELECT a.id, a.user_id, a.task_id, a.week_start_date, a.status, t.title, t.title_en, u.name AS user_name
    FROM weekly_assignments a
    JOIN task_templates t ON a.task_id = t.id
    JOIN users u ON a.user_id = u.id
    WHERE a.id = ?
  `).bind(id).first()
}

const ADMIN_SESSION_HOURS = 12

// Secure SHA-256 hashing using native Web Crypto API
async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message)
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

// --- Sessions ---

async function createSession(db, userId) {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const token = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
  await db.prepare('INSERT INTO sessions (token_hash, user_id) VALUES (?, ?)')
    .bind(await sha256(token), userId).run()
  return token
}

// Only lets requests through that carry a valid login token
async function requireAuth(c, next) {
  const header = c.req.header('Authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return c.json({ error: 'Nicht eingeloggt' }, 401)

  const session = await c.env.DB.prepare(`
    SELECT s.user_id, u.name FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.created_at > datetime('now', '-90 days')
  `).bind(await sha256(token)).first()

  if (!session) return c.json({ error: 'Sitzung abgelaufen, bitte neu einloggen' }, 401)
  c.set('sessionUser', session)
  await next()
}

// --- TOTP (RFC 6238, same as Google/Microsoft Authenticator) ---

function base32Decode(input) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const clean = input.toUpperCase().replace(/[\s=-]/g, '')
  let bits = 0
  let value = 0
  const out = []
  for (const char of clean) {
    const idx = alphabet.indexOf(char)
    if (idx === -1) throw new Error('WG_TOTP_SECRET ist kein gültiger Base32-Schlüssel')
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return new Uint8Array(out)
}

async function generateTotp(secret, timestampMs = Date.now(), period = 30, digits = 6) {
  const counter = Math.floor(timestampMs / 1000 / period)
  const counterBytes = new Uint8Array(8)
  let tmp = counter
  for (let i = 7; i >= 0; i--) {
    counterBytes[i] = tmp & 0xff
    tmp = Math.floor(tmp / 256)
  }

  const key = await crypto.subtle.importKey(
    'raw', base32Decode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']
  )
  const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counterBytes))
  const offset = hmac[hmac.length - 1] & 0x0f
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3]

  const code = String(binary % 10 ** digits).padStart(digits, '0')
  const remaining = period - (Math.floor(timestampMs / 1000) % period)
  return { code, remaining, period }
}

async function ensureFiveUsers(db) {
  const { results: users } = await db.prepare('SELECT * FROM users').all()
  if (users.length < 5) {
    const missing = 5 - users.length
    for (let i = 0; i < missing; i++) {
      let placeholderName = ''
      let floor = 'OG1' // Default to OG1
      for (let j = 1; j <= 5; j++) {
        const name = `Mitbewohner ${j}`
        if (!users.some(u => u.name === name)) {
          placeholderName = name
          // 3 residents in OG1, 2 residents in OG2
          if (j === 4 || j === 5) floor = 'OG2'
          else floor = 'OG1'
          break
        }
      }
      if (!placeholderName) {
        placeholderName = `Mitbewohner ${Date.now()}`
      }
      // Insert placeholder without password
      await db.prepare('INSERT INTO users (name, is_setup, floor) VALUES (?, 0, ?)')
        .bind(placeholderName, floor).run()
      // Push to local array to avoid duplicate name insertion in next iteration of the loop
      users.push({ name: placeholderName, is_setup: 0, floor: floor })
    }
  }
}

app.get('/users', async (c) => {
  await ensureFiveUsers(c.env.DB)
  const { results } = await c.env.DB.prepare('SELECT id, name, is_setup, floor FROM users').all()
  return c.json(results)
})

app.post('/login', async (c) => {
  const { name, password } = await c.req.json()
  
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE name = ?').bind(name).first()
  if (!user) {
    await logActivity(c, 'user.login_failed', { name }, name || '?')
    return c.json({ error: 'User not found' }, 404)
  }

  const hashedPassword = await sha256(password)

  if (!user.is_setup) {
    // First time setup - hash and set password
    await c.env.DB.prepare('UPDATE users SET password_hash = ?, is_setup = 1 WHERE id = ?')
      .bind(hashedPassword, user.id).run()
    
    const token = await createSession(c.env.DB, user.id)
    await logActivity(c, 'user.login', {}, user.name)
    return c.json({ message: 'Password set successfully', token, user: { id: user.id, name: user.name, floor: user.floor } })
  }

  if (user.password_hash !== hashedPassword) {
    await logActivity(c, 'user.login_failed', { name: user.name }, user.name)
    return c.json({ error: 'Ungültiges Passwort' }, 401)
  }

  const token = await createSession(c.env.DB, user.id)
  await logActivity(c, 'user.login', {}, user.name)
  return c.json({ message: 'Login successful', token, user: { id: user.id, name: user.name, floor: user.floor } })
})

// Register a new user (take over a placeholder)
app.post('/register', async (c) => {
  const { name, password, floor } = await c.req.json()
  
  if (!name || !password || !floor) return c.json({ error: 'Name, Passwort und Stockwerk sind erforderlich' }, 400)

  await ensureFiveUsers(c.env.DB)

  let placeholder = null

  // Check if name already exists
  const existingUser = await c.env.DB.prepare('SELECT id, is_setup FROM users WHERE name = ?').bind(name).first()
  if (existingUser) {
    if (existingUser.is_setup) {
      return c.json({ error: 'Dieser Name existiert bereits' }, 400)
    } else {
      // If it exists as an unconfigured placeholder, claim this specific one
      placeholder = existingUser
    }
  }

  if (!placeholder) {
    // Find the first placeholder in the specified floor to take over
    placeholder = await c.env.DB.prepare('SELECT id FROM users WHERE is_setup = 0 AND floor = ?').bind(floor).first()
    
    // Fallback to any placeholder if none in target floor
    if (!placeholder) {
      placeholder = await c.env.DB.prepare('SELECT id FROM users WHERE is_setup = 0').first()
    }
  }

  if (!placeholder) {
    return c.json({ error: 'Die WG ist voll (Maximal 5 Mitbewohner)' }, 400)
  }

  const hashedPassword = await sha256(password)

  // Update placeholder using safe .run() + subsequent .first() SELECT
  await c.env.DB.prepare(
    'UPDATE users SET name = ?, password_hash = ?, is_setup = 1, floor = ? WHERE id = ?'
  ).bind(name, hashedPassword, floor, placeholder.id).run()

  // Overdue tasks from earlier weeks that are still attached to this slot are not passed on
  await c.env.DB.prepare("DELETE FROM weekly_assignments WHERE user_id = ? AND status != 'completed' AND week_start_date < ?")
    .bind(placeholder.id, getMonday(new Date())).run()

  const result = await c.env.DB.prepare('SELECT id, name, floor FROM users WHERE id = ?').bind(placeholder.id).first()

  const token = await createSession(c.env.DB, result.id)
  await logActivity(c, 'user.register', { floor: result.floor }, result.name)
  return c.json({ message: 'Registered successfully', token, user: { id: result.id, name: result.name, floor: result.floor } })
})

app.post('/logout', async (c) => {
  const header = c.req.header('Authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (token) {
    await logActivity(c, 'user.logout')
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run()
  }
  return c.json({ success: true })
})

// --- Mitbewohner entfernen (Auszug / Passwort vergessen) ---
// The user slot is reset to a free placeholder instead of being deleted, so the
// task history keeps working and the next person can register on that slot
// (and takes over any open tasks of the current week).
app.delete('/users/:id', requireAuth, async (c) => {
  const id = Number(c.req.param('id'))
  const db = c.env.DB

  const user = await db.prepare('SELECT id, name, is_setup FROM users WHERE id = ?').bind(id).first()
  if (!user) return c.json({ error: 'Mitbewohner nicht gefunden' }, 404)
  if (!user.is_setup) return c.json({ error: 'Dieser Platz ist bereits frei' }, 400)

  const { results: users } = await db.prepare('SELECT name FROM users').all()
  let placeholderName = ''
  for (let j = 1; j <= 50 && !placeholderName; j++) {
    const name = `Mitbewohner ${j}`
    if (!users.some(u => u.name === name)) placeholderName = name
  }
  if (!placeholderName) placeholderName = `Mitbewohner ${Date.now()}`

  await db.batch([
    db.prepare('UPDATE users SET name = ?, password_hash = NULL, is_setup = 0 WHERE id = ?').bind(placeholderName, id),
    // Overdue tasks from earlier weeks are not passed on to whoever takes the slot next
    db.prepare("DELETE FROM weekly_assignments WHERE user_id = ? AND status != 'completed' AND week_start_date < ?").bind(id, getMonday(new Date())),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM absences WHERE user_id = ?').bind(id)
  ])

  const self = c.get('sessionUser')
  await logActivity(c, 'user.removed', { name: user.name, self: self.user_id === id })
  return c.json({ success: true, removedName: user.name, wasSelf: self.user_id === id })
})

// --- WG-Mail Sicherheitscode (nur für eingeloggte Mitbewohner) ---

const MAIL_CODE_MAX_AGE_MINUTES = 15

app.get('/wg-code', requireAuth, async (c) => {
  let totp = null
  let totpError = null
  if (c.env.WG_TOTP_SECRET) {
    try {
      totp = await generateTotp(c.env.WG_TOTP_SECRET)
    } catch (err) {
      totpError = err.message
    }
  }

  // Housekeeping: codes older than one day are useless
  await c.env.DB.prepare("DELETE FROM security_codes WHERE received_at < datetime('now', '-1 day')").run()

  const mail = await c.env.DB.prepare(`
    SELECT code, source, received_at FROM security_codes
    WHERE received_at > datetime('now', ?)
    ORDER BY received_at DESC, id DESC
    LIMIT 1
  `).bind(`-${MAIL_CODE_MAX_AGE_MINUTES} minutes`).first()

  c.header('Cache-Control', 'no-store')
  return c.json({
    totp,
    totpConfigured: Boolean(c.env.WG_TOTP_SECRET),
    totpError,
    mail: mail || null,
    mailMaxAgeMinutes: MAIL_CODE_MAX_AGE_MINUTES
  })
})

// Get all task templates
app.get('/tasks', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM task_templates ORDER BY type DESC, default_priority ASC').all()
  return c.json(results)
})

// Create a new task template
app.post('/tasks', async (c) => {
  const { title, description, title_en, description_en, type, default_priority, floor_restriction } = await c.req.json()
  
  const insertResult = await c.env.DB.prepare(
    'INSERT INTO task_templates (title, description, title_en, description_en, type, default_priority, floor_restriction) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(title, description || '', title_en || null, description_en || null, type || 'weekly', default_priority || 5, floor_restriction || null).run()

  const result = await c.env.DB.prepare('SELECT * FROM task_templates WHERE id = ?').bind(insertResult.meta.last_row_id).first()
  await logActivity(c, 'task.created', { task: result.title, task_en: result.title_en })

  return c.json(result, 201)
})

// Update a task template
app.put('/tasks/:id', async (c) => {
  const id = c.req.param('id')
  const { title, description, title_en, description_en, type, default_priority, floor_restriction } = await c.req.json()
  
  await c.env.DB.prepare(
    'UPDATE task_templates SET title = ?, description = ?, title_en = ?, description_en = ?, type = ?, default_priority = ?, floor_restriction = ? WHERE id = ?'
  ).bind(title, description, title_en || null, description_en || null, type, default_priority, floor_restriction || null, id).run()

  const result = await c.env.DB.prepare('SELECT * FROM task_templates WHERE id = ?').bind(id).first()
  if (result) await logActivity(c, 'task.updated', { task: result.title, task_en: result.title_en, priority: result.default_priority, type: result.type })

  return c.json(result)
})

// Delete a task template
app.delete('/tasks/:id', async (c) => {
  const id = c.req.param('id')
  const template = await c.env.DB.prepare('SELECT title, title_en FROM task_templates WHERE id = ?').bind(id).first()
  if (template) await logActivity(c, 'task.deleted', { task: template.title, task_en: template.title_en })
  // First delete any weekly assignments referencing this task to avoid foreign key constraints
  await c.env.DB.prepare('DELETE FROM weekly_assignments WHERE task_id = ?').bind(id).run()
  // Then delete the task template
  await c.env.DB.prepare('DELETE FROM task_templates WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

// --- Absences ---

// Get absences for a user
app.get('/absences', async (c) => {
  // Clean up old absences (ended > 14 days ago)
  await c.env.DB.prepare("DELETE FROM absences WHERE date(end_date) < date('now', '-14 days')").run()

  const userId = c.req.query('user_id')
  let results
  
  if (userId) {
    const data = await c.env.DB.prepare(`
      SELECT a.*, u.name as user_name
      FROM absences a
      JOIN users u ON a.user_id = u.id
      WHERE a.user_id = ?
      ORDER BY a.start_date ASC
    `).bind(userId).all()
    results = data.results
  } else {
    const data = await c.env.DB.prepare(`
      SELECT a.*, u.name as user_name
      FROM absences a
      JOIN users u ON a.user_id = u.id
      ORDER BY a.start_date ASC
    `).all()
    results = data.results
  }
  
  return c.json(results)
})

// Create an absence
app.post('/absences', async (c) => {
  const { user_id, start_date, end_date } = await c.req.json()
  
  const insertResult = await c.env.DB.prepare(
    'INSERT INTO absences (user_id, start_date, end_date) VALUES (?, ?, ?)'
  ).bind(user_id, start_date, end_date).run()

  const result = await c.env.DB.prepare(`
    SELECT a.*, u.name as user_name
    FROM absences a
    JOIN users u ON a.user_id = u.id
    WHERE a.id = ?
  `).bind(insertResult.meta.last_row_id).first()
  await logActivity(c, 'absence.created', { name: result?.user_name, from: start_date, to: end_date })

  return c.json(result, 201)
})

// Delete an absence
app.delete('/absences/:id', async (c) => {
  const id = c.req.param('id')
  const abs = await c.env.DB.prepare(`
    SELECT a.start_date, a.end_date, u.name FROM absences a JOIN users u ON u.id = a.user_id WHERE a.id = ?
  `).bind(id).first()
  if (abs) await logActivity(c, 'absence.deleted', { name: abs.name, from: abs.start_date, to: abs.end_date })
  await c.env.DB.prepare('DELETE FROM absences WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

// --- Assignments ---

// A new week starts on Monday at 01:00 German time (Europe/Berlin, summer and winter time).
const WEEK_TIME_ZONE = 'Europe/Berlin'
const WEEK_START_HOUR = 1

// Returns the Monday (YYYY-MM-DD) of the week that is active at the given moment
function getMonday(d) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: WEEK_TIME_ZONE,
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(d)).map(p => [p.type, p.value])
  )
  // German wall-clock time, shifted so that Monday 01:00 becomes Monday 00:00
  const local = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour - WEEK_START_HOUR))
  const day = local.getUTCDay()
  local.setUTCDate(local.getUTCDate() - (day === 0 ? 6 : day - 1))
  return local.toISOString().split('T')[0]
}

// Carry-over: tasks that were not completed stay open for their person and show up
// again every following week (in addition to the new tasks) until they are done.
// Only weeks from this date on count, so old leftovers from before the feature are ignored.
const CARRYOVER_START_WEEK = '2026-11-30'

// Current week + all open tasks from earlier weeks (oldest first)
async function getAssignmentsWithCarryover(db, weekStart) {
  const { results } = await db.prepare(`
    SELECT a.*, t.title, t.description, t.title_en, t.description_en, t.type, u.name as user_name,
           CASE WHEN a.week_start_date < ? THEN 1 ELSE 0 END AS is_overdue
    FROM weekly_assignments a
    JOIN task_templates t ON a.task_id = t.id
    JOIN users u ON a.user_id = u.id
    WHERE a.week_start_date = ?
       OR (a.status != 'completed' AND a.week_start_date < ? AND a.week_start_date >= ? AND u.is_setup = 1)
    ORDER BY is_overdue DESC, a.week_start_date ASC, a.current_priority ASC
  `).bind(weekStart, weekStart, weekStart, CARRYOVER_START_WEEK).all()
  return results
}

const ASSIGNMENT_SELECT = `
  SELECT a.*, t.title, t.description, t.title_en, t.description_en, t.type, u.name as user_name
  FROM weekly_assignments a
  JOIN task_templates t ON a.task_id = t.id
  JOIN users u ON a.user_id = u.id
`

// Distributes the tasks of a week. Returns the number of new assignments.
// excludeTaskIds: tasks that must not be assigned again (e.g. already completed this week)
async function generateWeek(db, weekStart, excludeTaskIds = new Set()) {
  // Only registered roommates get tasks – free placeholder slots must not collect work
  const { results: users } = await db.prepare('SELECT id, name, floor FROM users WHERE is_setup = 1').all();
  const { results: allTasks } = await db.prepare('SELECT * FROM task_templates').all();
  const tasks = allTasks.filter(t => !excludeTaskIds.has(t.id));

  const monday = new Date(weekStart + 'T00:00:00Z');
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const weekEndStr = sunday.toISOString().split('T')[0];

  const { results: absences } = await db.prepare('SELECT * FROM absences WHERE start_date <= ? AND end_date >= ?').bind(weekEndStr, weekStart).all();

  // Absent days per user in this week (several entries are combined, overlaps counted once)
  const absentDays = new Map();
  for (const abs of absences) {
    const days = absentDays.get(abs.user_id) || new Set();
    const from = abs.start_date > weekStart ? abs.start_date : weekStart;
    const to = abs.end_date < weekEndStr ? abs.end_date : weekEndStr;
    for (let d = new Date(from + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= to; d.setUTCDate(d.getUTCDate() + 1)) {
      days.add(d.toISOString().slice(0, 10));
    }
    absentDays.set(abs.user_id, days);
  }

  // Users absent 3 or more days this week are skipped
  const availableUsers = users
    .filter(u => (absentDays.get(u.id)?.size || 0) < 3)
    .sort((a, b) => a.id - b.id);

  const weekNum = Math.floor(monday.getTime() / (7 * 24 * 60 * 60 * 1000));
  const assignedUserIds = new Set();
  const handledTaskIds = new Set();
  let created = 0;

  const addAssignment = async (task, userId) => {
    handledTaskIds.add(task.id);
    try {
      await db.prepare(
        'INSERT INTO weekly_assignments (task_id, user_id, week_start_date, current_priority) VALUES (?, ?, ?, ?)'
      ).bind(task.id, userId, weekStart, task.default_priority).run();
      assignedUserIds.add(userId);
      created++;
    } catch (err) {
      if (err.message && err.message.includes('UNIQUE')) {
        console.log(`Assignment for task ${task.id} already exists for week ${weekStart}. Skipping.`);
      } else {
        throw err;
      }
    }
  };

  // Bathroom tasks of a floor: "basic" (toilet & sink) and "special" (incl. shower & mirror).
  // Identified by floor + bath_variant instead of the (editable / translatable) title.
  const bathTasks = (floor) => {
    const own = tasks.filter(t => t.type === 'weekly' && t.floor_restriction === floor).sort((a, b) => a.id - b.id);
    const special = own.find(t => t.bath_variant === 'special');
    const basic = own.find(t => t.bath_variant !== 'special');
    return { basic: basic || special, special: special || basic, all: own };
  };

  // 1. OG2 bathroom (2 residents): 4-week cycle so both alternate between basic and special
  const og2 = bathTasks('OG2');
  og2.all.forEach(t => handledTaskIds.add(t.id));
  const og2Users = availableUsers.filter(u => u.floor === 'OG2');
  if (og2Users.length > 0 && og2.basic) {
    let selectedUser;
    let task;
    if (og2Users.length >= 2) {
      const cycle = [
        [0, og2.special],
        [1, og2.basic],
        [1, og2.special],
        [0, og2.basic]
      ][weekNum % 4];
      selectedUser = og2Users[cycle[0]];
      task = cycle[1];
    } else {
      // Only one OG2 resident available this week
      selectedUser = og2Users[0];
      task = weekNum % 2 === 0 ? og2.special : og2.basic;
    }
    await addAssignment(task, selectedUser.id);
  }

  // 2. OG1 bathroom (3 residents): rotate the person weekly, special cleaning every 2nd week
  const og1 = bathTasks('OG1');
  og1.all.forEach(t => handledTaskIds.add(t.id));
  const og1Users = availableUsers.filter(u => u.floor === 'OG1');
  if (og1Users.length > 0 && og1.basic) {
    const selectedUser = og1Users[weekNum % og1Users.length];
    const task = weekNum % 2 === 0 ? og1.special : og1.basic;
    await addAssignment(task, selectedUser.id);
  }

  // 3. All other weekly tasks go to the users without bathroom duty, one each.
  //    If there are more tasks than people, the least important ones are dropped this week.
  const remainingUsers = availableUsers.filter(u => !assignedUserIds.has(u.id));
  const generalWeeklyTasks = tasks
    .filter(t => t.type === 'weekly' && !handledTaskIds.has(t.id))
    .sort((a, b) => a.default_priority - b.default_priority || a.id - b.id);

  let chosenTasks = generalWeeklyTasks;
  if (generalWeeklyTasks.length > remainingUsers.length) {
    // Not enough people: keep the more important tasks. Among equally important ones,
    // rotate weekly which ones are dropped, so the same task is not skipped every week.
    const slots = remainingUsers.length;
    const cutPriority = slots > 0 ? generalWeeklyTasks[slots - 1].default_priority : -Infinity;
    const higher = generalWeeklyTasks.filter(t => t.default_priority < cutPriority);
    const tier = generalWeeklyTasks.filter(t => t.default_priority === cutPriority);
    const rotatedTier = tier.map((_, i) => tier[(i + weekNum) % tier.length]);
    chosenTasks = higher.concat(rotatedTier).slice(0, slots);
  }

  for (let i = 0; i < chosenTasks.length; i++) {
    const selectedUser = remainingUsers[(weekNum + i) % remainingUsers.length];
    await addAssignment(chosenTasks[i], selectedUser.id);
  }

  // 4. Monthly tasks: one per week in weeks 1-4 of the month (by the Monday's date).
  //    A running counter rotates both the task and the person evenly across months.
  const dayOfMonth = monday.getUTCDate();
  const weekOfMonth = Math.ceil(dayOfMonth / 7);
  const monthlyTasks = tasks.filter(t => t.type === 'monthly').sort((a, b) => a.id - b.id);

  if (weekOfMonth <= 4 && monthlyTasks.length > 0 && availableUsers.length > 0) {
    const monthIndex = monday.getUTCFullYear() * 12 + monday.getUTCMonth();
    const counter = monthIndex * 4 + (weekOfMonth - 1);
    const task = monthlyTasks[counter % monthlyTasks.length];
    const selectedUser = availableUsers[counter % availableUsers.length];
    await addAssignment(task, selectedUser.id);
  }

  return created;
}

app.post('/assignments/generate', async (c) => {
  await ensureFiveUsers(c.env.DB);
  const db = c.env.DB;
  const weekStart = getMonday(new Date());

  // Already generated -> nothing to do
  const existing = await db.prepare(ASSIGNMENT_SELECT + ' WHERE a.week_start_date = ? ORDER BY a.current_priority ASC').bind(weekStart).all();
  if (existing.results.length > 0) {
    return c.json(existing.results);
  }

  const created = await generateWeek(db, weekStart);
  if (created > 0) await logActivity(c, 'week.generated', { week: weekStart, count: created }, 'System');

  const { results: finalAssignments } = await db.prepare(ASSIGNMENT_SELECT + ' WHERE a.week_start_date = ? ORDER BY a.current_priority ASC').bind(weekStart).all();
  return c.json(finalAssignments, 201);
})

app.get('/assignments', async (c) => {
  const weekStart = getMonday(new Date());
  const results = await getAssignmentsWithCarryover(c.env.DB, weekStart);
  return c.json(results);
})

app.post('/assignments/:id/complete', async (c) => {
  const id = c.req.param('id');
  const info = await assignmentInfo(c.env.DB, id);
  await c.env.DB.prepare("UPDATE weekly_assignments SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?").bind(id).run();
  if (info && info.status !== 'completed') {
    await logActivity(c, 'assignment.completed', { task: info.title, task_en: info.title_en, assignee: info.user_name, week: info.week_start_date });
  }
  return c.json({ success: true });
})

app.post('/assignments/reassign', async (c) => {
  const { user_id } = await c.req.json();
  const weekStart = getMonday(new Date());

  // 1. Find user's current task
  const userTask = await c.env.DB.prepare("SELECT * FROM weekly_assignments WHERE user_id = ? AND week_start_date = ? AND status != 'completed'").bind(user_id, weekStart).first();
  if (!userTask) return c.json({ error: 'No task to reassign' }, 400);

  // 2. Find all other pending tasks this week
  const { results: otherTasks } = await c.env.DB.prepare("SELECT * FROM weekly_assignments WHERE user_id != ? AND week_start_date = ? AND status != 'completed' ORDER BY current_priority DESC").bind(user_id, weekStart).all();
  
  if (otherTasks.length > 0) {
    const lowestPrioTask = otherTasks[0];
    
    // Check if the user's task is MORE important than the lowest prio task
    if (userTask.current_priority <= lowestPrioTask.current_priority) {
      const mine = await assignmentInfo(c.env.DB, userTask.id);
      const dropped = await assignmentInfo(c.env.DB, lowestPrioTask.id);
      await logActivity(c, 'assignment.handed_over', {
        name: mine?.user_name, task: mine?.title, task_en: mine?.title_en,
        to: dropped?.user_name, dropped: dropped?.title, dropped_en: dropped?.title_en
      }, mine?.user_name);
      await c.env.DB.prepare('UPDATE weekly_assignments SET user_id = ? WHERE id = ?').bind(lowestPrioTask.user_id, userTask.id).run();
      await c.env.DB.prepare('DELETE FROM weekly_assignments WHERE id = ?').bind(lowestPrioTask.id).run();
      
      return c.json({ success: true, message: 'Reassigned successfully' });
    }
  }

  // Note: task templates are not changed here. Earlier versions set default_priority = 1
  // permanently, which pulled the task out of the normal weekly rotation for good.
  const mine = await assignmentInfo(c.env.DB, userTask.id);
  await logActivity(c, 'assignment.dropped', { name: mine?.user_name, task: mine?.title, task_en: mine?.title_en }, mine?.user_name);
  await c.env.DB.prepare('DELETE FROM weekly_assignments WHERE id = ?').bind(userTask.id).run();

  return c.json({ success: true, message: 'Task dropped' });
})

// --- Admin area (separate password, set as Cloudflare secret ADMIN_PASSWORD) ---

const ADMIN_MAX_FAILED_LOGINS = 5 // per 15 minutes

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function requireAdmin(c, next) {
  if (!c.get('isAdmin')) return c.json({ error: 'Admin-Anmeldung erforderlich' }, 401)
  await next()
}

app.post('/admin/login', async (c) => {
  if (!c.env.ADMIN_PASSWORD) {
    return c.json({ error: 'Admin-Passwort ist nicht eingerichtet (ADMIN_PASSWORD fehlt)' }, 503)
  }
  const db = c.env.DB
  const failed = await db.prepare(
    "SELECT COUNT(*) AS n FROM activity_log WHERE action = 'admin.login_failed' AND created_at > datetime('now', '-15 minutes')"
  ).first()
  if ((failed?.n || 0) >= ADMIN_MAX_FAILED_LOGINS) {
    return c.json({ error: 'Zu viele Fehlversuche, bitte 15 Minuten warten' }, 429)
  }

  const { password } = await c.req.json().catch(() => ({}))
  const ok = timingSafeEqual(await sha256(String(password || '')), await sha256(c.env.ADMIN_PASSWORD))
  if (!ok) {
    await logActivity(c, 'admin.login_failed', {}, c.get('actor')?.name || '?')
    return c.json({ error: 'Admin-Passwort falsch' }, 401)
  }

  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const token = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
  await db.batch([
    db.prepare(`DELETE FROM admin_sessions WHERE created_at < datetime('now', '-${ADMIN_SESSION_HOURS} hours')`),
    db.prepare('INSERT INTO admin_sessions (token_hash) VALUES (?)').bind(await sha256(token))
  ])
  await logActivity(c, 'admin.login', {}, c.get('actor')?.name ? `Admin (${c.get('actor').name})` : 'Admin')
  return c.json({ token, expiresInHours: ADMIN_SESSION_HOURS })
})

app.use('/admin/*', async (c, next) => {
  if (c.req.path === '/api/admin/login') return next()
  return requireAdmin(c, next)
})

app.post('/admin/logout', async (c) => {
  await logActivity(c, 'admin.logout')
  await c.env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?')
    .bind(await sha256(c.req.header('X-Admin-Token') || '')).run()
  return c.json({ success: true })
})

// Everything the admin page needs at a glance
app.get('/admin/overview', async (c) => {
  const db = c.env.DB
  await ensureFiveUsers(db)
  const weekStart = getMonday(new Date())

  const { results: users } = await db.prepare('SELECT id, name, floor, is_setup FROM users ORDER BY is_setup DESC, id ASC').all()
  const { results: stats } = await db.prepare(`
    SELECT user_id,
           -- open tasks from before the carry-over start are dead leftovers and don't count
           SUM(CASE WHEN status = 'completed' OR week_start_date >= ? THEN 1 ELSE 0 END) AS assigned,
           SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
           SUM(CASE WHEN status != 'completed' AND week_start_date < ? AND week_start_date >= ? THEN 1 ELSE 0 END) AS overdue,
           MAX(completed_at) AS last_completed_at
    FROM weekly_assignments
    GROUP BY user_id
  `).bind(CARRYOVER_START_WEEK, weekStart, CARRYOVER_START_WEEK).all()
  const statsByUser = Object.fromEntries(stats.map(s => [s.user_id, s]))

  // Current week + every open overdue task (also of free slots, so nothing is hidden from the admin)
  const { results: assignments } = await db.prepare(`
    SELECT a.*, t.title, t.description, t.title_en, t.description_en, t.type, u.name as user_name, u.is_setup,
           CASE WHEN a.week_start_date < ? THEN 1 ELSE 0 END AS is_overdue
    FROM weekly_assignments a
    JOIN task_templates t ON a.task_id = t.id
    JOIN users u ON a.user_id = u.id
    WHERE a.week_start_date = ?
       OR (a.status != 'completed' AND a.week_start_date < ? AND a.week_start_date >= ?)
    ORDER BY is_overdue DESC, a.week_start_date ASC, a.current_priority ASC
  `).bind(weekStart, weekStart, weekStart, CARRYOVER_START_WEEK).all()

  const { results: tasks } = await db.prepare('SELECT id, title, title_en, type, default_priority FROM task_templates ORDER BY type DESC, default_priority ASC, id ASC').all()

  return c.json({
    weekStart,
    users: users.map(u => ({
      ...u,
      assigned: statsByUser[u.id]?.assigned || 0,
      completed: statsByUser[u.id]?.completed || 0,
      overdue: statsByUser[u.id]?.overdue || 0,
      last_completed_at: statsByUser[u.id]?.last_completed_at || null
    })),
    assignments,
    tasks
  })
})

// Activity log, newest first. ?before=<id> for paging, ?type=<prefix> to filter (e.g. "assignment")
app.get('/admin/activity', async (c) => {
  const db = c.env.DB
  await db.prepare("DELETE FROM activity_log WHERE created_at < datetime('now', '-365 days')").run()
  const limit = Math.min(Number(c.req.query('limit')) || 100, 500)
  const before = Number(c.req.query('before')) || null
  const type = (c.req.query('type') || '').replace(/[^a-z_.]/g, '')

  let sql = 'SELECT * FROM activity_log WHERE 1 = 1'
  const args = []
  if (before) { sql += ' AND id < ?'; args.push(before) }
  if (type) { sql += ' AND action LIKE ?'; args.push(type + '%') }
  sql += ' ORDER BY id DESC LIMIT ?'
  args.push(limit)

  const { results } = await db.prepare(sql).bind(...args).all()
  return c.json(results.map(r => ({ ...r, details: (() => { try { return JSON.parse(r.details || '{}') } catch { return {} } })() })))
})

// Give an assignment to another roommate
app.post('/admin/assignments/:id/reassign', async (c) => {
  const db = c.env.DB
  const id = Number(c.req.param('id'))
  const { user_id } = await c.req.json()
  const info = await assignmentInfo(db, id)
  const target = await db.prepare('SELECT id, name FROM users WHERE id = ?').bind(user_id).first()
  if (!info || !target) return c.json({ error: 'Aufgabe nicht gefunden' }, 404)

  await db.prepare('UPDATE weekly_assignments SET user_id = ? WHERE id = ?').bind(target.id, id).run()
  await logActivity(c, 'admin.assignment_reassigned', { task: info.title, task_en: info.title_en, from: info.user_name, to: target.name, week: info.week_start_date })
  return c.json({ success: true })
})

// Mark as done / not done
app.post('/admin/assignments/:id/status', async (c) => {
  const db = c.env.DB
  const id = Number(c.req.param('id'))
  const { status } = await c.req.json()
  if (status !== 'completed' && status !== 'pending') return c.json({ error: 'Ungültiger Status' }, 400)
  const info = await assignmentInfo(db, id)
  if (!info) return c.json({ error: 'Aufgabe nicht gefunden' }, 404)

  await db.prepare(status === 'completed'
    ? "UPDATE weekly_assignments SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?"
    : "UPDATE weekly_assignments SET status = 'pending', completed_at = NULL WHERE id = ?"
  ).bind(id).run()
  await logActivity(c, status === 'completed' ? 'admin.assignment_completed' : 'admin.assignment_reopened',
    { task: info.title, task_en: info.title_en, assignee: info.user_name, week: info.week_start_date })
  return c.json({ success: true })
})

app.delete('/admin/assignments/:id', async (c) => {
  const db = c.env.DB
  const id = Number(c.req.param('id'))
  const info = await assignmentInfo(db, id)
  if (!info) return c.json({ error: 'Aufgabe nicht gefunden' }, 404)
  await db.prepare('DELETE FROM weekly_assignments WHERE id = ?').bind(id).run()
  await logActivity(c, 'admin.assignment_deleted', { task: info.title, task_en: info.title_en, assignee: info.user_name, week: info.week_start_date })
  return c.json({ success: true })
})

// Manually add a task for this week
app.post('/admin/assignments', async (c) => {
  const db = c.env.DB
  const { task_id, user_id } = await c.req.json()
  const task = await db.prepare('SELECT * FROM task_templates WHERE id = ?').bind(task_id).first()
  const user = await db.prepare('SELECT id, name FROM users WHERE id = ?').bind(user_id).first()
  if (!task || !user) return c.json({ error: 'Aufgabe nicht gefunden' }, 404)
  const weekStart = getMonday(new Date())
  try {
    await db.prepare('INSERT INTO weekly_assignments (task_id, user_id, week_start_date, current_priority) VALUES (?, ?, ?, ?)')
      .bind(task.id, user.id, weekStart, task.default_priority).run()
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) return c.json({ error: 'Diese Aufgabe ist diese Woche schon verteilt' }, 409)
    throw err
  }
  await logActivity(c, 'admin.assignment_created', { task: task.title, task_en: task.title_en, assignee: user.name, week: weekStart })
  return c.json({ success: true }, 201)
})

// Redistribute the current week: open tasks are removed and distributed again,
// tasks that were already completed this week stay as they are.
app.post('/admin/week/regenerate', async (c) => {
  const db = c.env.DB
  await ensureFiveUsers(db)
  const weekStart = getMonday(new Date())
  const { results: done } = await db.prepare("SELECT task_id FROM weekly_assignments WHERE week_start_date = ? AND status = 'completed'").bind(weekStart).all()
  const removed = await db.prepare("DELETE FROM weekly_assignments WHERE week_start_date = ? AND status != 'completed'").bind(weekStart).run()
  const created = await generateWeek(db, weekStart, new Set(done.map(d => d.task_id)))
  await logActivity(c, 'admin.week_regenerated', { week: weekStart, removed: removed.meta?.changes ?? null, count: created })
  return c.json({ success: true, created })
})

// Reset statistics: deletes all tasks of earlier weeks – completed ones and old open
// leftovers from before the carry-over start. The current week and overdue tasks
// (open since the carry-over start) are not touched.
app.post('/admin/stats/reset', async (c) => {
  const res = await c.env.DB.prepare(`
    DELETE FROM weekly_assignments
    WHERE week_start_date < ? AND (status = 'completed' OR week_start_date < ?)
  `).bind(getMonday(new Date()), CARRYOVER_START_WEEK).run()
  await logActivity(c, 'admin.stats_reset', { count: res.meta?.changes ?? null })
  return c.json({ success: true, deleted: res.meta?.changes ?? null })
})

// Clear the activity log (a single entry about the clearing remains)
app.post('/admin/activity/clear', async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM activity_log').run()
  await logActivity(c, 'admin.activity_cleared', { count: res.meta?.changes ?? null })
  return c.json({ success: true })
})

// Forgive all overdue tasks of one roommate
app.post('/admin/overdue/clear', async (c) => {
  const db = c.env.DB
  const { user_id } = await c.req.json()
  const user = await db.prepare('SELECT id, name FROM users WHERE id = ?').bind(user_id).first()
  if (!user) return c.json({ error: 'Mitbewohner nicht gefunden' }, 404)
  const res = await db.prepare("DELETE FROM weekly_assignments WHERE user_id = ? AND status != 'completed' AND week_start_date < ?")
    .bind(user.id, getMonday(new Date())).run()
  await logActivity(c, 'admin.overdue_cleared', { name: user.name, count: res.meta?.changes ?? null })
  return c.json({ success: true })
})

export const onRequest = handle(app)
