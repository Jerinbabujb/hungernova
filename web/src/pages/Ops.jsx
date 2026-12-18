import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Map from '../Map';
import { api, useApi, useAuth, fmtDate, label, submit, Field, Chips, Badge, Empty, ErrorBox, RequireLogin, PageHead, useForm } from '../lib';

export function Volunteer() {
  const nav = useNavigate();
  const { user, refresh } = useAuth();
  const { data, error, reload } = useApi('/shifts');
  const [p, set] = useForm({ availability: user?.availability || '', serviceArea: user?.serviceArea || '', preferredTasks: user?.preferredTasks || [] });
  return (
    <>
      <PageHead title="Volunteer" sub="Food packing, deliveries, clothing sorting, furniture pickup, electronics collection and distribution shifts.">
        <Link className="btn sec" to="/deliveries">🚗 Driver dashboard</Link>
      </PageHead>
      <div className="split">
        <div>
          <h2>Upcoming shifts</h2>
          <ErrorBox error={error} />
          {(data || []).map((s) => (
            <div className="card" key={s.id}>
              <div className="row between"><h3>{s.title}</h3>{s.signedUp ? <Badge>✓ Signed up</Badge> : <Badge tone="orange">{s.slots - s.filled} of {s.slots} spots</Badge>}</div>
              <p className="small muted">🗓 {fmtDate(s.startsAt)} – {new Date(s.endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · 📍 {s.centerName || s.address}</p>
              {s.training ? <p className="small">🎓 {s.training}</p> : null}
              {s.safety ? <p className="small">🦺 {s.safety}</p> : null}
              <button className={'btn small ' + (s.signedUp ? 'sec' : '')} onClick={() => (user ? submit(() => api(`/shifts/${s.id}/signup`, { method: 'POST' }), (r) => (r.signedUp ? 'Signed up! Review the safety notes.' : 'Signup cancelled.'), reload) : nav('/login'))}>{s.signedUp ? 'Cancel signup' : 'Sign up'}</button>
            </div>
          ))}
          {data && !data.length ? <Empty>No upcoming shifts.</Empty> : null}
        </div>
        <div>
          {user ? (
            <div className="card">
              <h2>Your volunteer profile</h2>
              <p><b style={{ fontSize: 26, color: 'var(--green)' }}>{user.volunteerHours || 0}</b> service hours</p>
              <Field label="Availability" placeholder="Saturdays, weekday evenings" value={p.availability} onChange={set('availability')} />
              <Field label="Service area" placeholder="Hemet, San Jacinto" value={p.serviceArea} onChange={set('serviceArea')} />
              <Chips label="Preferred tasks" multi options={['food packing', 'delivery', 'clothing sorting', 'furniture pickup', 'electronics collection', 'distribution', 'outreach', 'translation']} value={p.preferredTasks} onChange={set('preferredTasks')} />
              <button className="btn small" onClick={() => submit(() => api('/me', { method: 'PATCH', body: { ...p, addRoles: ['volunteer'] } }), 'Saved', refresh)}>Save profile</button>
            </div>
          ) : <div className="card"><p>Sign in to sign up for shifts and track hours.</p><Link className="btn" to="/login">Sign in</Link></div>}
          <div className="card soft">
            <h3>Can't commit to shifts? Other ways to help</h3>
            <ul className="small"><li>Drive occasional pickups and deliveries</li><li>Share a campaign with friends</li><li>Offer a skill on the <Link to="/barter">exchange board</Link> (repairs, tutoring)</li><li>Tell neighbors about the <Link to="/food">free food map</Link></li></ul>
          </div>
        </div>
      </div>
    </>
  );
}

const NEXT = { assigned: 'en_route_pickup', en_route_pickup: 'picked_up', picked_up: 'en_route_dropoff', en_route_dropoff: 'delivered' };
const NEXT_LABEL = { assigned: 'Start: heading to pickup', en_route_pickup: 'Picked up', picked_up: 'Heading to drop-off', en_route_dropoff: 'Mark delivered' };
const PR = { emergency: 'red', high: 'orange', normal: 'green', low: 'gray' };

export function Deliveries() {
  const auth = useAuth();
  const ok = auth.has('driver', 'volunteer', 'center_manager');
  const [scope, setScope] = useState('all');
  const tasks = useApi(auth.user && ok ? `/tasks${scope === 'mine' ? '?scope=mine' : ''}` : null, [scope]);
  const route = useApi(auth.user && ok ? '/tasks/route' : null, [scope]);
  const [proof, setProof] = useState({});
  if (auth.user && !ok) return <div className="card narrow"><h2>Deliver with HungerNova</h2><p>Become a volunteer driver to pick up donations and deliver food and goods.</p><button className="btn" onClick={() => submit(() => api('/me', { method: 'PATCH', body: { addRoles: ['driver'] } }), 'You are now a volunteer driver!', auth.refresh)}>Become a driver</button></div>;
  const stops = route.data?.route || [];
  const advance = (t, status) => submit(() => api(`/tasks/${t.id}/status`, { method: 'POST', body: { status, ...(proof[t.id] || {}) } }), status === 'delivered' ? 'Delivered! 1 service hour added.' : null, () => { tasks.reload(); route.reload(); });
  return (
    <RequireLogin>
      <PageHead title="Driver & dispatch dashboard" sub="Pickups and deliveries for food, goods and exchanges.">
        {auth.has('admin', 'center_manager') ? <button className="btn sec" onClick={() => submit(() => api('/tasks/auto-assign', { method: 'POST' }), (r) => (r.assigned.length ? `Assigned ${r.assigned.length}: ` + r.assigned.map((a) => `${a.task} → ${a.driver}`).join('; ') : 'No open tasks or drivers with a location.'), tasks.reload)}>⚡ Auto-assign to nearest drivers</button> : null}
      </PageHead>
      <Chips options={[{ value: 'all', label: 'Available & mine', required: true }, { value: 'mine', label: 'My tasks', required: true }]} value={scope} onChange={(v) => v && setScope(v)} />
      <div className="split">
        <div>
          <ErrorBox error={tasks.error} />
          {(tasks.data || []).map((t) => {
            const mine = t.assigneeId === auth.user?.id || auth.has('admin', 'center_manager');
            return (
              <div className="card" key={t.id}>
                <div className="row between"><span><Badge tone="blue">{label(t.kind)}</Badge><Badge tone={PR[t.priority] || 'green'}>{t.priority}</Badge></span><Badge tone="gray">{label(t.status)}</Badge></div>
                <h3 style={{ marginTop: 6 }}>{t.title}</h3>
                {t.pickup ? <p className="small">⬆️ {t.pickup.name || ''} {t.pickup.address}</p> : null}
                {t.dropoff ? <p className="small">⬇️ {t.dropoff.name || ''} {t.dropoff.address}</p> : null}
                {t.special ? <p className="small" style={{ color: 'var(--orange)' }}>⚠️ {t.special}</p> : null}
                {t.assigneeName ? <p className="small muted">👤 {t.assigneeName}</p> : null}
                {t.proof ? <p className="small">✅ Proof: {t.proof.recipientName} {t.proof.note}</p> : null}
                <div className="row" style={{ marginTop: 6 }}>
                  {t.status === 'open' ? <button className="btn small" onClick={() => submit(() => api(`/tasks/${t.id}/accept`, { method: 'POST', body: {} }), 'Task accepted', () => { tasks.reload(); route.reload(); })}>Accept task</button> : null}
                  {mine && NEXT[t.status] === 'delivered' ? <>
                    <input placeholder="Received by" style={{ padding: 7, borderRadius: 8, border: '1px solid var(--line)' }} onChange={(e) => setProof({ ...proof, [t.id]: { ...(proof[t.id] || {}), recipientName: e.target.value } })} />
                    <input placeholder="Note" style={{ padding: 7, borderRadius: 8, border: '1px solid var(--line)' }} onChange={(e) => setProof({ ...proof, [t.id]: { ...(proof[t.id] || {}), proofNote: e.target.value } })} />
                  </> : null}
                  {mine && NEXT[t.status] ? <button className="btn small" onClick={() => advance(t, NEXT[t.status])}>{NEXT_LABEL[t.status]}</button> : null}
                  {mine && NEXT[t.status] ? <button className="btn small ghost" onClick={() => advance(t, 'failed')}>Can't complete</button> : null}
                </div>
              </div>
            );
          })}
          {tasks.data && !tasks.data.length ? <Empty>No tasks right now.</Empty> : null}
        </div>
        <div className="sticky">
          <h2>My optimized route {route.data ? `· ${route.data.totalMiles} mi` : ''}</h2>
          <Map points={stops.map((s, i) => ({ lat: s.lat, lng: s.lng, title: `${i + 1}. ${s.type === 'pickup' ? 'Pick up' : 'Drop off'}`, sub: s.name || s.address, kind: s.type, n: i + 1 }))} route={route.data ? [route.data.start, ...stops] : null} height={380} />
          {stops.map((s, i) => <p key={i} className="small">{i + 1}. {s.type === 'pickup' ? '⬆️ Pick up' : '⬇️ Drop off'}: {s.name || s.address} ({s.legMiles} mi)</p>)}
          {stops.length ? <a className="btn small" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/${stops.map((s) => `${s.lat},${s.lng}`).join('/')}`}>Open in Google Maps</a> : <p className="muted small">Accept tasks to build your route.</p>}
        </div>
      </div>
    </RequireLogin>
  );
}
