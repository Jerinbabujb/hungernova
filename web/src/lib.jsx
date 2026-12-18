import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

// Same-origin API (Vite proxy in dev, Node serves the build in production).
const BASE = import.meta.env.VITE_API_URL || '';
let token = localStorage.getItem('hn_token');

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(BASE + '/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the HungerNova server. Is it running (npm start in /server)?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const HEMET = { lat: 33.7475, lng: -116.972 };
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
export const money = (n) => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
export const label = (s) => String(s || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

// ---------------------------------------------------------------- auth
const AuthCtx = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [notifications, setNotes] = useState([]);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    if (!token) { setUser(null); return; }
    try { const me = await api('/me'); setUser(me.user); setNotes(me.notifications || []); } catch { setUser(null); }
  }, []);
  useEffect(() => { refresh().finally(() => setReady(true)); }, [refresh]);
  const save = (t, u) => { token = t; localStorage.setItem('hn_token', t); setUser(u); refresh(); };
  const login = async (email, password) => { const r = await api('/auth/login', { method: 'POST', body: { email, password } }); save(r.token, r.user); };
  const register = async (form) => { const r = await api('/auth/register', { method: 'POST', body: form }); save(r.token, r.user); };
  const logout = () => { token = null; localStorage.removeItem('hn_token'); setUser(null); setNotes([]); };
  const has = (...roles) => !!user && (user.roles.includes('admin') || roles.some((r) => user.roles.includes(r)));
  return <AuthCtx.Provider value={{ user, ready, login, register, logout, refresh, notifications, has }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);

// ---------------------------------------------------------------- data hook
export function useApi(path, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(!!path);
  const reload = useCallback(async () => {
    if (!path) { setLoading(false); return; }
    setLoading(true);
    try { setData(await api(path)); setError(null); } catch (e) { setError(e.message); }
    setLoading(false);
  }, [path, ...deps]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload };
}

// ---------------------------------------------------------------- toast + submit
let pushToast = () => {};
export function Toasts() {
  const [items, setItems] = useState([]);
  pushToast = (t) => { const id = Math.random(); setItems((x) => [...x, { ...t, id }]); setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500); };
  return <div className="toasts">{items.map((t) => <div key={t.id} className={'toast ' + (t.error ? 'err' : '')}>{t.text}</div>)}</div>;
}
export const toast = (text, error) => pushToast({ text, error });
export async function submit(fn, success, after) {
  try {
    const r = await fn();
    if (success) toast(typeof success === 'function' ? success(r) : success);
    if (after) after(r);
    return r;
  } catch (e) { toast(e.message, true); }
}

// ---------------------------------------------------------------- UI bits
export const Badge = ({ children, tone = 'green' }) => <span className={`badge ${tone}`}>{children}</span>;
export const Empty = ({ children }) => <p className="empty">{children}</p>;
export const ErrorBox = ({ error }) => (error ? <div className="errbox">{error}</div> : null);
export const Loading = () => <div className="loading">Loading…</div>;
export const Progress = ({ percent }) => <div className="bar"><div style={{ width: `${Math.min(100, percent || 0)}%` }} /></div>;

export function Field({ label: l, hint, textarea, ...p }) {
  return (
    <label className="field">
      {l ? <span>{l}</span> : null}
      {textarea ? <textarea rows={3} {...p} /> : <input {...p} />}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}
export function Chips({ options, value, onChange, multi, label: l }) {
  return (
    <div className="field">
      {l ? <span>{l}</span> : null}
      <div className="chips">
        {options.map((raw) => {
          const o = typeof raw === 'string' ? { value: raw, label: label(raw) } : raw;
          const on = multi ? (value || []).includes(o.value) : value === o.value;
          return (
            <button type="button" key={String(o.value)} className={'chip' + (on ? ' on' : '')}
              onClick={() => onChange(multi ? (on ? value.filter((v) => v !== o.value) : [...(value || []), o.value]) : on && !o.required ? null : o.value)}>
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
export const Check = ({ label: l, value, onChange }) => (
  <label className="check"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} /> <span>{l}</span></label>
);
export function useForm(init) {
  const [f, setF] = useState(init);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v && v.target ? v.target.value : v }));
  return [f, set, setF];
}

export function RequireLogin({ roles, children }) {
  const { user, has, ready } = useAuth();
  if (!ready) return <Loading />;
  if (!user) return <div className="card narrow"><h2>Sign in needed</h2><p className="muted">Create a free account or sign in to continue.</p><Link className="btn" to="/login">Sign in / Register</Link></div>;
  if (roles && !has(...roles)) return <div className="card narrow"><h2>Not available for your role</h2><p className="muted">This area is for: {roles.map(label).join(', ')}. Add a role from your account page (some roles need admin verification).</p></div>;
  return children;
}

export const PageHead = ({ title, sub, children }) => (
  <div className="pagehead"><div><h1>{title}</h1>{sub ? <p className="muted">{sub}</p> : null}</div><div className="row">{children}</div></div>
);
