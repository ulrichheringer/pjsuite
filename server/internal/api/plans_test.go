package api_test

import (
	"database/sql"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/labstack/echo/v5"

	"github.com/ulrichheringer/pjsuite/server/internal/api"
	"github.com/ulrichheringer/pjsuite/server/internal/storage"
	"github.com/ulrichheringer/pjsuite/server/internal/store"
)

const adminEmail = "dono@example.com"

func newAdminServer(t *testing.T) (*echo.Echo, *sql.DB, *http.Cookie) {
	t.Helper()
	db, err := store.Open(filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	if err := store.Migrate(t.Context(), db); err != nil {
		t.Fatal(err)
	}
	e := api.New(db, storage.NewMemory(), strings.ToUpper(adminEmail))
	return e, db, signedUpAs(t, e, adminEmail)
}

type planState struct {
	Access struct {
		Plan *struct {
			Code        string
			MaxProjects int
		}
		Kind   string
		EndsAt *string
	}
	Usage struct{ Projects int }
}

func planOf(t *testing.T, e *echo.Echo, cookie *http.Cookie) planState {
	t.Helper()
	rec := get(e, "/api/plan", cookie)
	if rec.Code != http.StatusOK {
		t.Fatalf("plan = %d %s", rec.Code, rec.Body)
	}
	var got planState
	decode(t, rec, &got)
	return got
}

func userID(t *testing.T, db *sql.DB, email string) string {
	t.Helper()
	var id int64
	if err := db.QueryRow(`SELECT id FROM users WHERE email = ?`, email).Scan(&id); err != nil {
		t.Fatal(err)
	}
	return strconv.FormatInt(id, 10)
}

func grant(t *testing.T, e *echo.Echo, admin *http.Cookie, id string, body map[string]any) {
	t.Helper()
	if rec := send(e, http.MethodPost, "/api/admin/users/"+id+"/subscription", body, admin); rec.Code != http.StatusNoContent {
		t.Fatalf("grant = %d %s", rec.Code, rec.Body)
	}
}

func TestSignupStartsProTrial(t *testing.T) {
	e := newServer(t)
	got := planOf(t, e, signedUp(t, e))
	if got.Access.Kind != "trial" || got.Access.Plan == nil || got.Access.Plan.Code != "pro" || got.Access.EndsAt == nil {
		t.Fatalf("access = %+v", got.Access)
	}
	ends, err := time.Parse(time.RFC3339, *got.Access.EndsAt)
	if err != nil || ends.Sub(time.Now()) < 13*24*time.Hour || ends.Sub(time.Now()) > 14*24*time.Hour {
		t.Fatalf("endsAt = %v", *got.Access.EndsAt)
	}
}

func TestExpiredAccountIsReadOnly(t *testing.T) {
	e, db := newServerDB(t)
	a := signedUp(t, e)
	cid := clientID(t, e, a, "Ana")
	if _, err := db.Exec(`UPDATE subscriptions SET ends_at = '2000-01-01T00:00:00.000Z'`); err != nil {
		t.Fatal(err)
	}
	if got := planOf(t, e, a); got.Access.Kind != "expired" || got.Access.Plan != nil {
		t.Fatalf("access = %+v", got.Access)
	}
	rec := send(e, http.MethodPost, "/api/projects", map[string]any{"name": "Ensaio", "clientId": cid}, a)
	if rec.Code != http.StatusPaymentRequired || !strings.Contains(rec.Body.String(), `"plan"`) {
		t.Fatalf("create = %d %s", rec.Code, rec.Body)
	}
	if rec := get(e, "/api/clients", a); rec.Code != http.StatusOK {
		t.Fatalf("list = %d", rec.Code)
	}
	if rec := send(e, http.MethodPut, "/api/profile", map[string]any{"name": "Helena", "contactEmail": "h@example.com", "area": "Design"}, a); rec.Code != http.StatusNoContent && rec.Code != http.StatusOK {
		t.Fatalf("profile = %d %s", rec.Code, rec.Body)
	}
}

func TestSoloLimitsActiveProjects(t *testing.T) {
	e, db, admin := newAdminServer(t)
	a := signedUpAs(t, e, "solo@example.com")
	grant(t, e, admin, userID(t, db, "solo@example.com"), map[string]any{"plan": "solo", "kind": "paid", "billing": "month", "endsOn": time.Now().AddDate(0, 1, 0).Format(time.DateOnly)})
	cid := clientID(t, e, a, "Ana")
	var first string
	for i := range 5 {
		path := createdProject(t, e, a, map[string]any{"name": "P" + strconv.Itoa(i), "clientId": cid})
		if i == 0 {
			first = path
		}
	}
	rec := send(e, http.MethodPost, "/api/projects", map[string]any{"name": "P6", "clientId": cid}, a)
	if rec.Code != http.StatusPaymentRequired {
		t.Fatalf("6th = %d %s", rec.Code, rec.Body)
	}
	if rec := post(e, first+"/archive", nil, a); rec.Code != http.StatusNoContent && rec.Code != http.StatusOK {
		t.Fatalf("archive = %d %s", rec.Code, rec.Body)
	}
	createdProject(t, e, a, map[string]any{"name": "P6", "clientId": cid})
}

func TestStorageLimit(t *testing.T) {
	e, db := newServerDB(t)
	a := signedUp(t, e)
	path := createdProject(t, e, a, map[string]any{"name": "Ensaio", "clientId": clientID(t, e, a, "Ana")})
	if _, err := db.Exec(`UPDATE plans SET storage_mb = 1`); err != nil {
		t.Fatal(err)
	}
	pdf := append([]byte("%PDF-1.7\n"), make([]byte, 700<<10)...)
	if rec := upload(e, path, "file", "a.pdf", pdf, a); rec.Code != http.StatusCreated {
		t.Fatalf("first = %d %s", rec.Code, rec.Body)
	}
	if rec := upload(e, path, "file", "b.pdf", pdf, a); rec.Code != http.StatusPaymentRequired {
		t.Fatalf("second = %d %s", rec.Code, rec.Body)
	}
}

func TestAdminRoutesRequireAdmin(t *testing.T) {
	e, _, admin := newAdminServer(t)
	user := signedUpAs(t, e, "cliente@example.com")
	if rec := get(e, "/api/admin/summary", user); rec.Code != http.StatusNotFound {
		t.Fatalf("user = %d", rec.Code)
	}
	if rec := get(e, "/api/admin/summary", admin); rec.Code != http.StatusOK {
		t.Fatalf("admin = %d", rec.Code)
	}
	var me struct{ Admin bool }
	decode(t, get(e, "/api/me", admin), &me)
	if !me.Admin {
		t.Fatal("admin flag missing in /me")
	}
}

func TestAdminGrantsCompForever(t *testing.T) {
	e, db, admin := newAdminServer(t)
	a := signedUpAs(t, e, "amiga@example.com")
	id := userID(t, db, "amiga@example.com")
	if rec := send(e, http.MethodPost, "/api/admin/users/"+id+"/subscription", map[string]any{"plan": "pro", "kind": "trial"}, admin); rec.Code != http.StatusBadRequest {
		t.Fatalf("trial without date = %d", rec.Code)
	}
	grant(t, e, admin, id, map[string]any{"plan": "pro", "kind": "comp", "note": "parceira"})
	if got := planOf(t, e, a); got.Access.Kind != "comp" || got.Access.EndsAt != nil || got.Access.Plan.Code != "pro" {
		t.Fatalf("access = %+v", got.Access)
	}
	var detail struct {
		History []struct {
			Kind      string
			GrantedBy *string
			EndedAt   *string
		}
	}
	decode(t, get(e, "/api/admin/users/"+id, admin), &detail)
	if len(detail.History) != 2 || detail.History[0].Kind != "comp" || detail.History[0].GrantedBy == nil || detail.History[1].EndedAt == nil {
		t.Fatalf("history = %+v", detail.History)
	}
	if rec := post(e, "/api/admin/users/"+id+"/subscription/end", nil, admin); rec.Code != http.StatusNoContent {
		t.Fatalf("end = %d", rec.Code)
	}
	if got := planOf(t, e, a); got.Access.Kind != "expired" {
		t.Fatalf("after end = %+v", got.Access)
	}
}

func TestCouponRedemption(t *testing.T) {
	e, db, admin := newAdminServer(t)
	rec := post(e, "/api/admin/coupons", map[string]any{"code": "lancamento", "plan": "solo", "kind": "trial", "days": 30, "maxRedemptions": 1}, admin)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create = %d %s", rec.Code, rec.Body)
	}
	if rec := post(e, "/api/admin/coupons", map[string]any{"code": "LANCAMENTO", "plan": "solo", "kind": "trial", "days": 30}, admin); rec.Code != http.StatusConflict {
		t.Fatalf("duplicate = %d", rec.Code)
	}
	a := signedUpAs(t, e, "a@example.com")
	if rec := post(e, "/api/plan/redeem", map[string]any{"code": " Lancamento "}, a); rec.Code != http.StatusNoContent {
		t.Fatalf("redeem = %d %s", rec.Code, rec.Body)
	}
	got := planOf(t, e, a)
	ends, _ := time.Parse(time.RFC3339, *got.Access.EndsAt)
	if got.Access.Plan.Code != "solo" || ends.Sub(time.Now()) < 29*24*time.Hour {
		t.Fatalf("access = %+v", got.Access)
	}
	if rec := post(e, "/api/plan/redeem", map[string]any{"code": "LANCAMENTO"}, a); rec.Code != http.StatusBadRequest {
		t.Fatalf("exhausted = %d", rec.Code)
	}
	b := signedUpAs(t, e, "b@example.com")
	if rec := post(e, "/api/plan/redeem", map[string]any{"code": "LANCAMENTO"}, b); rec.Code != http.StatusBadRequest {
		t.Fatalf("max redemptions = %d", rec.Code)
	}
	post(e, "/api/admin/coupons", map[string]any{"code": "AMIGOS", "plan": "pro", "kind": "comp"}, admin)
	grant(t, e, admin, userID(t, db, "b@example.com"), map[string]any{"plan": "pro", "kind": "comp"})
	if rec := post(e, "/api/plan/redeem", map[string]any{"code": "AMIGOS"}, b); rec.Code != http.StatusConflict {
		t.Fatalf("comp user redeem = %d", rec.Code)
	}
}

