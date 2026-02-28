import { useEffect, useMemo, useState } from "react";
import "./App.css";

const storage = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
  del(key) {
    localStorage.removeItem(key);
  },
};

function Badge({ ok, children }) {
  return <span className={`pill ${ok ? "ok" : "bad"}`}>{children}</span>;
}

function useTheme() {
  const [theme, setTheme] = useState(storage.get("theme", "dark"));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    storage.set("theme", theme);
  }, [theme]);
  return [theme, setTheme];
}

function toCurl({ url, body }) {
  return `curl -X POST '${url}' -H 'Content-Type: application/json' -d '${JSON.stringify(
    body
  )}'`;
}

async function fetchWithRetry(url, init, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const started = performance.now();
      const res = await fetch(url, init);
      const elapsed = Math.round(performance.now() - started);
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        json = { raw: text };
      }
      return { res, json, elapsed };
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, i)));
    }
  }
  throw lastErr;
}

// helper to parse JSON safely
JSON.parseSafe = function (s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

export default function App() {
  const envUrl = useMemo(() => process.env.REACT_APP_API_URL || "", []);
  const [theme, setTheme] = useTheme();

  const savedUrl = storage.get("apiUrl", "");
  const [apiUrl, setApiUrl] = useState(savedUrl || envUrl);
  const [apiUrlDraft, setApiUrlDraft] = useState(apiUrl);

  const [jsonMode, setJsonMode] = useState(storage.get("jsonMode", false));
  const [message, setMessage] = useState("");
  const [jsonBody, setJsonBody] = useState('{"message":"hello from web"}');

  const [response, setResponse] = useState(null);
  const [status, setStatus] = useState("");
  const [latency, setLatency] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [history, setHistory] = useState(storage.get("history", []));
  useEffect(() => storage.set("history", history), [history]);
  useEffect(() => storage.set("jsonMode", jsonMode), [jsonMode]);

  const validUrl = useMemo(() => {
    try {
      if (!apiUrlDraft) return false;
      new URL(apiUrlDraft);
      return true;
    } catch {
      return false;
    }
  }, [apiUrlDraft]);

  const saveApiUrl = () => {
    if (!validUrl) {
      setError("Enter a valid absolute URL");
      return;
    }
    setApiUrl(apiUrlDraft);
    storage.set("apiUrl", apiUrlDraft);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResponse(null);
    setStatus("");
    setLatency(null);

    if (!apiUrl) {
      setError("API URL not set. Put the invoke URL in the box above and Save.");
      return;
    }

    let body;
    if (jsonMode) {
      try {
        body = JSON.parse(jsonBody);
      } catch {
        setError("JSON is invalid. Fix it first.");
        return;
      }
    } else {
      if (!message.trim()) {
        setError("Message is required.");
        return;
      }
      body = { message };
    }

    setIsLoading(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const { res, json, elapsed } = await fetchWithRetry(
        apiUrl,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        },
        3
      );
      setResponse(json);
      setStatus(`${res.status} ${res.statusText || ""}`.trim());
      setLatency(elapsed);
      setHistory((h) => [
        { at: Date.now(), status: res.status, latency: elapsed, body },
        ...h.slice(0, 9),
      ]);
      if (!jsonMode) setMessage("");
    } catch (err) {
      setError(err.name === "AbortError" ? "Request timed out" : String(err));
    } finally {
      clearTimeout(timeout);
      setIsLoading(false);
    }
  };

  const curl = useMemo(() => {
    if (!apiUrl) return "";
    try {
      const body = jsonMode ? JSON.parseSafe(jsonBody) ?? {} : { message };
      return toCurl({ url: apiUrl, body });
    } catch {
      return "";
    }
  }, [apiUrl, jsonMode, jsonBody, message]);

  return (
    <div className="app">
      <header className="header">
        <div className="brand">Event Ingest Demo</div>
        <div className="controls">
          <input
            className={`api-input ${validUrl ? "" : "bad"}`}
            placeholder="https://<api-id>.execute-api.eu-west-2.amazonaws.com/dev"
            value={apiUrlDraft}
            onChange={(e) => setApiUrlDraft(e.target.value)}
          />
          <button className="btn secondary" onClick={saveApiUrl}>
            Save
          </button>
          <button
            className="btn secondary"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
          >
            {theme === "dark" ? "Light" : "Dark"}
          </button>
        </div>
      </header>

      <main className="content">
        <section className="card">
          <h2 className="card-title">Send request</h2>

          <div className="toggle-row">
            <label className="switch">
              <input
                type="checkbox"
                checked={jsonMode}
                onChange={(e) => setJsonMode(e.target.checked)}
              />
              <span className="slider" />
            </label>
            <span>JSON mode</span>
          </div>

          <form onSubmit={handleSubmit} className="form">
            {jsonMode ? (
              <textarea
                className="textarea"
                value={jsonBody}
                onChange={(e) => setJsonBody(e.target.value)}
                spellCheck={false}
              />
            ) : (
              <>
                <label htmlFor="message" className="label">
                  Message
                </label>
                <input
                  id="message"
                  className="input"
                  placeholder="Type something…"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </>
            )}

            <div className="row">
              <button className="btn" type="submit" disabled={isLoading}>
                {isLoading ? <span className="spinner" aria-hidden /> : "Send"}
              </button>

              {curl && (
                <button
                  className="btn secondary"
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(curl);
                  }}
                >
                  Copy as cURL
                </button>
              )}

              <button
                className="btn secondary"
                type="button"
                onClick={() => {
                  setHistory([]);
                  storage.del("history");
                }}
              >
                Clear history
              </button>
            </div>
          </form>

          {error && <div className="alert error">{error}</div>}

          {(status || latency != null) && (
            <div className="status">
              {status && (
                <Badge ok={status.startsWith("2") || status.startsWith("3")}>
                  {status}
                </Badge>
              )}
              {latency != null && <span className="muted">{latency} ms</span>}
            </div>
          )}

          {response && (
            <pre className="output" aria-live="polite">
              {JSON.stringify(response, null, 2)}
            </pre>
          )}
        </section>

        <aside className="side">
          <section className="card">
            <h3 className="card-title">Recent</h3>
            {history.length === 0 ? (
              <div className="muted">No requests yet.</div>
            ) : (
              <ul className="history">
                {history.map((h, i) => (
                  <li key={i} className="history-item">
                    <Badge ok={h.status >= 200 && h.status < 400}>
                      {h.status}
                    </Badge>
                    <span className="msg" title={JSON.stringify(h.body)}>
                      {h.body.message ? h.body.message : "JSON"}
                    </span>
                    <span className="time">{h.latency} ms</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </main>

      <footer className="footer">
        <span className="muted">React app calling API Gateway → Lambda</span>
      </footer>
    </div>
  );
}
