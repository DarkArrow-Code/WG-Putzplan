-- schema.sql
-- Drop tables if they exist
DROP TABLE IF EXISTS admin_sessions;
DROP TABLE IF EXISTS activity_log;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS security_codes;
DROP TABLE IF EXISTS weekly_assignments;
DROP TABLE IF EXISTS absences;
DROP TABLE IF EXISTS task_templates;
DROP TABLE IF EXISTS users;

-- Users table
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    is_setup BOOLEAN DEFAULT 0,
    floor TEXT NOT NULL DEFAULT 'OG1' -- 'OG1' or 'OG2' or 'EG'
);

-- Task Templates
CREATE TABLE task_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    type TEXT NOT NULL DEFAULT 'weekly', -- 'weekly' or 'monthly'
    default_priority INTEGER NOT NULL DEFAULT 5, -- Lower number = higher priority
    floor_restriction TEXT, -- 'OG1', 'OG2', 'EG' or NULL
    title_en TEXT,          -- English title (optional, falls back to title)
    description_en TEXT,    -- English description (optional)
    bath_variant TEXT       -- bathroom tasks of OG1/OG2: 'basic' or 'special'
);

-- Absences
CREATE TABLE absences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    start_date TEXT NOT NULL, -- YYYY-MM-DD format
    end_date TEXT NOT NULL,   -- YYYY-MM-DD format
    FOREIGN KEY(user_id) REFERENCES users(id)
);

-- Weekly Assignments
CREATE TABLE weekly_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    week_start_date TEXT NOT NULL, -- YYYY-MM-DD (Monday of the week)
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'completed'
    completed_at TEXT, -- timestamp when completed
    current_priority INTEGER NOT NULL,
    FOREIGN KEY(task_id) REFERENCES task_templates(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
);

-- Insert initial tasks
-- 1. Floor-specific bathroom tasks (Priority 1)
INSERT INTO task_templates (title, description, type, default_priority, floor_restriction) VALUES
('Bad OG1 (Klo & Waschbecken)', 'Badezimmer im 1. OG putzen (nur Toilette und Waschbecken).', 'weekly', 1, 'OG1'),
('Bad OG1 Spezial (inkl. Dusche & Spiegel)', 'Badezimmer im 1. OG gründlich putzen (Toilette, Waschbecken, Dusche und Spiegel).', 'weekly', 1, 'OG1'),
('Bad OG2 (Klo & Waschbecken)', 'Badezimmer im 2. OG putzen (nur Toilette und Waschbecken).', 'weekly', 1, 'OG2'),
('Bad OG2 Spezial (inkl. Dusche & Spiegel)', 'Badezimmer im 2. OG gründlich putzen (Toilette, Waschbecken, Dusche und Spiegel).', 'weekly', 1, 'OG2');

-- 2. General weekly tasks (Priority 2)
INSERT INTO task_templates (title, description, type, default_priority, floor_restriction) VALUES
('Treppenhaus saugen', 'Treppenhaus komplett saugen (vom Dachgeschoss bis zum Keller).', 'weekly', 2, NULL),
('Küchenoberflächen', 'Arbeitsplatten, Herd und Spüle gründlich wischen und aufräumen.', 'weekly', 2, NULL),
('Bad EG', 'Gästebad im Erdgeschoss putzen (Klo, Waschbecken und Spiegel).', 'weekly', 2, NULL);

-- 3. Monthly tasks (Priority 3)
INSERT INTO task_templates (title, description, type, default_priority, floor_restriction) VALUES
('Kühlschrank ausräumen & wischen', 'Alle Fächer des Kühlschranks leeren, abgelaufene Lebensmittel entsorgen und Fächer auswischen.', 'monthly', 3, NULL),
('Backofen putzen', 'Backofen mit Ofenreiniger einsprühen, einwirken lassen und gründlich säubern.', 'monthly', 3, NULL),
('Abzugshaube putzen', 'Fettfilter der Dunstabzugshaube reinigen/waschen und Gehäuse abwischen.', 'monthly', 3, NULL),
('Treppenhaus wischen', 'Treppenhaus nass wischen (vom Dachgeschoss bis zum Keller).', 'monthly', 3, NULL);

-- Login sessions (token stored as SHA-256 hash only)
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
);

-- Security codes for the shared WG mail account (written by email-worker)
CREATE TABLE IF NOT EXISTS security_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL,
    source TEXT,
    received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Activity log for the admin area (who did what and when)
CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actor TEXT,
    action TEXT NOT NULL,
    details TEXT -- JSON
);
CREATE INDEX IF NOT EXISTS idx_activity_log_created ON activity_log (created_at);

-- Admin logins (token stored as SHA-256 hash only, valid 12 hours)
CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create unique index to prevent duplicate task assignments per week
CREATE UNIQUE INDEX IF NOT EXISTS idx_weekly_assignments_task_week ON weekly_assignments (task_id, week_start_date);

-- Bathroom variants (used by the assignment logic instead of the title)
UPDATE task_templates SET bath_variant = CASE WHEN title LIKE '%Spezial%' THEN 'special' ELSE 'basic' END
WHERE floor_restriction IN ('OG1', 'OG2');

-- English texts for the default tasks
UPDATE task_templates SET title_en = 'Bathroom 1st floor (toilet & sink)', description_en = 'Clean the bathroom on the 1st floor (toilet and sink only).' WHERE title = 'Bad OG1 (Klo & Waschbecken)';
UPDATE task_templates SET title_en = 'Bathroom 1st floor deep clean (incl. shower & mirror)', description_en = 'Thoroughly clean the bathroom on the 1st floor (toilet, sink, shower and mirror).' WHERE title = 'Bad OG1 Spezial (inkl. Dusche & Spiegel)';
UPDATE task_templates SET title_en = 'Bathroom 2nd floor (toilet & sink)', description_en = 'Clean the bathroom on the 2nd floor (toilet and sink only).' WHERE title = 'Bad OG2 (Klo & Waschbecken)';
UPDATE task_templates SET title_en = 'Bathroom 2nd floor deep clean (incl. shower & mirror)', description_en = 'Thoroughly clean the bathroom on the 2nd floor (toilet, sink, shower and mirror).' WHERE title = 'Bad OG2 Spezial (inkl. Dusche & Spiegel)';
UPDATE task_templates SET title_en = 'Vacuum the staircase', description_en = 'Vacuum the whole staircase (from the attic down to the basement).' WHERE title = 'Treppenhaus saugen';
UPDATE task_templates SET title_en = 'Kitchen surfaces', description_en = 'Wipe down and tidy the worktops, stove and sink thoroughly.' WHERE title = 'Küchenoberflächen';
UPDATE task_templates SET title_en = 'Bathroom ground floor', description_en = 'Clean the guest bathroom on the ground floor (toilet, sink and mirror).' WHERE title = 'Bad EG';
UPDATE task_templates SET title_en = 'Empty & wipe the fridge', description_en = 'Empty all fridge compartments, throw out expired food and wipe the compartments.' WHERE title = 'Kühlschrank ausräumen & wischen';
UPDATE task_templates SET title_en = 'Clean the oven', description_en = 'Spray the oven with oven cleaner, let it soak and clean it thoroughly.' WHERE title = 'Backofen putzen';
UPDATE task_templates SET title_en = 'Clean the extractor hood', description_en = 'Clean/wash the grease filters of the extractor hood and wipe the housing.' WHERE title = 'Abzugshaube putzen';
UPDATE task_templates SET title_en = 'Mop the staircase', description_en = 'Mop the staircase (from the attic down to the basement).' WHERE title = 'Treppenhaus wischen';
