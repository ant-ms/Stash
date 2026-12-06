package main

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

// fakeDBState configures the in-memory SQL driver used by tests.
type fakeDBState struct {
	mu          sync.RWMutex
	validTokens map[string]bool
	queryErr    error
}

var (
	fakeDriverOnce sync.Once
	fakeDBRegistry sync.Map // dsn -> *fakeDBState
)

type fakeDriver struct{}

func (d *fakeDriver) Open(dsn string) (driver.Conn, error) {
	v, ok := fakeDBRegistry.Load(dsn)
	if !ok {
		return nil, fmt.Errorf("unknown test dsn %q", dsn)
	}
	return &fakeConn{state: v.(*fakeDBState)}, nil
}

type fakeConn struct {
	state *fakeDBState
}

func (c *fakeConn) Prepare(query string) (driver.Stmt, error) {
	return nil, errors.New("prepare not implemented")
}
func (c *fakeConn) Close() error              { return nil }
func (c *fakeConn) Begin() (driver.Tx, error) { return nil, errors.New("tx not implemented") }

func (c *fakeConn) QueryContext(_ context.Context, _ string, args []driver.NamedValue) (driver.Rows, error) {
	c.state.mu.RLock()
	defer c.state.mu.RUnlock()

	if c.state.queryErr != nil {
		return nil, c.state.queryErr
	}
	var token string
	if len(args) > 0 {
		token, _ = args[0].Value.(string)
	}
	return &fakeBoolRows{val: c.state.validTokens[token]}, nil
}

type fakeBoolRows struct {
	val  bool
	done bool
}

func (r *fakeBoolRows) Columns() []string { return []string{"exists"} }
func (r *fakeBoolRows) Close() error      { return nil }
func (r *fakeBoolRows) Next(dest []driver.Value) error {
	if r.done {
		return io.EOF
	}
	r.done = true
	dest[0] = r.val
	return nil
}

func newTestDB(t *testing.T, validTokens []string, queryErr error) *sql.DB {
	t.Helper()
	fakeDriverOnce.Do(func() {
		sql.Register("gatekeeper_fake_pg", &fakeDriver{})
	})

	state := &fakeDBState{
		validTokens: make(map[string]bool, len(validTokens)),
		queryErr:    queryErr,
	}
	for _, tok := range validTokens {
		state.validTokens[tok] = true
	}

	dsn := fmt.Sprintf("test-%s-%d", t.Name(), time.Now().UnixNano())
	fakeDBRegistry.Store(dsn, state)
	t.Cleanup(func() {
		fakeDBRegistry.Delete(dsn)
	})

	db, err := sql.Open("gatekeeper_fake_pg", dsn)
	if err != nil {
		t.Fatalf("sql.Open failed: %v", err)
	}
	t.Cleanup(func() {
		_ = db.Close()
	})
	return db
}

func TestStartsWith(t *testing.T) {
	tests := []struct {
		name   string
		path   string
		prefix string
		want   bool
	}{
		{name: "matching prefix", path: "/_app/chunk.js", prefix: "/_app", want: true},
		{name: "exact match", path: "/signin", prefix: "/signin", want: true},
		{name: "empty prefix", path: "/anything", prefix: "", want: true},
		{name: "prefix longer than path", path: "/a", prefix: "/abc", want: false},
		{name: "non-matching prefix", path: "/api/v1", prefix: "/icons/", want: false},
		{name: "empty path non-empty prefix", path: "", prefix: "/", want: false},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := startsWith(tc.path, tc.prefix); got != tc.want {
				t.Errorf("startsWith(%q, %q) = %v, want %v", tc.path, tc.prefix, got, tc.want)
			}
		})
	}
}

func TestIsValidSession(t *testing.T) {
	t.Run("valid token", func(t *testing.T) {
		db := newTestDB(t, []string{"good-token"}, nil)
		if !isValidSession(db, "good-token") {
			t.Fatal("expected valid token to return true")
		}
	})

	t.Run("invalid token", func(t *testing.T) {
		db := newTestDB(t, []string{"good-token"}, nil)
		if isValidSession(db, "bad-token") {
			t.Fatal("expected invalid token to return false")
		}
	})

	t.Run("database error returns false", func(t *testing.T) {
		db := newTestDB(t, []string{"good-token"}, errors.New("connection lost"))
		if isValidSession(db, "good-token") {
			t.Fatal("expected db error to return false")
		}
	})
}

