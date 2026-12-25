package main

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// Talks to the Keeway API and checks webhooks. Copy it into your project.

type Keeway struct {
	SecretKey string
	BaseURL   string
}

// SessionParams starts a checkout. Amount is text, like "18500.00", never a float.
type SessionParams struct {
	Amount      string `json:"amount"`
	Currency    string `json:"currency"`
	Reference   string `json:"reference"`
	Description string `json:"description,omitempty"`
	SuccessURL  string `json:"success_url,omitempty"`
	CancelURL   string `json:"cancel_url,omitempty"`
}

type Session struct {
	ID           string `json:"id"`
	ClientSecret string `json:"client_secret"`
	Status       string `json:"status"`
}

type Event struct {
	ID   string `json:"id"`
	Type string `json:"type"`
	Data struct {
		Reference string `json:"reference"`
	} `json:"data"`
}

var client = &http.Client{Timeout: 15 * time.Second}

func (k Keeway) CreateSession(ctx context.Context, params SessionParams, idempotencyKey string) (Session, error) {
	body, err := json.Marshal(params)
	if err != nil {
		return Session{}, err
	}
	return k.do(ctx, http.MethodPost, "/v1/checkout/sessions", body, idempotencyKey)
}

func (k Keeway) RetrieveSession(ctx context.Context, id string) (Session, error) {
	return k.do(ctx, http.MethodGet, "/v1/checkout/sessions/"+url.PathEscape(id), nil, "")
}

func (k Keeway) do(ctx context.Context, method, path string, body []byte, idempotencyKey string) (Session, error) {
	var session Session
	req, err := http.NewRequestWithContext(ctx, method, k.BaseURL+path, bytes.NewReader(body))
	if err != nil {
		return session, err
	}
	req.Header.Set("Authorization", "Bearer "+k.SecretKey)
	req.Header.Set("Content-Type", "application/json")
	if idempotencyKey != "" {
		req.Header.Set("Idempotency-Key", idempotencyKey)
	}
	res, err := client.Do(req)
	if err != nil {
		return session, err
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(res.Body)
	if err != nil {
		return session, err
	}
	if res.StatusCode > 299 {
		return session, fmt.Errorf("keeway answered %d: %s", res.StatusCode, raw)
	}
	return session, json.Unmarshal(raw, &session)
}

var ErrBadSignature = errors.New("bad signature")

// VerifyWebhook fails unless Keeway signed this exact body with one of the secrets.
func VerifyWebhook(rawBody []byte, header string, secrets ...string) (Event, error) {
	var event Event
	var stamp string
	var signatures []string
	for part := range strings.SplitSeq(header, ",") {
		name, value, _ := strings.Cut(strings.TrimSpace(part), "=")
		switch name {
		case "t":
			stamp = value
		case "v1":
			signatures = append(signatures, value)
		}
	}
	sent, err := strconv.ParseInt(stamp, 10, 64)
	if err != nil || time.Since(time.Unix(sent, 0)).Abs() > 5*time.Minute {
		return event, ErrBadSignature
	}
	for _, secret := range secrets {
		if secret == "" {
			continue
		}
		mac := hmac.New(sha256.New, []byte(secret))
		mac.Write([]byte(stamp + "."))
		mac.Write(rawBody)
		expected := hex.EncodeToString(mac.Sum(nil))
		for _, signature := range signatures {
			if hmac.Equal([]byte(expected), []byte(signature)) {
				return event, json.Unmarshal(rawBody, &event)
			}
		}
	}
	return event, ErrBadSignature
}
