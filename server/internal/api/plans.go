package api

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/labstack/echo/v5"
)

const (
	nowSQL    = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
	trialDays = 14
	mb        = 1 << 20

	planSelect = `SELECT id, code, name, monthly_cents, yearly_cents, max_projects, storage_mb, branding FROM plans`
	openSub    = `ended_at IS NULL AND starts_at <= ` + nowSQL + ` AND (ends_at IS NULL OR ends_at > ` + nowSQL + `)`
)

type querier interface {
	QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row
	QueryContext(ctx context.Context, query string, args ...any) (*sql.Rows, error)
	ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error)
}

type plan struct {
	ID           int64  `json:"id"`
	Code         string `json:"code"`
	Name         string `json:"name"`
	MonthlyCents int64  `json:"monthlyCents"`
	YearlyCents  int64  `json:"yearlyCents"`
	MaxProjects  int64  `json:"maxProjects"`
	StorageMB    int64  `json:"storageMb"`
	Branding     bool   `json:"branding"`
}

func (p *plan) scan(row interface{ Scan(...any) error }) error {
	return row.Scan(&p.ID, &p.Code, &p.Name, &p.MonthlyCents, &p.YearlyCents, &p.MaxProjects, &p.StorageMB, &p.Branding)
}

type access struct {
	Plan    *plan   `json:"plan"`
	Kind    string  `json:"kind"`
	Billing *string `json:"billing"`
	EndsAt  *string `json:"endsAt"`
}

func loadAccess(ctx context.Context, q querier, userID int64) (access, error) {
	var (
		a access
		p plan
	)
	err := q.QueryRowContext(ctx,
		`SELECT p.id, p.code, p.name, p.monthly_cents, p.yearly_cents, p.max_projects, p.storage_mb, p.branding, s.kind, s.billing, s.ends_at
		FROM subscriptions s JOIN plans p ON p.id = s.plan_id
		WHERE s.user_id = ? AND `+openSub+` ORDER BY s.id DESC LIMIT 1`, userID).
		Scan(&p.ID, &p.Code, &p.Name, &p.MonthlyCents, &p.YearlyCents, &p.MaxProjects, &p.StorageMB, &p.Branding, &a.Kind, &a.Billing, &a.EndsAt)
	if errors.Is(err, sql.ErrNoRows) {
		return access{Kind: "expired"}, nil
	}
	if err != nil {
		return a, err
	}
	a.Plan = &p
	return a, nil
}

type usage struct {
	Projects     int64 `json:"projects"`
	StorageBytes int64 `json:"storageBytes"`
}

func loadUsage(ctx context.Context, q querier, userID int64) (usage, error) {
	var u usage
	err := q.QueryRowContext(ctx,
		`SELECT
			(SELECT COUNT(*) FROM projects WHERE user_id = ?1 AND archived_at IS NULL AND completed_at IS NULL),
			(SELECT COALESCE(SUM(a.size), 0) FROM attachments a JOIN projects p ON p.id = a.project_id WHERE p.user_id = ?1)
			+ (SELECT COALESCE(SUM(f.size), 0) FROM stage_files f JOIN stages st ON st.id = f.stage_id JOIN projects p ON p.id = st.project_id WHERE p.user_id = ?1)
			+ (SELECT COALESCE(SUM(f.size), 0) FROM delivery_files f JOIN deliveries d ON d.id = f.delivery_id JOIN projects p ON p.id = d.project_id WHERE p.user_id = ?1)`,
		userID).Scan(&u.Projects, &u.StorageBytes)
	return u, err
}

func planRequired(c *echo.Context, message string) error {
	return invalid(c, http.StatusPaymentRequired, fieldErrors{"plan": message})
}

func (s *server) requirePlan(next echo.HandlerFunc) echo.HandlerFunc {
	return func(c *echo.Context) error {
		a, err := loadAccess(c.Request().Context(), s.db, userIDOf(c))
		if err != nil {
			return err
		}
		if a.Plan == nil {
			return planRequired(c, "Seu acesso venceu. Escolha um plano para voltar a editar.")
		}
		return next(c)
	}
}

func (s *server) projectLimit(ctx context.Context, userID int64) (string, error) {
	a, err := loadAccess(ctx, s.db, userID)
	if err != nil || a.Plan == nil || a.Plan.MaxProjects == 0 {
		return "", err
	}
	u, err := loadUsage(ctx, s.db, userID)
	if err != nil || u.Projects < a.Plan.MaxProjects {
		return "", err
	}
	return fmt.Sprintf("O plano %s permite %d projetos ativos. Conclua ou arquive um projeto, ou mude de plano.", a.Plan.Name, a.Plan.MaxProjects), nil
}

