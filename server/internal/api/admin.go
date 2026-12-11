package api

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/labstack/echo/v5"
)

func endOfDay(param string) string {
	return `strftime('%Y-%m-%dT%H:%M:%fZ', ` + param + `, '+1 day', '+3 hours')`
}

var couponCode = regexp.MustCompile(`^[A-Z0-9-]{3,32}$`)

func (s *server) isAdmin(ctx context.Context, userID int64) (bool, error) {
	var email string
	err := s.db.QueryRowContext(ctx, `SELECT email FROM users WHERE id = ?`, userID).Scan(&email)
	return slices.ContainsFunc(s.admins, func(a string) bool { return strings.EqualFold(a, email) }), err
}

func (s *server) requireAdmin(next echo.HandlerFunc) echo.HandlerFunc {
	return func(c *echo.Context) error {
		ok, err := s.isAdmin(c.Request().Context(), userIDOf(c))
		if err != nil {
			return err
		}
		if !ok {
			return echo.ErrNotFound
		}
		return next(c)
	}
}

func futureDate(value string) bool {
	d, err := time.Parse(time.DateOnly, value)
	return err == nil && !d.Before(time.Now().UTC().Truncate(24*time.Hour))
}

func (s *server) adminSummary(c *echo.Context) error {
	var sum struct {
		Users         int64 `json:"users"`
		Trials        int64 `json:"trials"`
		TrialsEnding  int64 `json:"trialsEnding"`
		Paid          int64 `json:"paid"`
		Comp          int64 `json:"comp"`
		Expired       int64 `json:"expired"`
		Requests      int64 `json:"requests"`
		MRRCents      int64 `json:"mrrCents"`
		ActiveCoupons int64 `json:"activeCoupons"`
	}
	err := s.db.QueryRowContext(c.Request().Context(),
		`WITH cur AS (
			SELECT s.kind, s.billing, s.ends_at, p.monthly_cents, p.yearly_cents FROM subscriptions s JOIN plans p ON p.id = s.plan_id
			WHERE s.id IN (SELECT MAX(id) FROM subscriptions WHERE `+openSub+` GROUP BY user_id)
		)
		SELECT
			(SELECT COUNT(*) FROM users),
			(SELECT COUNT(*) FROM cur WHERE kind = 'trial'),
			(SELECT COUNT(*) FROM cur WHERE kind = 'trial' AND ends_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+3 days')),
			(SELECT COUNT(*) FROM cur WHERE kind = 'paid'),
			(SELECT COUNT(*) FROM cur WHERE kind = 'comp'),
			(SELECT COUNT(*) FROM users) - (SELECT COUNT(*) FROM cur),
			(SELECT COUNT(*) FROM plan_requests),
			(SELECT COALESCE(SUM(CASE billing WHEN 'year' THEN yearly_cents / 12 ELSE monthly_cents END), 0) FROM cur WHERE kind = 'paid'),
			(SELECT COUNT(*) FROM coupons WHERE disabled_at IS NULL AND (expires_at IS NULL OR expires_at > `+nowSQL+`))`).
		Scan(&sum.Users, &sum.Trials, &sum.TrialsEnding, &sum.Paid, &sum.Comp, &sum.Expired, &sum.Requests, &sum.MRRCents, &sum.ActiveCoupons)
	if err != nil {
		return err
	}
	return c.JSON(http.StatusOK, sum)
}

type adminUser struct {
	ID        int64        `json:"id"`
	Name      string       `json:"name"`
	Email     string       `json:"email"`
	CreatedAt string       `json:"createdAt"`
	Kind      string       `json:"kind"`
	Plan      *string      `json:"plan"`
	Billing   *string      `json:"billing"`
	EndsAt    *string      `json:"endsAt"`
	Projects  int64        `json:"projects"`
	Request   *planRequest `json:"request"`
}