func TestAuthMiddleware(t *testing.T) {
	nextHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})

	t.Run("public paths bypass auth", func(t *testing.T) {
		db := newTestDB(t, nil, nil)
		handler := newAuthMiddleware(db)(nextHandler)

		publicPaths := []string{
			"/signin",
			"/signin/callback",
			"/manifest.json",
			"/worker.js",
			"/_app/immutable/entry.js",
			"/icons/icon-192.png",
		}
		for _, p := range publicPaths {
			req := httptest.NewRequest(http.MethodGet, p, nil)
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, req)

			if rec.Code != http.StatusOK {
				t.Errorf("path %q: status = %d, want %d", p, rec.Code, http.StatusOK)
			}
		}
	})

	t.Run("missing session redirects with 307", func(t *testing.T) {
		db := newTestDB(t, []string{"valid"}, nil)
		handler := newAuthMiddleware(db)(nextHandler)

		req := httptest.NewRequest(http.MethodGet, "/protected", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusTemporaryRedirect {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusTemporaryRedirect)
		}
		if loc := rec.Header().Get("Location"); loc != "/signin" {
			t.Fatalf("Location = %q, want %q", loc, "/signin")
		}
	})

	t.Run("valid session query parameter", func(t *testing.T) {
		db := newTestDB(t, []string{"valid-q"}, nil)
		handler := newAuthMiddleware(db)(nextHandler)

		req := httptest.NewRequest(http.MethodGet, "/protected?session=valid-q", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
	})

	t.Run("valid session cookie", func(t *testing.T) {
		db := newTestDB(t, []string{"valid-c"}, nil)
		handler := newAuthMiddleware(db)(nextHandler)

		req := httptest.NewRequest(http.MethodGet, "/protected", nil)
		req.AddCookie(&http.Cookie{Name: "session", Value: "valid-c"})
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
	})

	t.Run("invalid session cookie redirects with 302", func(t *testing.T) {
		db := newTestDB(t, []string{"valid-c"}, nil)
		handler := newAuthMiddleware(db)(nextHandler)

		req := httptest.NewRequest(http.MethodGet, "/protected", nil)
		req.AddCookie(&http.Cookie{Name: "session", Value: "wrong"})
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusFound {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusFound)
		}
		if loc := rec.Header().Get("Location"); loc != "/signin" {
			t.Fatalf("Location = %q, want %q", loc, "/signin")
		}
	})

	t.Run("query parameter takes precedence over cookie", func(t *testing.T) {
		db := newTestDB(t, []string{"valid-q"}, nil)
		handler := newAuthMiddleware(db)(nextHandler)

		// Valid query param + invalid cookie -> allowed
		req := httptest.NewRequest(http.MethodGet, "/protected?session=valid-q", nil)
		req.AddCookie(&http.Cookie{Name: "session", Value: "invalid-c"})
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("valid query + invalid cookie: status = %d, want %d", rec.Code, http.StatusOK)
		}

		// Invalid query param + valid cookie -> rejected (302)
		req2 := httptest.NewRequest(http.MethodGet, "/protected?session=invalid-q", nil)
		req2.AddCookie(&http.Cookie{Name: "session", Value: "valid-q"})
		rec2 := httptest.NewRecorder()
		handler.ServeHTTP(rec2, req2)
		if rec2.Code != http.StatusFound {
			t.Fatalf("invalid query + valid cookie: status = %d, want %d", rec2.Code, http.StatusFound)
		}
	})

	t.Run("db error redirects with 302", func(t *testing.T) {
		db := newTestDB(t, []string{"valid"}, errors.New("db down"))
		handler := newAuthMiddleware(db)(nextHandler)

		req := httptest.NewRequest(http.MethodGet, "/protected?session=valid", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusFound {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusFound)
		}
	})
}

