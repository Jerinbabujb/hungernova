import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, useApi, useAuth, fmtDate, money, label, submit, Field, Chips, Badge, Empty, PageHead, useForm, toast, Loading } from '../lib';

const ROLE_OPTS = [
  { value: 'recipient', label: 'I need help' }, { value: 'donor', label: 'Donor' }, { value: 'volunteer', label: 'Volunteer' },
  { value: 'driver', label: 'Driver' }, { value: 'buyer', label: 'Auction buyer' }, { value: 'business', label: 'Business / restaurant *' },
  { value: 'organization', label: 'Nonprofit *' }, { value: 'center_manager', label: 'Collection center *' }, { value: 'recovery_counselor', label: 'Recovery counselor *' },
];
const DEMO = [['admin', 'Admin'], ['center', 'Center manager'], ['org', 'Nonprofit'], ['business', 'Business'], ['donor', 'Donor'], ['driver', 'Driver'], ['volunteer', 'Volunteer'], ['recipient', 'Recipient'], ['counselor', 'Recovery counselor']];

export function Login() {
  const nav = useNavigate();
  const auth = useAuth();
  const [mode, setMode] = useState('login');
  const [f, set] = useForm({ name: '', email: '', password: '', phone: '', roles: ['recipient'], orgName: '', city: 'Hemet', zip: '' });
  const go = (fn) => fn().then(() => nav('/account')).catch((e) => toast(e.message, true));
  return (
    <div className="split">
      <div className="card">
        <Chips options={[{ value: 'login', label: 'Sign in', required: true }, { value: 'register', label: 'Create free account', required: true }]} value={mode} onChange={(v) => v && setMode(v)} />
        <form onSubmit={(e) => { e.preventDefault(); go(() => (mode === 'login' ? auth.login(f.email, f.password) : auth.register(f))); }}>
          {mode === 'register' ? <>
            <Field label="Full name" value={f.name} onChange={set('name')} />
            <Chips label="I want to… (pick any)" multi options={ROLE_OPTS} value={f.roles} onChange={set('roles')} />
            <p className="small muted" style={{ marginTop: -8 }}>* Needs admin verification before those features unlock.</p>
            {f.roles.some((r) => ['business', 'organization', 'center_manager', 'recovery_counselor'].includes(r)) ? <Field label="Organization name" value={f.orgName} onChange={set('orgName')} /> : null}
            <div className="row"><div style={{ flex: 1 }}><Field label="City" value={f.city} onChange={set('city')} /></div><div style={{ flex: 1 }}><Field label="ZIP" value={f.zip} onChange={set('zip')} /></div><div style={{ flex: 1 }}><Field label="Phone" value={f.phone} onChange={set('phone')} /></div></div>
          </> : null}
          <Field label="Email" type="email" value={f.email} onChange={set('email')} />
          <Field label="Password" type="password" value={f.password} onChange={set('password')} />
          <button className="btn" style={{ width: '100%' }}>{mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
      </div>
      <div className="card soft">
        <h2>Try a demo role</h2>
        <p className="small">One click to explore the platform as each role (password <code>demo123</code>).</p>
        <div className="row">{DEMO.map(([k, l]) => <button key={k} className="btn small sec" onClick={() => go(() => auth.login(`${k}@hungernova.org`, 'demo123'))}>{l}</button>)}</div>
      </div>
    </div>
  );
}

export function Account() {
  const nav = useNavigate();
  const { user, logout, notifications, refresh, has, ready } = useAuth();
  const [tab, setTab] = useState('activity');
  useEffect(() => { if (ready && !user) nav('/login'); }, [ready, user]);
  if (!user) return <Loading />;
  return (
    <>
      <PageHead title={user.name} sub={`${user.email}${user.orgName ? ' · ' + user.orgName : ''}`}>
        {has('admin', 'center_manager', 'organization', 'recovery_counselor') ? <Link className="btn" to="/admin">⚙️ Staff dashboard</Link> : null}
        <button className="btn sec" onClick={() => { logout(); nav('/'); }}>Sign out</button>
      </PageHead>
      <p>{user.roles.map((r) => <Badge key={r}>{label(r)}</Badge>)}{user.verified ? <Badge tone="blue">✓ Verified</Badge> : <Badge tone="orange">Verification pending</Badge>}</p>
      <Chips options={[{ value: 'activity', label: '📦 My activity', required: true }, { value: 'notes', label: `🔔 Notifications${notifications.some((n) => !n.read) ? ' •' : ''}`, required: true }, { value: 'roles', label: '➕ Roles', required: true }]} value={tab} onChange={(v) => { if (v) { setTab(v); if (v === 'notes') api('/me/notifications/read', { method: 'POST' }).then(refresh); } }} />
      {tab === 'activity' ? <Activity /> : null}
      {tab === 'notes' ? <div className="narrow" style={{ margin: 0 }}>{notifications.map((n) => <div className="card" key={n.id}><p>{n.text}</p><p className="small muted">{fmtDate(n.createdAt)}</p></div>)}{!notifications.length ? <Empty>No notifications yet.</Empty> : null}</div> : null}
      {tab === 'roles' ? <div className="card"><h3>Add a role</h3><div className="row">{ROLE_OPTS.filter((r) => !user.roles.includes(r.value)).map((r) => <button key={r.value} className="btn small sec" onClick={() => submit(() => api('/me', { method: 'PATCH', body: { addRoles: [r.value] } }), r.label.includes('*') ? 'Added. An admin will verify it.' : 'Role added.', refresh)}>+ {r.label}</button>)}</div></div> : null}
    </>
  );
}

function Activity() {
  const { has } = useAuth();
  const staff = has('admin', 'center_manager', 'organization');
  const reqs = useApi('/food-requests');
  const goods = useApi('/goods?mine=true');
  const food = useApi('/food-donations?mine=true');
  const dons = useApi('/donations');
  return (
    <div className="grid g2">
      <div className="card"><h3>🥫 {staff ? 'Food requests (privacy-limited)' : 'My food requests'}</h3>
        <table className="t"><tbody>{(reqs.data || []).slice(0, 15).map((r) => <tr key={r.id}><td>{staff ? r.requester + ' · ' : ''}Household of {r.householdSize}</td><td>{label(r.preference)}</td><td><Badge>{label(r.status)}</Badge></td></tr>)}</tbody></table>
        {reqs.data && !reqs.data.length ? <Empty>None yet. <Link to="/food/request">Request food</Link></Empty> : null}</div>
      <div className="card"><h3>👕 Goods I donated</h3>
        {(goods.data || []).map((g) => <div key={g.id} style={{ borderBottom: '1px solid var(--line)', padding: '6px 0' }}><div className="row between"><b>{g.title}</b><Badge>{label(g.status)}</Badge></div><p className="small muted">Receipt #{g.receiptNo} · {(g.history || []).map((h) => label(h.status)).join(' → ')}</p></div>)}
        {goods.data && !goods.data.length ? <Empty>None yet.</Empty> : null}</div>
      <div className="card"><h3>🍎 Food I donated</h3>
        {(food.data || []).map((d) => <div key={d.id} className="row between" style={{ padding: '4px 0' }}><span>{d.title}</span><Badge>{label(d.status)}</Badge></div>)}
        {food.data && !food.data.length ? <Empty>None yet.</Empty> : null}</div>
      <div className="card"><h3>💚 Money donations & receipts</h3>
        <table className="t"><tbody>{(dons.data || []).slice(0, 20).map((d) => <tr key={d.id}><td>{money(d.amount)}</td><td>{d.campaignTitle || label(d.fund)}{d.recurring === 'monthly' ? ' · monthly' : ''}</td><td className="small muted">{d.receiptNo}</td><td><Badge tone={d.status === 'succeeded' ? 'green' : 'red'}>{d.status}</Badge></td></tr>)}</tbody></table>
        {dons.data && !dons.data.length ? <Empty>None yet.</Empty> : null}</div>
    </div>
  );
}

export function Support() {
  const [f, set, setF] = useForm({ subject: '', message: '', email: '', category: 'general' });
  return (
    <div className="split">
      <div className="card">
        <h1>Support center</h1>
        <Chips label="Topic" options={['general', 'food access', 'donation', 'delivery', 'payment', 'safety concern', 'report fraud']} value={f.category} onChange={set('category')} />
        <Field label="Subject" value={f.subject} onChange={set('subject')} />
        <Field label="Message" textarea value={f.message} onChange={set('message')} />
        <Field label="Email (if not signed in)" value={f.email} onChange={set('email')} />
        <button className="btn" onClick={() => submit(() => api('/tickets', { method: 'POST', body: f }), (t) => `Ticket received (routed to ${label(t.routedTo)}).`, () => setF({ subject: '', message: '', email: '', category: 'general' }))}>Send</button>
      </div>
      <div>
        <div className="card"><h3>Quick answers</h3>
          <p><b>Do I have to pay or trade to get food?</b> No. Never.</p>
          <p><b>Is my information private?</b> Yes. Coordinators only see what they need to help.</p>
          <p><b>Can I get a tax receipt?</b> Every donation gets a receipt number. Tax-deductibility depends on the nonprofit's registration.</p>
          <p><b>What can't I donate?</b> See the prohibited list on the donation page.</p>
        </div>
        <div className="card danger small">Emergency: <b>911</b> · Crisis line: <b>988</b> · SAMHSA helpline: <b>1-800-662-4357</b></div>
      </div>
    </div>
  );
}

export function About() {
  return (
    <div className="narrow" style={{ maxWidth: 820 }}>
      <h1>About HungerNova</h1>
      <p className="muted">Rescue Food. Share Goods. End Hunger.</p>
      <div className="card"><h2>Mission</h2><p>Build a trusted community and technology network that helps people get free food, clothing, household essentials and other resources, while reducing avoidable waste and creating sustainable funding for charitable services.</p><p>We start in <b>Hemet, California</b>, prove a local operating model, then expand across California, the United States, and eventually worldwide.</p></div>
      <div className="grid g2">
        {[['A · Free Food Access', 'Food banks, free meals, fridges, distributions, requests and deliveries.'], ['B · Clothing for Dignity', 'New and gently used clothing sorted by size, season and need.'], ['C · Household Goods', 'Furniture, electronics, appliances, school supplies matched to households.'], ['D · Barter & Exchange', 'Optional cash-free trading, never required for aid.'], ['E · Auctions & Resale', 'Authorized sales of surplus donations to fund the mission.'], ['F · Giving & Fundraising', 'Donations, campaigns, sponsorships with transparent reporting.'], ['G · Recovery Support', 'Confidential help finding drug and alcohol treatment, linked with food and shelter.']].map(([t, s]) => <div className="card" key={t}><h3>{t}</h3><p className="small muted">{s}</p></div>)}
      </div>
      <div className="card soft"><b>A world where no one goes hungry, and everyone has something to give.</b></div>
    </div>
  );
}

export function Impact() {
  const { data } = useApi('/impact');
  if (!data) return <Loading />;
  const rows = Object.entries(data).filter(([k]) => k !== 'note');
  return (
    <>
      <PageHead title="Impact report" sub="Aggregate figures only. No personal data is published." />
      <div className="grid g4">{rows.map(([k, v]) => <div className="stat" key={k}><b>{/proceeds|raised/i.test(k) ? money(v) : Math.round(v).toLocaleString()}</b>{label(k.replace(/([A-Z])/g, ' $1').toLowerCase())}</div>)}</div>
      <p className="small muted" style={{ marginTop: 10 }}>{data.note}</p>
      <div className="card" style={{ marginTop: 20 }}><h3>How we count</h3><p className="small">Meals: servings of donated food delivered, plus 7 meals per household-week of groceries and 10 per distribution registration. Food rescued: pounds reported by donors. Funds: successful donations net of refunds, with general, restricted and auction funds tracked separately. We report estimates honestly and don't overstate impact.</p></div>
    </>
  );
}

export function Legal() {
  return (
    <div className="narrow" style={{ maxWidth: 820 }}>
      <h1>Legal & policies (prototype)</h1>
      <div className="card"><h3>Prototype notice</h3><p>This is a free prototype. Payments are simulated, no money is charged, and listings marked "sample" are demo data.</p></div>
      <div className="card"><h3>Privacy</h3><p>Recipient information is collected only to provide help and is visible only to assigned staff. Recovery requests are visible only to verified recovery counselors. We never sell personal data.</p></div>
      <div className="card"><h3>Fair access</h3><p>Food and emergency assistance never require payment, barter, volunteering or donations. Coercive exchanges are prohibited.</p></div>
      <div className="card"><h3>Donations & sales</h3><p>Donors declare ownership and authorize distribution, exchange or sale. Prohibited, recalled, counterfeit, stolen or unsafe items are refused. Auction proceeds, minus disclosed costs, go to the stated purpose.</p></div>
      <div className="card warn"><h3>Before launch</h3><p>Nonprofit structure, charitable solicitation registration, tax, food-safety, product-safety, insurance, privacy, consumer-protection and worker-classification review are required, and a payment provider must approve the charitable and marketplace model.</p></div>
    </div>
  );
}