func (s *server) storageLimit(ctx context.Context, userID, size int64) (string, error) {
	a, err := loadAccess(ctx, s.db, userID)
	if err != nil || a.Plan == nil {
		return "", err
	}
	u, err := loadUsage(ctx, s.db, userID)
	if err != nil || u.StorageBytes+size <= a.Plan.StorageMB*mb {
		return "", err
	}
	return "O espaço de arquivos do seu plano acabou. Remova arquivos ou mude de plano.", nil
}

func startTrial(ctx context.Context, tx *sql.Tx, userID int64) error {
	_, err := tx.ExecContext(ctx,
		`INSERT INTO subscriptions (user_id, plan_id, kind, source, ends_at)
		VALUES (?, (SELECT id FROM plans WHERE code = 'pro'), 'trial', 'signup', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', ?))`,
		userID, fmt.Sprintf("+%d days", trialDays))
	return err
}

func endOpenSubscriptions(ctx context.Context, tx *sql.Tx, userID int64) error {
	_, err := tx.ExecContext(ctx, `UPDATE subscriptions SET ended_at = `+nowSQL+` WHERE user_id = ? AND `+openSub, userID)
	return err
}

func listPlans(ctx context.Context, q querier) ([]plan, error) {
	rows, err := q.QueryContext(ctx, planSelect+` ORDER BY position`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	plans := []plan{}
	for rows.Next() {
		var p plan
		if err := p.scan(rows); err != nil {
			return nil, err
		}
		plans = append(plans, p)
	}
	return plans, rows.Err()
}

type planRequest struct {
	Plan          string `json:"plan"`
	PlanName      string `json:"planName"`
	Billing       string `json:"billing"`
	PayerName     string `json:"payerName"`
	TaxID         string `json:"taxId"`
	BillingEmail  string `json:"billingEmail"`
	PaymentMethod string `json:"paymentMethod"`
	CreatedAt     string `json:"createdAt"`
}

func loadPlanRequest(ctx context.Context, q querier, userID int64) (*planRequest, error) {
	var r planRequest
	err := q.QueryRowContext(ctx,
		`SELECT p.code, p.name, r.billing, r.payer_name, r.tax_id, r.billing_email, r.payment_method, r.created_at
		FROM plan_requests r JOIN plans p ON p.id = r.plan_id WHERE r.user_id = ?`, userID).
		Scan(&r.Plan, &r.PlanName, &r.Billing, &r.PayerName, &r.TaxID, &r.BillingEmail, &r.PaymentMethod, &r.CreatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &r, nil
}

func (s *server) publicPlans(c *echo.Context) error {
	plans, err := listPlans(c.Request().Context(), s.db)
	if err != nil {
		return err
	}
	return c.JSON(http.StatusOK, map[string]any{"trialDays": trialDays, "plans": plans})
}

func (s *server) getPlan(c *echo.Context) error {
	ctx := c.Request().Context()
	userID := userIDOf(c)
	a, err := loadAccess(ctx, s.db, userID)
	if err != nil {
		return err
	}
	u, err := loadUsage(ctx, s.db, userID)
	if err != nil {
		return err
	}
	plans, err := listPlans(ctx, s.db)
	if err != nil {
		return err
	}
	req, err := loadPlanRequest(ctx, s.db, userID)
	if err != nil {
		return err
	}
	return c.JSON(http.StatusOK, map[string]any{"access": a, "usage": u, "plans": plans, "request": req, "trialDays": trialDays})
}

func validTaxID(digits string) bool {
	weigh := func(d string, weights []int) int {
		sum := 0
		for i, w := range weights {
			sum += int(d[i]-'0') * w
		}
		if r := sum % 11; r >= 2 {
			return 11 - r
		}
		return 0
	}
	if strings.Count(digits, digits[:1]) == len(digits) {
		return false
	}
	switch len(digits) {
	case 11:
		return weigh(digits, []int{10, 9, 8, 7, 6, 5, 4, 3, 2}) == int(digits[9]-'0') &&
			weigh(digits, []int{11, 10, 9, 8, 7, 6, 5, 4, 3, 2}) == int(digits[10]-'0')
	case 14:
		return weigh(digits, []int{5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2}) == int(digits[12]-'0') &&
			weigh(digits, []int{6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2}) == int(digits[13]-'0')
	}
	return false
}

func onlyDigits(s string) string {
	return strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, s)
}

func (s *server) requestPlan(c *echo.Context) error {
	var in planRequest
	if err := c.Bind(&in); err != nil {
		return echo.ErrBadRequest
	}
	in.PayerName = strings.TrimSpace(in.PayerName)
	in.BillingEmail = strings.TrimSpace(in.BillingEmail)
	in.TaxID = onlyDigits(in.TaxID)
	errs := fieldErrors{}
	if in.Billing != "month" && in.Billing != "year" {
		errs["billing"] = "Escolha mensal ou anual."
	}
	if in.PayerName == "" {
		errs["payerName"] = "Informe o nome ou a razão social."
	}
	if !validTaxID(in.TaxID) {
		errs["taxId"] = "Confira o CPF ou CNPJ."
	}
	if !strings.Contains(in.BillingEmail, "@") {
		errs["billingEmail"] = "Confira o e-mail de cobrança."
	}
	if in.PaymentMethod != "pix" && in.PaymentMethod != "boleto" && in.PaymentMethod != "card" {
		errs["paymentMethod"] = "Escolha a forma de pagamento."
	}
	if len(errs) > 0 {
		return invalid(c, http.StatusBadRequest, errs)
	}
	res, err := s.db.ExecContext(c.Request().Context(),
		`INSERT INTO plan_requests (user_id, plan_id, billing, payer_name, tax_id, billing_email, payment_method)
		SELECT ?, id, ?, ?, ?, ?, ? FROM plans WHERE code = ?
		ON CONFLICT (user_id) DO UPDATE SET plan_id = excluded.plan_id, billing = excluded.billing, payer_name = excluded.payer_name,
			tax_id = excluded.tax_id, billing_email = excluded.billing_email, payment_method = excluded.payment_method, created_at = excluded.created_at`,
		userIDOf(c), in.Billing, in.PayerName, in.TaxID, in.BillingEmail, in.PaymentMethod, in.Plan)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return invalid(c, http.StatusBadRequest, fieldErrors{"plan": "Escolha um plano."})
	}
	return c.NoContent(http.StatusNoContent)
}