func TestNewHandlerInvalidTargetURL(t *testing.T) {
	db := newTestDB(t, nil, nil)
	_, err := newHandler(db, "://invalid-url", t.TempDir(), t.TempDir())
	if err == nil {
		t.Fatal("expected error for invalid proxy target URL, got nil")
	}
}

func TestReverseProxyHandler(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Upstream-Path", r.URL.Path)
		w.Header().Set("X-Upstream-Query", r.URL.RawQuery)
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("proxied-body"))
	}))
	defer upstream.Close()

	db := newTestDB(t, []string{"tok123"}, nil)
	handler, err := newHandler(db, upstream.URL, t.TempDir(), t.TempDir())
	if err != nil {
		t.Fatalf("newHandler failed: %v", err)
	}

	t.Run("authenticated request is proxied", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/api/items?page=2", nil)
		req.AddCookie(&http.Cookie{Name: "session", Value: "tok123"})
		rec := httptest.NewRecorder()

		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if body := rec.Body.String(); body != "proxied-body" {
			t.Fatalf("body = %q, want %q", body, "proxied-body")
		}
		if got := rec.Header().Get("X-Upstream-Path"); got != "/api/items" {
			t.Errorf("X-Upstream-Path = %q, want %q", got, "/api/items")
		}
		if got := rec.Header().Get("X-Upstream-Query"); got != "page=2" {
			t.Errorf("X-Upstream-Query = %q, want %q", got, "page=2")
		}
	})

	t.Run("public path is proxied without auth", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/signin", nil)
		rec := httptest.NewRecorder()

		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if got := rec.Header().Get("X-Upstream-Path"); got != "/signin" {
			t.Errorf("X-Upstream-Path = %q, want %q", got, "/signin")
		}
	})

	t.Run("unauthenticated request is redirected", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/dashboard", nil)
		rec := httptest.NewRecorder()

		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusTemporaryRedirect {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusTemporaryRedirect)
		}
	})
}

func TestMediaAndThumbnailServing(t *testing.T) {
	mediaDir := t.TempDir()
	thumbDir := t.TempDir()
	externalDir := t.TempDir()

	// Create regular media file
	if err := os.WriteFile(filepath.Join(mediaDir, "video.txt"), []byte("media-content"), 0o644); err != nil {
		t.Fatalf("write media file: %v", err)
	}
	// Create symlinked media file pointing outside mediaDir
	externalFile := filepath.Join(externalDir, "linked.txt")
	if err := os.WriteFile(externalFile, []byte("symlink-content"), 0o644); err != nil {
		t.Fatalf("write external file: %v", err)
	}
	if err := os.Symlink(externalFile, filepath.Join(mediaDir, "link.txt")); err != nil {
		t.Fatalf("create symlink: %v", err)
	}
	// Create thumbnail file
	if err := os.WriteFile(filepath.Join(thumbDir, "thumb.jpg"), []byte("thumb-bytes"), 0o644); err != nil {
		t.Fatalf("write thumb file: %v", err)
	}

	db := newTestDB(t, []string{"media-tok"}, nil)
	handler, err := newHandler(db, "http://127.0.0.1:1", mediaDir, thumbDir)
	if err != nil {
		t.Fatalf("newHandler failed: %v", err)
	}

	t.Run("serve regular media file", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/file/video.txt?session=media-tok", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if rec.Body.String() != "media-content" {
			t.Fatalf("body = %q, want %q", rec.Body.String(), "media-content")
		}
	})

	t.Run("serve symlinked media file", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/file/link.txt", nil)
		req.AddCookie(&http.Cookie{Name: "session", Value: "media-tok"})
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if rec.Body.String() != "symlink-content" {
			t.Fatalf("body = %q, want %q", rec.Body.String(), "symlink-content")
		}
	})

	t.Run("missing media file returns 404", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/file/missing.txt?session=media-tok", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusNotFound {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusNotFound)
		}
	})

	t.Run("unauthenticated media request redirects", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/file/video.txt", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusTemporaryRedirect {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusTemporaryRedirect)
		}
	})

	t.Run("serve thumbnail file", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/thumb/thumb.jpg?session=media-tok", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if rec.Body.String() != "thumb-bytes" {
			t.Fatalf("body = %q, want %q", rec.Body.String(), "thumb-bytes")
		}
	})

	t.Run("missing thumbnail returns 404", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/thumb/missing.jpg?session=media-tok", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusNotFound {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusNotFound)
		}
	})

	t.Run("unauthenticated thumbnail request redirects", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/thumb/thumb.jpg", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusTemporaryRedirect {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusTemporaryRedirect)
		}
	})
}