func TestPlanRequestShowsInAdminAndClearsOnPaid(t *testing.T) {
	e, db, admin := newAdminServer(t)
	a := signedUpAs(t, e, "quero@example.com")
	order := map[string]any{"plan": "pro", "billing": "year", "payerName": "Quero Ltda", "taxId": "123.456.789-00", "billingEmail": "fin@quero.com", "paymentMethod": "pix"}
	if rec := post(e, "/api/plan/request", order, a); rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "taxId") {
		t.Fatalf("invalid CPF = %d %s", rec.Code, rec.Body)
	}
	order["taxId"] = "11.222.333/0001-81"
	if rec := post(e, "/api/plan/request", order, a); rec.Code != http.StatusNoContent {
		t.Fatalf("request = %d %s", rec.Code, rec.Body)
	}
	var detail struct {
		User struct {
			Request struct{ TaxID, PaymentMethod string }
		}
	}
	decode(t, get(e, "/api/admin/users/"+userID(t, db, "quero@example.com"), admin), &detail)
	if detail.User.Request.TaxID != "11222333000181" || detail.User.Request.PaymentMethod != "pix" {
		t.Fatalf("detail request = %+v", detail.User.Request)
	}
	var users []struct {
		Email   string
		Request *struct{ Plan, Billing string }
	}
	decode(t, get(e, "/api/admin/users?status=request", admin), &users)
	if len(users) != 1 || users[0].Request == nil || users[0].Request.Billing != "year" {
		t.Fatalf("users = %+v", users)
	}
	grant(t, e, admin, userID(t, db, "quero@example.com"), map[string]any{"plan": "pro", "kind": "paid", "billing": "year", "endsOn": time.Now().AddDate(1, 0, 0).Format(time.DateOnly)})
	var sum struct{ Paid, Requests, MRRCents int }
	decode(t, get(e, "/api/admin/summary", admin), &sum)
	if sum.Paid != 1 || sum.Requests != 0 || sum.MRRCents != 79000/12 {
		t.Fatalf("summary = %+v", sum)
	}
}

