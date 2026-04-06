import React, { useEffect, useMemo, useState } from "react";
import { api, setToken, getToken } from "./api.js";

function money(n) {
  const v = Number(n || 0);
  return v.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

function useAsync(fn, deps) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    let alive = true;
    setState({ loading: true, data: null, error: null });
    fn()
      .then((data) => alive && setState({ loading: false, data, error: null }))
      .catch((error) => alive && setState({ loading: false, data: null, error }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

function Login({ onLoggedIn }) {
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("admin123");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const res = await api.login(email, password);
      setToken(res.token);
      onLoggedIn();
    } catch (e2) {
      setErr(e2.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container">
      <div className="card" style={{ maxWidth: 480, margin: "80px auto" }}>
        <h2>Sign in</h2>
        <div className="muted" style={{ marginBottom: 10 }}>
          Use seeded credentials from the README.
        </div>
        {err ? <div className="err">{err}</div> : null}
        <form onSubmit={submit}>
          <label>Email</label>
          <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          <label>Password</label>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div style={{ marginTop: 14, display: "flex", gap: 10 }}>
            <button className="btn primary" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setEmail("viewer@example.com");
                setPassword("viewer123");
              }}
            >
              Fill viewer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Nav({ user, onLogout }) {
  return (
    <div className="nav">
      <div className="left">
        <strong>Finance Dashboard</strong>
        <span className="pill">{user.role}</span>
        <span className="pill">{user.email}</span>
      </div>
      <button className="btn" onClick={onLogout}>
        Logout
      </button>
    </div>
  );
}

function Dashboard({ canWrite }) {
  const summary = useAsync(() => api.summary(""), []);
  const [refreshKey, setRefreshKey] = useState(0);
  const records = useAsync(() => api.records("?page=1&pageSize=10"), [refreshKey]);

  const [form, setForm] = useState({
    amount: 125.5,
    type: "income",
    category: "Salary",
    date: new Date().toISOString().slice(0, 10),
    notes: "",
  });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function create() {
    setMsg("");
    setErr("");
    try {
      await api.createRecord({
        ...form,
        amount: Number(form.amount),
      });
      setMsg("Record created.");
      setRefreshKey((k) => k + 1);
    } catch (e) {
      setErr(e.message || "Create failed");
    }
  }

  return (
    <div className="container">
      <div style={{ marginBottom: 16 }}>
        {summary.loading ? null : summary.error ? (
          <div className="err">{summary.error.message}</div>
        ) : (
          <div className="grid3">
            <div className="kpi">
              <div className="label">Total income</div>
              <div className="value" style={{ color: "var(--good)" }}>
                {money(summary.data.totals.income)}
              </div>
            </div>
            <div className="kpi">
              <div className="label">Total expenses</div>
              <div className="value" style={{ color: "var(--bad)" }}>
                {money(summary.data.totals.expenses)}
              </div>
            </div>
            <div className="kpi">
              <div className="label">Net balance</div>
              <div className="value">{money(summary.data.totals.net)}</div>
            </div>
          </div>
        )}
      </div>

      <div className="row">
        <div className="card" style={{ flex: "1 1 520px" }}>
          <h3>Recent activity</h3>
          {records.loading ? (
            <div className="muted">Loading…</div>
          ) : records.error ? (
            <div className="err">{records.error.message}</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Category</th>
                  <th>Amount</th>
                  {canWrite ? <th></th> : null}
                </tr>
              </thead>
              <tbody>
                {records.data.records.map((r) => (
                  <tr key={r.id}>
                    <td>{r.date}</td>
                    <td>{r.type}</td>
                    <td>{r.category}</td>
                    <td>{money(r.amount)}</td>
                    {canWrite ? (
                      <td>
                        <button
                          className="btn"
                          onClick={async () => {
                            await api.deleteRecord(r.id);
                            setRefreshKey((k) => k + 1);
                          }}
                        >
                          Delete
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card" style={{ flex: "1 1 360px" }}>
          <h3>Create record</h3>
          <div className="muted" style={{ marginBottom: 8 }}>
            Admin only.
          </div>
          {!canWrite ? <div className="err">You don’t have permission to create records.</div> : null}
          {msg ? <div className="good">{msg}</div> : null}
          {err ? <div className="err">{err}</div> : null}
          <label>Amount</label>
          <input
            className="input"
            value={form.amount}
            onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
            disabled={!canWrite}
          />
          <label>Type</label>
          <select
            className="input"
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
            disabled={!canWrite}
          >
            <option value="income">income</option>
            <option value="expense">expense</option>
          </select>
          <label>Category</label>
          <input
            className="input"
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            disabled={!canWrite}
          />
          <label>Date</label>
          <input
            className="input"
            value={form.date}
            onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
            disabled={!canWrite}
          />
          <label>Notes</label>
          <input
            className="input"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            disabled={!canWrite}
          />
          <div style={{ marginTop: 14 }}>
            <button className="btn primary" onClick={create} disabled={!canWrite}>
              Create
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function App() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(Boolean(getToken()));
  const me = useAsync(() => (authed ? api.me() : Promise.resolve(null)), [authed]);

  useEffect(() => {
    setReady(true);
  }, []);

  const user = me.data?.user || null;
  const canWrite = useMemo(() => user?.role === "admin", [user]);

  if (!ready) return null;
  if (!authed) return <Login onLoggedIn={() => setAuthed(true)} />;

  if (me.loading) {
    return (
      <div className="container">
        <div className="card">Loading session…</div>
      </div>
    );
  }

  if (me.error) {
    return (
      <div className="container">
        <div className="card">
          <div className="err">{me.error.message}</div>
          <button
            className="btn"
            onClick={() => {
              setToken(null);
              setAuthed(false);
            }}
            style={{ marginTop: 12 }}
          >
            Back to login
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="container" style={{ paddingBottom: 0 }}>
        <Nav
          user={user}
          onLogout={() => {
            setToken(null);
            setAuthed(false);
          }}
        />
      </div>
      <Dashboard canWrite={canWrite} />
    </>
  );
}