func TestTCPProxyValidationAndUpgradeErrors(t *testing.T) {
	db := newTestDB(t, nil, nil)
	handler, err := newHandler(db, "http://127.0.0.1:1", t.TempDir(), t.TempDir())
	if err != nil {
		t.Fatalf("newHandler failed: %v", err)
	}

	t.Run("malformed tcp paths return 400", func(t *testing.T) {
		for _, p := range []string{"/tcp/", "/tcp/127.0.0.1"} {
			req := httptest.NewRequest(http.MethodGet, p, nil)
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, req)

			if rec.Code != http.StatusBadRequest {
				t.Errorf("path %q: status = %d, want %d", p, rec.Code, http.StatusBadRequest)
			}
		}
	})

	t.Run("non-websocket request fails upgrade", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/tcp/127.0.0.1/9999", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusBadRequest {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusBadRequest)
		}
	})
}

func TestProxyWsToTcpBidirectional(t *testing.T) {
	// Start a local TCP echo/test server speaking the 4-byte LE size + 1-byte opcode + body protocol.
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("net.Listen failed: %v", err)
	}
	defer ln.Close()

	tcpHost, tcpPort, err := net.SplitHostPort(ln.Addr().String())
	if err != nil {
		t.Fatalf("SplitHostPort failed: %v", err)
	}

	serverDone := make(chan error, 1)
	go func() {
		conn, err := ln.Accept()
		if err != nil {
			serverDone <- err
			return
		}
		defer conn.Close()

		readPacket := func() (byte, []byte, error) {
			hdr := make([]byte, 5)
			if _, err := io.ReadFull(conn, hdr); err != nil {
				return 0, nil, err
			}
			size := binary.LittleEndian.Uint32(hdr[0:4])
			opcode := hdr[4]
			bodyLen := size - 1
			var body []byte
			if bodyLen > 0 {
				body = make([]byte, bodyLen)
				if _, err := io.ReadFull(conn, body); err != nil {
					return 0, nil, err
				}
			}
			return opcode, body, nil
		}

		writePacket := func(opcode byte, body []byte) error {
			hdr := make([]byte, 5)
			binary.LittleEndian.PutUint32(hdr[0:4], uint32(len(body)+1))
			hdr[4] = opcode
			_, err := conn.Write(append(hdr, body...))
			return err
		}

		// 1. Expect packet with JSON body (opcode 1)
		op, body, err := readPacket()
		if err != nil {
			serverDone <- fmt.Errorf("read packet 1: %w", err)
			return
		}
		if op != 1 || string(body) != `{"url":"http://example.com"}` {
			serverDone <- fmt.Errorf("packet 1 = (op=%d, body=%q)", op, string(body))
			return
		}

		// 2. Expect packet with null/empty body (opcode 2)
		op, body, err = readPacket()
		if err != nil {
			serverDone <- fmt.Errorf("read packet 2: %w", err)
			return
		}
		if op != 2 || len(body) != 0 {
			serverDone <- fmt.Errorf("packet 2 = (op=%d, body=%q)", op, string(body))
			return
		}

		// 3. Expect packet after invalid JSON was ignored (opcode 3)
		op, body, err = readPacket()
		if err != nil {
			serverDone <- fmt.Errorf("read packet 3: %w", err)
			return
		}
		if op != 3 || len(body) != 0 {
			serverDone <- fmt.Errorf("packet 3 = (op=%d, body=%q)", op, string(body))
			return
		}

		// 4. Send framed response with JSON body (opcode 4)
		if err := writePacket(4, []byte(`{"state":"playing"}`)); err != nil {
			serverDone <- fmt.Errorf("write packet 4: %w", err)
			return
		}

		// 5. Send framed response with empty body (opcode 5)
		if err := writePacket(5, nil); err != nil {
			serverDone <- fmt.Errorf("write packet 5: %w", err)
			return
		}

		serverDone <- nil
	}()

	db := newTestDB(t, nil, nil)
	handler, err := newHandler(db, "http://127.0.0.1:1", t.TempDir(), t.TempDir())
	if err != nil {
		t.Fatalf("newHandler failed: %v", err)
	}

	srv := httptest.NewServer(handler)
	defer srv.Close()

	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/tcp/" + tcpHost + "/" + tcpPort
	wsConn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("websocket dial failed: %v", err)
	}
	defer wsConn.Close()

	// Send packet 1: with JSON body
	if err := wsConn.WriteMessage(websocket.TextMessage, []byte(`{"opcode":1,"body":{"url":"http://example.com"}}`)); err != nil {
		t.Fatalf("write ws 1: %v", err)
	}
	// Send packet 2: with null body
	if err := wsConn.WriteMessage(websocket.TextMessage, []byte(`{"opcode":2,"body":null}`)); err != nil {
		t.Fatalf("write ws 2: %v", err)
	}
	// Send invalid JSON (should be ignored without tearing down the connection)
	if err := wsConn.WriteMessage(websocket.TextMessage, []byte(`not-json`)); err != nil {
		t.Fatalf("write invalid json: %v", err)
	}
	// Send packet 3: omitted body
	if err := wsConn.WriteMessage(websocket.TextMessage, []byte(`{"opcode":3}`)); err != nil {
		t.Fatalf("write ws 3: %v", err)
	}

	// Read response 4: with JSON body
	_ = wsConn.SetReadDeadline(time.Now().Add(3 * time.Second))
	_, raw4, err := wsConn.ReadMessage()
	if err != nil {
		t.Fatalf("read ws 4: %v", err)
	}
	var msg4 ClientMessage
	if err := json.Unmarshal(raw4, &msg4); err != nil {
		t.Fatalf("unmarshal msg 4: %v", err)
	}
	if msg4.Opcode != 4 || string(msg4.Body) != `{"state":"playing"}` {
		t.Fatalf("msg 4 = %+v, want opcode=4 body={\"state\":\"playing\"}", msg4)
	}

	// Read response 5: empty body -> null
	_, raw5, err := wsConn.ReadMessage()
	if err != nil {
		t.Fatalf("read ws 5: %v", err)
	}
	var msg5 ClientMessage
	if err := json.Unmarshal(raw5, &msg5); err != nil {
		t.Fatalf("unmarshal msg 5: %v", err)
	}
	if msg5.Opcode != 5 || string(msg5.Body) != "null" {
		t.Fatalf("msg 5 = %+v, want opcode=5 body=null", msg5)
	}

	if err := <-serverDone; err != nil {
		t.Fatalf("tcp server error: %v", err)
	}
}

func TestProxyWsToTcpDialFailure(t *testing.T) {
	// Bind and immediately close a port so dial fails deterministically.
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("net.Listen failed: %v", err)
	}
	addr := ln.Addr().String()
	_ = ln.Close()

	tcpHost, tcpPort, _ := net.SplitHostPort(addr)

	db := newTestDB(t, nil, nil)
	handler, err := newHandler(db, "http://127.0.0.1:1", t.TempDir(), t.TempDir())
	if err != nil {
		t.Fatalf("newHandler failed: %v", err)
	}

	srv := httptest.NewServer(handler)
	defer srv.Close()

	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/tcp/" + tcpHost + "/" + tcpPort
	wsConn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("websocket dial failed: %v", err)
	}
	defer wsConn.Close()

	_ = wsConn.SetReadDeadline(time.Now().Add(2 * time.Second))
	if _, _, err := wsConn.ReadMessage(); err == nil {
		t.Fatal("expected websocket read error after TCP dial failure")
	}
}
