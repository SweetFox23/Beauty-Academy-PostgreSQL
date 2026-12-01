CREATE TABLE IF NOT EXISTS academy_metadata (
    key text PRIMARY KEY,
    value text NOT NULL
);

CREATE TABLE IF NOT EXISTS academy_owners (
    owner_id text PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS course_edits (
    owner_id text NOT NULL,
    course_id text NOT NULL,
    payload jsonb NOT NULL,
    revision integer NOT NULL CHECK (revision > 0),
    PRIMARY KEY (owner_id, course_id),
    CONSTRAINT course_edits_owner_fk
        FOREIGN KEY (owner_id) REFERENCES academy_owners(owner_id) ON DELETE RESTRICT,
    CONSTRAINT course_payload CHECK (
        jsonb_typeof(payload) = 'object'
        AND coalesce(payload->>'id' = course_id, false)
        AND coalesce(payload->>'status' IN ('draft','published','archived'), false)
        AND coalesce(length(btrim(payload->>'name')) BETWEEN 1 AND 100, false)
        AND coalesce(jsonb_typeof(payload->'lessons') = 'array', false)
        AND coalesce(jsonb_typeof(payload->'modules') = 'array', false)
        AND coalesce(jsonb_typeof(payload->'questions') = 'array', false)
    )
);

CREATE OR REPLACE FUNCTION academy_bump_course_revision()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.payload IS DISTINCT FROM OLD.payload THEN
        NEW.revision := OLD.revision + 1;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academy_track_course_revision ON course_edits;
CREATE TRIGGER academy_track_course_revision
    BEFORE UPDATE OF payload ON course_edits
    FOR EACH ROW EXECUTE FUNCTION academy_bump_course_revision();

CREATE TABLE IF NOT EXISTS site_accounts (
    owner_id text PRIMARY KEY NOT NULL,
    username text NOT NULL,
    display_name text NOT NULL,
    password_hash text NOT NULL,
    password_salt text NOT NULL,
    recovery_hash text NOT NULL,
    password_epoch integer DEFAULT 1 NOT NULL,
    CONSTRAINT site_accounts_owner_fk
        FOREIGN KEY (owner_id) REFERENCES academy_owners(owner_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS site_sessions (
    token_hash text PRIMARY KEY NOT NULL,
    owner_id text NOT NULL REFERENCES site_accounts(owner_id) ON DELETE CASCADE,
    password_epoch integer NOT NULL,
    expires_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS site_sessions_owner ON site_sessions(owner_id, expires_at);

CREATE TABLE IF NOT EXISTS site_auth_attempts (
    owner_id text PRIMARY KEY NOT NULL,
    attempts integer NOT NULL,
    window_until bigint NOT NULL,
    CONSTRAINT site_auth_attempts_owner_fk
        FOREIGN KEY (owner_id) REFERENCES academy_owners(owner_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS site_learning (
    owner_id text PRIMARY KEY NOT NULL REFERENCES site_accounts(owner_id) ON DELETE CASCADE,
    revision integer NOT NULL,
    state jsonb NOT NULL CHECK (jsonb_typeof(state) = 'object')
);

CREATE OR REPLACE VIEW academy_courses AS
SELECT course_id, payload->>'name' AS title, payload->>'category' AS category,
       payload->>'status' AS status, payload->>'weeks' AS duration_weeks,
       jsonb_array_length(payload->'lessons') AS lesson_count, revision, owner_id
FROM course_edits;

CREATE OR REPLACE VIEW academy_lessons AS
SELECT c.course_id, l.item->>'id' AS lesson_id, l.item->>'title' AS title,
       l.item->>'video' AS video_url, l.position AS position, c.owner_id
FROM course_edits AS c
CROSS JOIN LATERAL jsonb_array_elements(c.payload->'lessons')
    WITH ORDINALITY AS l(item, position);

CREATE OR REPLACE VIEW academy_profiles AS
SELECT a.username, a.display_name,
       coalesce(jsonb_array_length(l.state->'favorites'), 0) AS favorites,
       coalesce(jsonb_array_length(l.state->'completed'), 0) AS lessons_completed
FROM site_accounts AS a
LEFT JOIN site_learning AS l ON a.owner_id = l.owner_id;