func (s *server) completeOnboarding(c *echo.Context) error {
	_, err := s.db.ExecContext(c.Request().Context(),
		`UPDATE users SET onboarded_at = `+nowSQL+` WHERE id = ? AND onboarded_at IS NULL`, userIDOf(c))
	if err != nil {
		return err
	}
	return c.NoContent(http.StatusNoContent)
}

func (s *server) redeemCoupon(c *echo.Context) error {
	var in struct {
		Code string `json:"code"`
	}
	if err := c.Bind(&in); err != nil {
		return echo.ErrBadRequest
	}
	code := strings.TrimSpace(in.Code)
	userID := userIDOf(c)
	status, errs := 0, fieldErrors{}
	err := s.inTx(c, func(ctx context.Context, tx *sql.Tx) error {
		var (
			couponID, planID int64
			kind             string
			days             *int64
		)
		err := tx.QueryRowContext(ctx,
			`SELECT c.id, c.plan_id, c.kind, c.days FROM coupons c
			WHERE c.code = ? AND c.disabled_at IS NULL AND (c.expires_at IS NULL OR c.expires_at > `+nowSQL+`)
			AND (c.max_redemptions IS NULL OR c.max_redemptions > (SELECT COUNT(*) FROM subscriptions WHERE coupon_id = c.id))`, code).
			Scan(&couponID, &planID, &kind, &days)
		if errors.Is(err, sql.ErrNoRows) {
			status, errs["code"] = http.StatusBadRequest, "Cupom inválido ou expirado."
			return nil
		}
		if err != nil {
			return err
		}
		var used bool
		if err := tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM subscriptions WHERE user_id = ? AND coupon_id = ?)`, userID, couponID).Scan(&used); err != nil {
			return err
		}
		if used {
			status, errs["code"] = http.StatusConflict, "Você já usou este cupom."
			return nil
		}
		a, err := loadAccess(ctx, tx, userID)
		if err != nil {
			return err
		}
		if a.Kind == "paid" || a.Kind == "comp" {
			status, errs["code"] = http.StatusConflict, "Seu plano atual já está ativo."
			return nil
		}
		if err := endOpenSubscriptions(ctx, tx, userID); err != nil {
			return err
		}
		var ends any
		if days != nil {
			ends = fmt.Sprintf("+%d days", *days)
		}
		_, err = tx.ExecContext(ctx,
			`INSERT INTO subscriptions (user_id, plan_id, kind, source, coupon_id, ends_at)
			VALUES (?1, ?2, ?3, 'coupon', ?4, CASE WHEN ?5 IS NULL THEN NULL ELSE strftime('%Y-%m-%dT%H:%M:%fZ', 'now', ?5) END)`,
			userID, planID, kind, couponID, ends)
		return err
	})
	if err != nil {
		return err
	}
	if status != 0 {
		return invalid(c, status, errs)
	}
	return c.NoContent(http.StatusNoContent)
}

func (s *server) portalBranding(ctx context.Context, projectID int64) (bool, error) {
	var userID int64
	if err := s.db.QueryRowContext(ctx, `SELECT user_id FROM projects WHERE id = ?`, projectID).Scan(&userID); err != nil {
		return false, err
	}
	a, err := loadAccess(ctx, s.db, userID)
	return a.Plan == nil || a.Plan.Branding, err
}