const adminUserSelect = `SELECT u.id, u.name, u.email, u.created_at, COALESCE(s.kind, 'expired'), p.name, s.billing, s.ends_at,
	(SELECT COUNT(*) FROM projects WHERE user_id = u.id AND archived_at IS NULL AND completed_at IS NULL),
	rp.code, rp.name, r.billing, r.created_at
	FROM users u
	LEFT JOIN subscriptions s ON s.id = (SELECT MAX(id) FROM subscriptions WHERE user_id = u.id AND ` + openSub + `)
	LEFT JOIN plans p ON p.id = s.plan_id
	LEFT JOIN plan_requests r ON r.user_id = u.id
	LEFT JOIN plans rp ON rp.id = r.plan_id`

func (u *adminUser) scan(row interface{ Scan(...any) error }) error {
	var reqPlan, reqName, reqBilling, reqAt *string
	if err := row.Scan(&u.ID, &u.Name, &u.Email, &u.CreatedAt, &u.Kind, &u.Plan, &u.Billing, &u.EndsAt, &u.Projects, &reqPlan, &reqName, &reqBilling, &reqAt); err != nil {
		return err
	}
	if reqPlan != nil {
		u.Request = &planRequest{Plan: *reqPlan, PlanName: *reqName, Billing: *reqBilling, CreatedAt: *reqAt}
	}
	return nil
}

func (s *server) adminUsers(c *echo.Context) error {
	q := strings.TrimSpace(c.QueryParam("q"))
	filter := c.QueryParam("status")
	rows, err := s.db.QueryContext(c.Request().Context(), adminUserSelect+`
		WHERE (?1 = '' OR u.name LIKE '%' || ?1 || '%' OR u.email LIKE '%' || ?1 || '%')
		AND (?2 = '' OR (?2 = 'request' AND r.user_id IS NOT NULL) OR COALESCE(s.kind, 'expired') = ?2)
		ORDER BY r.user_id IS NULL, u.id DESC LIMIT 200`, q, filter)
	if err != nil {
		return err
	}
	defer rows.Close()
	users := []adminUser{}
	for rows.Next() {
		var u adminUser
		if err := u.scan(rows); err != nil {
			return err
		}
		users = append(users, u)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	return c.JSON(http.StatusOK, users)
}

type subscriptionRow struct {
	ID        int64   `json:"id"`
	Plan      string  `json:"plan"`
	Kind      string  `json:"kind"`
	Billing   *string `json:"billing"`
	Source    string  `json:"source"`
	Coupon    *string `json:"coupon"`
	GrantedBy *string `json:"grantedBy"`
	Note      string  `json:"note"`
	StartsAt  string  `json:"startsAt"`
	EndsAt    *string `json:"endsAt"`
	EndedAt   *string `json:"endedAt"`
}

func (s *server) adminUser(c *echo.Context) error {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return echo.ErrNotFound
	}
	ctx := c.Request().Context()
	var u adminUser
	err = u.scan(s.db.QueryRowContext(ctx, adminUserSelect+` WHERE u.id = ?`, id))
	if errors.Is(err, sql.ErrNoRows) {
		return echo.ErrNotFound
	}
	if err != nil {
		return err
	}
	usage, err := loadUsage(ctx, s.db, id)
	if err != nil {
		return err
	}
	if u.Request, err = loadPlanRequest(ctx, s.db, id); err != nil {
		return err
	}
	rows, err := s.db.QueryContext(ctx,
		`SELECT s.id, p.name, s.kind, s.billing, s.source, c.code, g.name, s.note, s.starts_at, s.ends_at, s.ended_at
		FROM subscriptions s JOIN plans p ON p.id = s.plan_id
		LEFT JOIN coupons c ON c.id = s.coupon_id LEFT JOIN users g ON g.id = s.granted_by
		WHERE s.user_id = ? ORDER BY s.id DESC`, id)
	if err != nil {
		return err
	}
	defer rows.Close()
	history := []subscriptionRow{}
	for rows.Next() {
		var h subscriptionRow
		if err := rows.Scan(&h.ID, &h.Plan, &h.Kind, &h.Billing, &h.Source, &h.Coupon, &h.GrantedBy, &h.Note, &h.StartsAt, &h.EndsAt, &h.EndedAt); err != nil {
			return err
		}
		history = append(history, h)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	return c.JSON(http.StatusOK, map[string]any{"user": u, "usage": usage, "history": history})
}

func (s *server) adminSetSubscription(c *echo.Context) error {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return echo.ErrNotFound
	}
	var in struct {
		Plan    string  `json:"plan"`
		Kind    string  `json:"kind"`
		Billing *string `json:"billing"`
		EndsOn  *string `json:"endsOn"`
		Note    string  `json:"note"`
	}
	if err := c.Bind(&in); err != nil {
		return echo.ErrBadRequest
	}
	errs := fieldErrors{}
	if !slices.Contains([]string{"trial", "paid", "comp"}, in.Kind) {
		errs["kind"] = "Escolha o tipo de acesso."
	}
	if in.Kind == "paid" && (in.Billing == nil || (*in.Billing != "month" && *in.Billing != "year")) {
		errs["billing"] = "Escolha mensal ou anual."
	}
	if in.Kind != "paid" {
		in.Billing = nil
	}
	if in.EndsOn != nil {
		if !futureDate(*in.EndsOn) {
			errs["endsOn"] = "Informe uma data a partir de hoje."
		}
	} else if in.Kind != "comp" {
		errs["endsOn"] = "Informe até quando vale."
	}
	if len(errs) > 0 {
		return invalid(c, http.StatusBadRequest, errs)
	}
	ctx := c.Request().Context()
	var planID int64
	err = s.db.QueryRowContext(ctx, `SELECT id FROM plans WHERE code = ?`, in.Plan).Scan(&planID)
	if errors.Is(err, sql.ErrNoRows) {
		return invalid(c, http.StatusBadRequest, fieldErrors{"plan": "Escolha um plano."})
	}
	if err != nil {
		return err
	}
	var exists bool
	if err := s.db.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM users WHERE id = ?)`, id).Scan(&exists); err != nil {
		return err
	}
	if !exists {
		return echo.ErrNotFound
	}
	err = s.inTx(c, func(ctx context.Context, tx *sql.Tx) error {
		if err := endOpenSubscriptions(ctx, tx, id); err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO subscriptions (user_id, plan_id, kind, billing, source, granted_by, note, ends_at)
			VALUES (?, ?, ?, ?, 'admin', ?, ?, CASE WHEN ?7 IS NULL THEN NULL ELSE `+endOfDay("?7")+` END)`,
			id, planID, in.Kind, in.Billing, userIDOf(c), strings.TrimSpace(in.Note), in.EndsOn); err != nil {
			return err
		}
		if in.Kind == "trial" {
			return nil
		}
		_, err := tx.ExecContext(ctx, `DELETE FROM plan_requests WHERE user_id = ?`, id)
		return err
	})
	if err != nil {
		return err
	}
	return c.NoContent(http.StatusNoContent)
}

