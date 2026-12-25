package main

import (
	"cmp"
	"crypto/rand"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"os"
	"sync"
)

type product struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Amount   string `json:"amount"`
	Currency string `json:"currency"`
}

// Prices live on the server. Amounts are text, never floats.
var products = []product{
	{"tote", "Ankara tote bag", "18500.00", "NGN"},
	{"mug", "Enamel mug", "12.50", "USD"},
}

type order struct {
	sessionID string
	status    string
}

// shop keeps orders in memory. Use your database here.
type shop struct {
	keeway Keeway
	appURL string
	mu     sync.Mutex
	orders map[string]order
}

func (s *shop) find(reference string) (order, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	o, ok := s.orders[reference]
	return o, ok
}

func (s *shop) markPaid(reference string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	o, ok := s.orders[reference]
	if !ok || o.status == "paid" { // webhooks can repeat
		return
	}
	o.status = "paid"
	s.orders[reference] = o
	log.Printf("Order %s is paid. Ship it.", reference)
}

func answer(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Print(err)
	}
}

func fail(w http.ResponseWriter, status int, message string) {
	answer(w, status, map[string]string{"error": message})
}

func (s *shop) checkout(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ProductID string `json:"productId"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&body); err != nil {
		fail(w, http.StatusBadRequest, "Send JSON with a productId")
		return
	}
	for _, p := range products {
		if p.ID != body.ProductID {
			continue
		}
		reference := "ORD-" + rand.Text()[:12]
		session, err := s.keeway.CreateSession(r.Context(), SessionParams{
			Amount:      p.Amount,
			Currency:    p.Currency,
			Reference:   reference,
			Description: p.Name,
			SuccessURL:  s.appURL + "/?order=" + reference,
			CancelURL:   s.appURL,
		}, reference)
		if err != nil {
			log.Print(err)
			fail(w, http.StatusBadGateway, "Could not reach Keeway. Try again.")
			return
		}
		s.mu.Lock()
		s.orders[reference] = order{sessionID: session.ID, status: "pending"}
		s.mu.Unlock()
		answer(w, http.StatusCreated, map[string]string{"clientSecret": session.ClientSecret, "reference": reference})
		return
	}
	fail(w, http.StatusNotFound, "Unknown product")
}

func (s *shop) orderStatus(w http.ResponseWriter, r *http.Request) {
	reference := r.PathValue("reference")
	o, ok := s.find(reference)
	if !ok {
		fail(w, http.StatusNotFound, "Unknown order")
		return
	}
	// The webhook may still be on its way, so ask Keeway.
	if o.status != "paid" {
		session, err := s.keeway.RetrieveSession(r.Context(), o.sessionID)
		if err != nil {
			log.Print(err)
			fail(w, http.StatusBadGateway, "Could not reach Keeway. Try again.")
			return
		}
		if session.Status == "paid" {
			s.markPaid(reference)
			o.status = "paid"
		}
	}
	answer(w, http.StatusOK, map[string]string{"reference": reference, "status": o.status})
}

func (s *shop) webhook(w http.ResponseWriter, r *http.Request) {
	// The signature covers the raw body, so read all of it first.
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		fail(w, http.StatusBadRequest, "Could not read the body")
		return
	}
	event, err := VerifyWebhook(raw, r.Header.Get("Keeway-Signature"),
		os.Getenv("KEEWAY_WEBHOOK_SECRET"), os.Getenv("KEEWAY_WEBHOOK_SECRET_OLD"))
	if errors.Is(err, ErrBadSignature) {
		fail(w, http.StatusBadRequest, "Bad signature")
		return
	}
	if err != nil {
		fail(w, http.StatusBadRequest, "Bad event")
		return
	}
	if event.Type == "checkout.session.paid" {
		s.markPaid(event.Data.Reference)
	}
	answer(w, http.StatusOK, map[string]bool{"received": true})
}

func main() {
	port := cmp.Or(os.Getenv("PORT"), "4242")
	s := &shop{
		keeway: Keeway{
			SecretKey: os.Getenv("KEEWAY_SECRET_KEY"),
			BaseURL:   cmp.Or(os.Getenv("KEEWAY_API_URL"), "https://api.keeway.io"),
		},
		appURL: cmp.Or(os.Getenv("APP_URL"), "http://localhost:"+port),
		orders: map[string]order{},
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/products", func(w http.ResponseWriter, r *http.Request) {
		answer(w, http.StatusOK, map[string]any{"publishableKey": os.Getenv("KEEWAY_PUBLISHABLE_KEY"), "products": products})
	})
	mux.HandleFunc("POST /api/checkout", s.checkout)
	mux.HandleFunc("GET /api/orders/{reference}", s.orderStatus)
	mux.HandleFunc("POST /webhooks/keeway", s.webhook)
	mux.Handle("GET /", http.FileServer(http.Dir(cmp.Or(os.Getenv("CLIENT_DIR"), "../../clients/html"))))

	log.Printf("Open %s", s.appURL)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