func TestPortalBrandingFollowsPlan(t *testing.T) {
	e, db, admin := newAdminServer(t)
	a := signedUpAs(t, e, "marca@example.com")
	_, share := finalizedShare(t, e, a)
	branding := func() bool {
		var view struct{ Branding bool }
		decode(t, get(e, "/api/portal/"+share.Token), &view)
		return view.Branding
	}
	if branding() {
		t.Fatal("pro trial shows branding")
	}
	grant(t, e, admin, userID(t, db, "marca@example.com"), map[string]any{"plan": "solo", "kind": "comp"})
	if !branding() {
		t.Fatal("solo hides branding")
	}
}

func TestPublicPlansAndOnboarding(t *testing.T) {
	e := newServer(t)
	var pub struct {
		TrialDays int
		Plans     []struct{ Code string }
	}
	decode(t, get(e, "/api/plans"), &pub)
	if pub.TrialDays != 14 || len(pub.Plans) != 2 {
		t.Fatalf("public = %+v", pub)
	}
	a := signedUp(t, e)
	var me struct{ Onboarded bool }
	decode(t, get(e, "/api/me", a), &me)
	if me.Onboarded {
		t.Fatal("new user already onboarded")
	}
	if rec := post(e, "/api/onboarding", nil, a); rec.Code != http.StatusNoContent {
		t.Fatalf("onboarding = %d", rec.Code)
	}
	decode(t, get(e, "/api/me", a), &me)
	if !me.Onboarded {
		t.Fatal("onboarding not saved")
	}
}
