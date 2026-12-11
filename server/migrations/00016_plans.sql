-- +goose Up
CREATE TABLE plans (
    id            INTEGER PRIMARY KEY,
    code          TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    monthly_cents INTEGER NOT NULL CHECK (monthly_cents >= 0),
    yearly_cents  INTEGER NOT NULL CHECK (yearly_cents >= 0),
    max_projects  INTEGER NOT NULL CHECK (max_projects >= 0),
    storage_mb    INTEGER NOT NULL CHECK (storage_mb > 0),
    branding      INTEGER NOT NULL CHECK (branding IN (0, 1)),
    position      INTEGER NOT NULL
) STRICT;

INSERT INTO plans (code, name, monthly_cents, yearly_cents, max_projects, storage_mb, branding, position) VALUES
    ('solo', 'Solo', 3900, 39000, 5, 5120, 1, 1),
    ('pro', 'Pro', 7900, 79000, 0, 51200, 0, 2);

CREATE TABLE coupons (
    id              INTEGER PRIMARY KEY,
    code            TEXT NOT NULL UNIQUE COLLATE NOCASE,
    plan_id         INTEGER NOT NULL REFERENCES plans(id),
    kind            TEXT NOT NULL CHECK (kind IN ('trial', 'comp')),
    days            INTEGER CHECK (days > 0),
    max_redemptions INTEGER CHECK (max_redemptions > 0),
    expires_at      TEXT,
    disabled_at     TEXT,
    note            TEXT NOT NULL DEFAULT '',
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE TABLE subscriptions (
    id          INTEGER PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id     INTEGER NOT NULL REFERENCES plans(id),
    kind        TEXT NOT NULL CHECK (kind IN ('trial', 'paid', 'comp')),
    billing     TEXT CHECK (billing IN ('month', 'year')),
    source      TEXT NOT NULL CHECK (source IN ('signup', 'admin', 'coupon')),
    coupon_id   INTEGER REFERENCES coupons(id),
    granted_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
    note        TEXT NOT NULL DEFAULT '',
    starts_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    ends_at     TEXT,
    ended_at    TEXT,
    CHECK ((kind = 'paid') = (billing IS NOT NULL))
) STRICT;
CREATE INDEX subscriptions_user_id ON subscriptions(user_id);
CREATE UNIQUE INDEX subscriptions_coupon_once ON subscriptions(user_id, coupon_id) WHERE coupon_id IS NOT NULL;

CREATE TABLE plan_requests (
    user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    plan_id    INTEGER NOT NULL REFERENCES plans(id),
    billing    TEXT NOT NULL CHECK (billing IN ('month', 'year')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

INSERT INTO subscriptions (user_id, plan_id, kind, source, ends_at)
SELECT id, (SELECT id FROM plans WHERE code = 'pro'), 'trial', 'signup', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+14 days')
FROM users;

-- +goose Down
DROP TABLE plan_requests;
DROP TABLE subscriptions;
DROP TABLE coupons;
DROP TABLE plans;
