-- Upgrade databases created before owner relationships existed.
CREATE TABLE IF NOT EXISTS academy_owners (
    owner_id text PRIMARY KEY
);

INSERT INTO academy_owners(owner_id)
SELECT owner_id FROM site_accounts
UNION
SELECT owner_id FROM course_edits
UNION
SELECT owner_id FROM site_auth_attempts
ON CONFLICT (owner_id) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'site_accounts'::regclass AND conname = 'site_accounts_owner_fk'
    ) THEN
        ALTER TABLE site_accounts ADD CONSTRAINT site_accounts_owner_fk
            FOREIGN KEY (owner_id) REFERENCES academy_owners(owner_id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'course_edits'::regclass AND conname = 'course_edits_owner_fk'
    ) THEN
        ALTER TABLE course_edits ADD CONSTRAINT course_edits_owner_fk
            FOREIGN KEY (owner_id) REFERENCES academy_owners(owner_id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'site_auth_attempts'::regclass AND conname = 'site_auth_attempts_owner_fk'
    ) THEN
        ALTER TABLE site_auth_attempts ADD CONSTRAINT site_auth_attempts_owner_fk
            FOREIGN KEY (owner_id) REFERENCES academy_owners(owner_id) ON DELETE RESTRICT;
    END IF;
END;
$$;
