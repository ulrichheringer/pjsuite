-- +goose Up
ALTER TABLE users ADD COLUMN onboarded_at TEXT;
UPDATE users SET onboarded_at = created_at;

ALTER TABLE plan_requests ADD COLUMN payer_name TEXT NOT NULL DEFAULT '';
ALTER TABLE plan_requests ADD COLUMN tax_id TEXT NOT NULL DEFAULT '';
ALTER TABLE plan_requests ADD COLUMN billing_email TEXT NOT NULL DEFAULT '';
ALTER TABLE plan_requests ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'pix' CHECK (payment_method IN ('pix', 'boleto', 'card'));

-- +goose Down
ALTER TABLE plan_requests DROP COLUMN payment_method;
ALTER TABLE plan_requests DROP COLUMN billing_email;
ALTER TABLE plan_requests DROP COLUMN tax_id;
ALTER TABLE plan_requests DROP COLUMN payer_name;
ALTER TABLE users DROP COLUMN onboarded_at;