func (s *server) adminEndSubscription(c *echo.Context) error {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		return echo.ErrNotFound
	}
	if err := s.inTx(c, func(ctx context.Context, tx *sql.Tx) error { return endOpenSubscriptions(ctx, tx, id) }); err != nil {
		return err
	}
	return c.NoContent(http.StatusNoContent)
}

type coupon struct {
	ID             int64   `json:"id"`
	Code           string  `json:"code"`
	Plan           string  `json:"plan"`
	Kind           string  `json:"kind"`
	Days           *int64  `json:"days"`
	MaxRedemptions *int64  `json:"maxRedemptions"`
	Redemptions    int64   `json:"redemptions"`
	ExpiresOn      *string `json:"expiresOn"`
	ExpiresAt      *string `json:"expiresAt"`
	Disabled       bool    `json:"disabled"`
	Note           string  `json:"note"`
	CreatedAt      string  `json:"createdAt"`
}

func (s *server) adminCoupons(c *echo.Context) error {
	rows, err := s.db.QueryContext(c.Request().Context(),
		`SELECT c.id, c.code, p.code, c.kind, c.days, c.max_redemptions, (SELECT COUNT(*) FROM subscriptions WHERE coupon_id = c.id),
		c.expires_at, c.disabled_at IS NOT NULL, c.note, c.created_at
		FROM coupons c JOIN plans p ON p.id = c.plan_id ORDER BY c.disabled_at IS NOT NULL, c.id DESC`)
	if err != nil {
		return err
	}
	defer rows.Close()
	coupons := []coupon{}
	for rows.Next() {
		var k coupon
		if err := rows.Scan(&k.ID, &k.Code, &k.Plan, &k.Kind, &k.Days, &k.MaxRedemptions, &k.Redemptions, &k.ExpiresAt, &k.Disabled, &k.Note, &k.CreatedAt); err != nil {
			return err
		}
		coupons = append(coupons, k)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	return c.JSON(http.StatusOK, coupons)
}

func (s *server) adminCreateCoupon(c *echo.Context) error {
	var in coupon
	if err := c.Bind(&in); err != nil {
		return echo.ErrBadRequest
	}
	in.Code = strings.ToUpper(strings.TrimSpace(in.Code))
	errs := fieldErrors{}
	if !couponCode.MatchString(in.Code) {
		errs["code"] = "Use de 3 a 32 letras, números ou hífen."
	}
	if in.Kind != "trial" && in.Kind != "comp" {
		errs["kind"] = "Escolha o tipo de cupom."
	}
	if in.Days != nil && *in.Days <= 0 || in.Days == nil && in.Kind == "trial" {
		errs["days"] = "Informe quantos dias."
	}
	if in.MaxRedemptions != nil && *in.MaxRedemptions <= 0 {
		errs["maxRedemptions"] = "Informe um número positivo."
	}
	if in.ExpiresOn != nil {
		if !futureDate(*in.ExpiresOn) {
			errs["expiresOn"] = "Informe uma data a partir de hoje."
		}
	}
	if len(errs) > 0 {
		return invalid(c, http.StatusBadRequest, errs)
	}
	res, err := s.db.ExecContext(c.Request().Context(),
		`INSERT INTO coupons (code, plan_id, kind, days, max_redemptions, expires_at, note)
		SELECT ?1, id, ?2, ?3, ?4, CASE WHEN ?5 IS NULL THEN NULL ELSE `+endOfDay("?5")+` END, ?6 FROM plans WHERE code = ?7`,
		in.Code, in.Kind, in.Days, in.MaxRedemptions, in.ExpiresOn, strings.TrimSpace(in.Note), in.Plan)
	if isUnique(err) {
		return invalid(c, http.StatusConflict, fieldErrors{"code": "Já existe um cupom com este código."})
	}
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return invalid(c, http.StatusBadRequest, fieldErrors{"plan": "Escolha um plano."})
	}
	return c.NoContent(http.StatusCreated)
}

