ALTER TABLE site_accounts ADD COLUMN IF NOT EXISTS academy_id text
    REFERENCES academy_owners(owner_id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX IF NOT EXISTS site_accounts_academy_username
    ON site_accounts (academy_id, username);

UPDATE site_accounts SET academy_id = owner_id WHERE academy_id IS NULL;

ALTER TABLE site_accounts ADD COLUMN IF NOT EXISTS course_editor boolean NOT NULL DEFAULT false;