func (s *server) adminDisableCoupon(c *echo.Context) error {
	res, err := s.db.ExecContext(c.Request().Context(),
		`UPDATE coupons SET disabled_at = `+nowSQL+` WHERE id = ? AND disabled_at IS NULL`, c.Param("id"))
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return echo.ErrNotFound
	}
	return c.NoContent(http.StatusNoContent)
}

func (s *server) adminPlans(c *echo.Context) error {
	plans, err := listPlans(c.Request().Context(), s.db)
	if err != nil {
		return err
	}
	return c.JSON(http.StatusOK, plans)
}

func (s *server) adminPutPlan(c *echo.Context) error {
	var in plan
	if err := c.Bind(&in); err != nil {
		return echo.ErrBadRequest
	}
	in.Name = strings.TrimSpace(in.Name)
	errs := fieldErrors{}
	if in.Name == "" {
		errs["name"] = "Informe o nome."
	}
	if in.MonthlyCents < 0 || in.YearlyCents < 0 {
		errs["price"] = "Preço não pode ser negativo."
	}
	if in.MaxProjects < 0 {
		errs["maxProjects"] = "Use 0 para ilimitado."
	}
	if in.StorageMB <= 0 {
		errs["storageMb"] = "Informe o espaço."
	}
	if len(errs) > 0 {
		return invalid(c, http.StatusBadRequest, errs)
	}
	res, err := s.db.ExecContext(c.Request().Context(),
		`UPDATE plans SET name = ?, monthly_cents = ?, yearly_cents = ?, max_projects = ?, storage_mb = ?, branding = ? WHERE id = ?`,
		in.Name, in.MonthlyCents, in.YearlyCents, in.MaxProjects, in.StorageMB, in.Branding, c.Param("id"))
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return echo.ErrNotFound
	}
	return c.NoContent(http.StatusNoContent)
}
