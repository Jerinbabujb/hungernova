import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, useApi, useAuth, HEMET, fmtDate, money, label, submit, Field, Chips, Check, Badge, Empty, ErrorBox, Loading, RequireLogin, PageHead, useForm } from '../lib';

export function Admin() {
  const auth = useAuth();
  const [sp] = useSearchParams();
  const isAdmin = auth.has('admin');
  const ops = auth.has('admin', 'center_manager');
  const tabs = [
    ops && 'overview', isAdmin && 'users', ops && 'goods', isAdmin && 'campaigns', auth.has('center_manager', 'organization') && 'requests',
    ops && 'inventory', ops && 'alerts', ops && 'matching', ops && 'forecast', auth.has('recovery_counselor') && 'recovery',
    isAdmin && 'finance', isAdmin && 'partners', isAdmin && 'support', isAdmin && 'audit', auth.has('center_manager', 'organization') && 'create',
  ].filter(Boolean);
  const [picked, setTab] = useState(sp.get('tab'));
  const tab = picked && tabs.includes(picked) ? picked : tabs[0];
  return (
    <RequireLogin roles={['admin', 'center_manager', 'organization', 'recovery_counselor']}>
      <PageHead title="Staff dashboard" sub="Verification, moderation, operations, finance and safety." />
      <div className="tabs">{tabs.map((t) => <button key={t} className={'chip' + (tab === t ? ' on' : '')} onClick={() => setTab(t)}>{label(t)}</button>)}</div>
      {tab === 'overview' ? <Overview /> : null}
      {tab === 'users' ? <Users /> : null}
      {tab === 'goods' ? <GoodsReview /> : null}
      {tab === 'campaigns' ? <CampaignReview /> : null}
      {tab === 'requests' ? <FoodRequests /> : null}
      {tab === 'inventory' ? <Inventory /> : null}
      {tab === 'alerts' ? <Alerts /> : null}
      {tab === 'matching' ? <Matching /> : null}
      {tab === 'forecast' ? <Forecast /> : null}
      {tab === 'recovery' ? <RecoveryInbox /> : null}
      {tab === 'finance' ? <Finance /> : null}
      {tab === 'partners' ? <Simple path="/partners" patch={(p) => `/partners/${p.id}`} actions={['contacted', 'active', 'declined']} render={(p) => <><h3>{p.orgName}</h3><p className="small muted">{p.type} · {p.package || 'no package'} · {p.contactEmail}</p><p className="small">{p.interest} {p.message}</p></>} /> : null}
      {tab === 'support' ? <div className="grid g2"><div><h2>Tickets</h2><Simple path="/tickets" patch={(t) => `/tickets/${t.id}`} actions={['in_progress', 'resolved']} render={(t) => <><h3>{t.subject}</h3><p className="small muted">→ {label(t.routedTo)} · {t.email}</p><p className="small">{t.message}</p></>} /></div><div><h2>Reports & disputes</h2><Simple path="/admin/reports" patch={(r) => `/admin/reports/${r.id}`} actions={['investigating', 'resolved']} render={(r) => <><h3>{label(r.type)}</h3><p className="small">{r.reason}</p></>} /></div></div> : null}
      {tab === 'audit' ? <Simple path="/admin/audit" render={(a) => <p className="small">{fmtDate(a.createdAt)} · <b>{a.userName}</b> · {a.action}</p>} /> : null}
      {tab === 'create' ? <Create /> : null}
    </RequireLogin>
  );
}

function Overview() {
  const { data: o, error } = useApi('/admin/overview');
  if (error) return <ErrorBox error={error} />;
  if (!o) return <Loading />;
  const S = ([k, v, c]) => <div className="stat" key={k}><b style={{ color: c }}>{v}</b>{k}</div>;
  return (
    <>
      <div className="grid g4">
        {[['Users', o.users], ['Pending verification', o.pendingVerification, 'var(--orange)'], ['Goods to review', o.pendingGoods, 'var(--orange)'], ['Campaigns to review', o.pendingCampaigns, 'var(--orange)'], ['Open food requests', o.openFoodRequests, 'var(--red)'], ['Open delivery tasks', o.openTasks, 'var(--blue)'], ['Active deliveries', o.activeTasks, 'var(--blue)'], ['Live auctions', o.liveAuctions], ['New recovery requests', o.newRecoveryRequests, 'var(--purple)'], ['Open tickets', o.openTickets, 'var(--red)'], ['Open reports', o.openReports, 'var(--red)'], ['New partner inquiries', o.newPartners]].map(S)}
      </div>
      <h2 style={{ marginTop: 20 }}>Impact</h2>
      <div className="grid g4">{[['Meals', o.impact.mealsDistributed], ['Households', o.impact.householdsAssisted], ['Volunteer hrs', o.impact.volunteerHours], ['Deliveries', o.impact.deliveriesCompleted]].map(([k, v]) => S([k, Math.round(v).toLocaleString()]))}</div>
    </>
  );
}

function Users() {
  const [pending, setPending] = useState(true);
  const [q, setQ] = useState('');
  const { data, reload } = useApi(`/admin/users?pending=${pending}&q=${encodeURIComponent(q)}`);
  return (
    <>
      <div className="row"><Chips options={[{ value: true, label: 'Pending verification' }, { value: false, label: 'All users' }]} value={pending} onChange={(v) => setPending(!!v)} /><input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid var(--line)' }} /></div>
      <table className="t card"><thead><tr><th>Name</th><th>Email</th><th>Roles</th><th>Status</th><th></th></tr></thead><tbody>
        {(data || []).map((u) => <tr key={u.id}><td><b>{u.name}</b><br /><span className="small muted">{u.orgName}</span></td><td>{u.email}</td><td>{u.roles.map((r) => <Badge key={r}>{label(r)}</Badge>)}</td><td>{u.verified ? <Badge tone="blue">Verified</Badge> : <Badge tone="orange">Pending</Badge>}{u.suspended ? <Badge tone="red">Suspended</Badge> : null}</td>
          <td className="row">{!u.verified ? <button className="btn small" onClick={() => submit(() => api(`/admin/users/${u.id}`, { method: 'PATCH', body: { verified: true } }), 'Verified', reload)}>Verify</button> : null}<button className={'btn small ' + (u.suspended ? 'sec' : 'danger')} onClick={() => submit(() => api(`/admin/users/${u.id}`, { method: 'PATCH', body: { suspended: !u.suspended } }), null, reload)}>{u.suspended ? 'Unsuspend' : 'Suspend'}</button></td></tr>)}
      </tbody></table>
      {data && !data.length ? <Empty>Nobody here.</Empty> : null}
    </>
  );
}

function GoodsReview() {
  const { data, reload } = useApi('/goods?status=pending_review');
  const { data: centers } = useApi('/centers');
  const act = (g, status, disposition) => submit(() => api(`/goods/${g.id}/review`, { method: 'PATCH', body: { status, disposition, centerId: centers?.find((c) => c.type === 'collection_center')?.id, note: status === 'rejected' ? 'Does not meet acceptance standards' : '' } }), 'Updated', reload);
  return (
    <div className="grid g2">
      {(data || []).map((g) => (
        <div className="card" key={g.id}>
          <h3>{g.title}</h3>
          <p className="small muted">{g.category} · {label(g.condition)} · by {g.donorName} · wants: {label(g.disposition)}</p>
          {g.faults ? <p className="small">⚠️ {g.faults}</p> : null}
          {g.category === 'electronics' ? <p className="small">🔒 Data wiped: {g.dataWiped ? 'yes' : 'NO'}</p> : null}
          <div className="row">{(g.photos || []).map((p, i) => <img key={i} src={p} className="thumb" alt="" />)}</div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn small" onClick={() => act(g, 'approved')}>Approve</button>
            <button className="btn small sec" onClick={() => act(g, 'approved', 'auction_resale')}>→ Auction</button>
            <button className="btn small sec" onClick={() => act(g, 'approved', 'exchange')}>→ Exchange</button>
            <button className="btn small danger" onClick={() => act(g, 'rejected')}>Reject</button>
          </div>
        </div>
      ))}
      {data && !data.length ? <Empty>No donations waiting for review.</Empty> : null}
    </div>
  );
}

function CampaignReview() {
  const { data, reload } = useApi('/campaigns');
  const { data: flags } = useApi('/admin/flags');
  const sus = (flags?.suspicious || []).reduce((m, s) => ({ ...m, [s.id]: s.reasons }), {});
  return (
    <div className="grid g2">
      {(data || []).map((c) => (
        <div className="card" key={c.id}>
          <div className="row between"><h3>{c.title}</h3><Badge tone={c.status === 'active' ? 'green' : 'orange'}>{label(c.status)}</Badge></div>
          <p className="small muted">{c.organizerName} · goal {money(c.goal)} · raised {money(c.raised)} · docs: {c.verificationDocs || 'none'}</p>
          <p className="small">{c.story?.slice(0, 180)}</p>
          {sus[c.id] ? <p className="small" style={{ color: 'var(--red)' }}>🚩 {sus[c.id].join(', ')}</p> : null}
          <div className="row">
            {c.status !== 'active' ? <button className="btn small" onClick={() => submit(() => api(`/campaigns/${c.id}`, { method: 'PATCH', body: { status: 'active' } }), 'Approved', reload)}>Approve</button> : null}
            <button className="btn small danger" onClick={() => submit(() => api(`/campaigns/${c.id}`, { method: 'PATCH', body: { status: c.status === 'active' ? 'paused' : 'rejected' } }), null, reload)}>{c.status === 'active' ? 'Pause' : 'Reject'}</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function FoodRequests() {
  const { data, reload } = useApi('/food-requests');
  const { data: centers } = useApi('/centers');
  const open = (data || []).filter((r) => ['submitted', 'approved'].includes(r.status));
  const set = (r, body, msg) => submit(() => api(`/food-requests/${r.id}`, { method: 'PATCH', body }), msg, reload);
  return (
    <>
      <p className="muted small">Sorted by urgency. Names and addresses stay hidden until a center is assigned.</p>
      <table className="t card"><thead><tr><th>Requester</th><th>Household</th><th>Need</th><th>Diet / allergies</th><th>Urgency</th><th>Status</th><th></th></tr></thead><tbody>
        {open.map((r) => <tr key={r.id}><td>{r.requester}</td><td>{r.householdSize}{r.children ? ` (${r.children} kids)` : ''}</td><td>{label(r.type || 'groceries')} · {label(r.preference)}</td><td className="small">{r.dietaryNeeds} {r.allergies}</td><td><Badge tone={r.urgency === 'emergency' ? 'red' : r.urgency === 'high' ? 'orange' : 'green'}>{r.urgency}</Badge></td><td>{label(r.status)}</td>
          <td className="row">{r.status === 'submitted' ? <button className="btn small" onClick={() => set(r, { status: 'approved', assignedCenterId: r.preferredCenterId || centers?.[0]?.id }, r.preference === 'delivery' ? 'Approved, delivery task created' : 'Approved')}>Approve</button> : null}<button className="btn small sec" onClick={() => set(r, { status: 'fulfilled' })}>Fulfilled</button><button className="btn small ghost" onClick={() => set(r, { status: 'referred' })}>Refer</button></td></tr>)}
      </tbody></table>
      {data && !open.length ? <Empty>No open requests.</Empty> : null}
    </>
  );
}

function Inventory() {
  const { user, has } = useAuth();
  const { data: centers, reload } = useApi('/centers?includeUnverified=true');
  const mine = (centers || []).filter((c) => has('admin') || c.managerId === user.id);
  const [cid, setCid] = useState(null);
  const c = mine.find((x) => x.id === cid) || mine[0];
  const [f, set, setF] = useForm({ item: '', quantity: '', unit: 'units', expiry: '', direction: 'in', note: '' });
  if (!c) return <Empty>No centers to manage.</Empty>;
  return (
    <div className="split">
      <div>
        <Chips options={mine.map((x) => ({ value: x.id, label: x.name, required: true }))} value={c.id} onChange={(v) => v && setCid(v)} />
        <table className="t card"><thead><tr><th>Item</th><th>Qty</th><th>Expires</th></tr></thead><tbody>
          {(c.inventory || []).map((i) => <tr key={i.id}><td>{i.item}</td><td style={{ color: i.quantity < 10 ? 'var(--red)' : 'inherit', fontWeight: 700 }}>{i.quantity} {i.unit}</td><td>{i.expiry ? new Date(i.expiry).toLocaleDateString() : '—'}</td></tr>)}
        </tbody></table>
        {!c.inventory?.length ? <Empty>No stock recorded.</Empty> : null}
        <h3>Recent movements</h3>
        {(c.movements || []).slice().reverse().slice(0, 15).map((m, i) => <p key={i} className="small muted">{m.direction === 'in' ? '⬇️ in' : '⬆️ out'} {m.quantity} {m.item} · {m.by} · {fmtDate(m.at)}</p>)}
      </div>
      <div className="card">
        <h3>Record stock movement</h3>
        <Chips options={[{ value: 'in', label: '⬇️ Incoming', required: true }, { value: 'out', label: '⬆️ Distributed', required: true }]} value={f.direction} onChange={set('direction')} />
        <Field label="Item" value={f.item} onChange={set('item')} />
        <div className="row"><div style={{ flex: 1 }}><Field label="Qty" type="number" value={f.quantity} onChange={set('quantity')} /></div><div style={{ flex: 1 }}><Field label="Unit" value={f.unit} onChange={set('unit')} /></div></div>
        <Field label="Expiry date" type="date" value={f.expiry} onChange={set('expiry')} />
        <Field label="Note" value={f.note} onChange={set('note')} />
        <button className="btn" onClick={() => submit(() => api(`/centers/${c.id}/inventory`, { method: 'POST', body: { ...f, quantity: +f.quantity, expiry: f.expiry || null } }), 'Saved', () => { setF((x) => ({ ...x, item: '', quantity: '' })); reload(); })}>Save</button>
      </div>
    </div>
  );
}

function Alerts() {
  const { data } = useApi('/admin/flags');
  if (!data) return <Loading />;
  return (
    <div className="grid g2">
      <div className="card warn"><h3>⏰ Food expiring within 48h ({data.expiring.length})</h3>{data.expiring.map((e) => <p key={e.id}>{e.title}: <b>{e.hoursLeft}h</b> left</p>)}{!data.expiring.length ? <p className="muted">None</p> : null}</div>
      <div className="card"><h3>📉 Low stock</h3>{data.lowStock.map((l, i) => <p key={i}>{l.center}: {l.item} ({l.quantity})</p>)}{!data.lowStock.length ? <p className="muted">None</p> : null}</div>
      <div className="card danger"><h3>🚩 Suspicious campaigns</h3>{data.suspicious.map((s) => <p key={s.id}><b>{s.title}</b>: {s.reasons.join(', ')}</p>)}{!data.suspicious.length ? <p className="muted">None</p> : null}</div>
      <div className="card"><h3>👯 Possible duplicate listings</h3>{data.duplicates.map((d) => <p key={d.id}>{d.title}</p>)}{!data.duplicates.length ? <p className="muted">None</p> : null}</div>
    </div>
  );
}

function Matching() {
  const { data } = useApi('/admin/matches');
  if (!data) return <Loading />;
  return (
    <>
      <p className="muted small">Smart matches using distance, expiry, allergies, diet and urgency.</p>
      <div className="grid g2">
        {data.map((m, i) => <div className="card" key={i}>{m.kind === 'food' ? <><h3>🥫 Household of {m.request.householdSize} <Badge tone="orange">{m.request.urgency}</Badge></h3><p>↔ {m.donation.title} · {m.donation.hoursLeft}h left</p></> : <><h3>📋 {m.need.title}</h3><p className="small muted">{m.need.by}</p><p>↔ {m.item.title}</p></>}</div>)}
      </div>
      {!data.length ? <Empty>No matches right now.</Empty> : null}
    </>
  );
}

function Forecast() {
  const { data } = useApi('/admin/forecast');
  if (!data) return <Loading />;
  const max = Math.max(1, ...data.history.map((w) => w.people));
  return (
    <div className="split">
      <div className="card">
        <h3>People served per week</h3>
        <div className="bars">{data.history.map((w) => <div key={w.weekStart}>{w.people}<i style={{ height: (w.people / max) * 120 }} />{w.weekStart.slice(5)}</div>)}</div>
      </div>
      <div>
        <div className="card soft"><h3>Next week forecast</h3><p>👥 ~{data.nextWeek.people} people · 🍽 ~{data.nextWeek.meals} meals · 📦 ~{data.nextWeek.groceryBoxes} grocery boxes</p><p className="small muted">{data.method}</p></div>
        <div className="card"><h3>Clothing sizes requested</h3>{Object.entries(data.clothingSizeDemand).sort((a, b) => b[1] - a[1]).map(([s, n]) => <p key={s} className="small">{s}: <b>{n}</b></p>)}</div>
      </div>
    </div>
  );
}

function RecoveryInbox() {
  const { data, reload } = useApi('/recovery/requests');
  return (
    <>
      <p className="muted small">Confidential. Do not share outside the care team.</p>
      <div className="grid g2">
        {(data || []).map((r) => (
          <div className="card" key={r.id}>
            <div className="row between"><h3>{r.firstName} · for {r.forWhom || '—'}</h3><Badge tone="purple">{label(r.status)}</Badge></div>
            <p className="small">Looking for: {label(r.helpType || 'not specified')}{r.substances ? ` · ${r.substances}` : ''}</p>
            <p className="small">📞 {r.contact} ({r.contactMethod}{r.bestTime ? `, ${r.bestTime}` : ''}) · {r.language} · {r.insurance || ''}</p>
            {r.needsFood || r.needsShelter ? <p className="small" style={{ color: 'var(--orange)' }}>Also needs: {[r.needsFood && 'food', r.needsShelter && 'shelter'].filter(Boolean).join(', ')}</p> : null}
            {r.notes ? <p className="small muted">{r.notes}</p> : null}
            <div className="row">{['contacted', 'referred', 'in_treatment', 'closed'].map((s) => <button key={s} className={'btn small ' + (r.status === s ? '' : 'sec')} onClick={() => submit(() => api(`/recovery/requests/${r.id}`, { method: 'PATCH', body: { status: s } }), null, reload)}>{label(s)}</button>)}</div>
          </div>
        ))}
      </div>
      {data && !data.length ? <Empty>No requests.</Empty> : null}
    </>
  );
}

function Finance() {
  const { data: o } = useApi('/admin/overview');
  const { data: dons, reload } = useApi('/donations');
  const { data: orders } = useApi('/orders');
  if (!o) return <Loading />;
  return (
    <>
      <div className="grid g4">
        {[['General fund', o.finance.general], ['Restricted campaigns', o.finance.restricted_campaign], ['Auction proceeds', o.finance.auction_proceeds], ['Refunds', o.finance.refunds]].map(([k, v]) => <div className="stat" key={k}><b>{money(v)}</b>{k}</div>)}
      </div>
      <p className="small muted" style={{ margin: '8px 0 16px' }}>Funds are tracked separately: general contributions, restricted campaign donations, auction proceeds, fees and refunds. Failed payments: {o.finance.failed}.</p>
      <table className="t card"><thead><tr><th>Date</th><th>Donor</th><th>Amount</th><th>Fund</th><th>Ref</th><th>Status</th><th></th></tr></thead><tbody>
        {(dons || []).slice(0, 50).map((d) => <tr key={d.id}><td className="small">{fmtDate(d.createdAt)}</td><td>{d.donorName || '—'}</td><td>{money(d.amount)}</td><td>{d.campaignTitle || label(d.fund)}</td><td className="small muted">{d.paymentRef}</td><td><Badge tone={d.status === 'succeeded' ? 'green' : d.status === 'refunded' ? 'gray' : 'red'}>{d.status}</Badge></td>
          <td>{d.status === 'succeeded' ? <button className="btn small ghost" onClick={() => submit(() => api(`/donations/${d.id}/refund`, { method: 'POST' }), 'Refunded (demo)', reload)}>Refund</button> : null}</td></tr>)}
      </tbody></table>
      <h3>Auction orders</h3>
      <table className="t card"><tbody>{(orders || []).map((x) => <tr key={x.id}><td>{x.item?.title}</td><td>{money(x.amount)}</td><td>{label(x.fulfillment)}</td><td><Badge>{label(x.status)}</Badge></td></tr>)}</tbody></table>
    </>
  );
}

function Simple({ path, render, patch, actions = [] }) {
  const { data, reload, error } = useApi(path);
  return (
    <>
      <ErrorBox error={error} />
      {(data || []).slice(0, 80).map((x) => (
        <div className="card" key={x.id}>
          {render(x)}
          {x.status ? <Badge tone="gray">{label(x.status)}</Badge> : null}
          {patch ? <div className="row" style={{ marginTop: 6 }}>{actions.map((a) => <button key={a} className="btn small sec" onClick={() => submit(() => api(patch(x), { method: 'PATCH', body: { status: a } }), null, reload)}>{label(a)}</button>)}</div> : null}
        </div>
      ))}
      {data && !data.length ? <Empty>Nothing here.</Empty> : null}
    </>
  );
}

function Create() {
  const { has } = useAuth();
  const { data: centers } = useApi('/centers');
  const [kind, setKind] = useState('distribution');
  const [f, set] = useForm({ title: '', description: '', centerId: null, address: '', lat: String(HEMET.lat), lng: String(HEMET.lng), start: '', hours: '3', capacity: '100', slots: '6', mode: 'auction', openingBid: '20', fixedPrice: '', days: '3', donorAuthorized: false, type: 'food_bank', hoursText: '', accepts: [] });
  const center = (centers || []).find((c) => c.id === f.centerId);
  const loc = center ? { lat: center.lat, lng: center.lng, address: center.address } : { lat: +f.lat, lng: +f.lng, address: f.address };
  const send = () => {
    const s = f.start ? new Date(f.start) : new Date(Date.now() + 864e5); const e = new Date(s.getTime() + (+f.hours || 2) * 36e5);
    if (kind === 'distribution') return submit(() => api('/distributions', { method: 'POST', body: { title: f.title, description: f.description, centerId: f.centerId, startsAt: s, endsAt: e, capacity: +f.capacity, ...loc } }), 'Distribution published on the map.');
    if (kind === 'shift') return submit(() => api('/shifts', { method: 'POST', body: { title: f.title, task: f.description, centerId: f.centerId, startsAt: s, endsAt: e, slots: +f.slots, ...loc, training: 'Orientation on arrival.', safety: 'Closed-toe shoes. Gloves provided.' } }), 'Shift created.');
    if (kind === 'auction') return submit(() => api('/auctions', { method: 'POST', body: { title: f.title, description: f.description, mode: f.mode, openingBid: +f.openingBid, fixedPrice: f.fixedPrice ? +f.fixedPrice : null, closesAt: new Date(Date.now() + (+f.days || 3) * 864e5), donorAuthorized: f.donorAuthorized } }), 'Listing is live.');
    if (kind === 'center') return submit(() => api('/centers', { method: 'POST', body: { name: f.title, type: f.type, description: f.description, address: f.address, lat: +f.lat, lng: +f.lng, hours: f.hoursText, accepts: f.accepts } }), 'Submitted. An admin verifies centers before they appear on the map.');
  };
  return (
    <div className="card narrow" style={{ margin: 0 }}>
      <Chips options={[{ value: 'distribution', label: 'Food distribution' }, { value: 'shift', label: 'Volunteer shift' }, has('admin', 'center_manager') && { value: 'auction', label: 'Auction / sale' }, { value: 'center', label: 'Collection center' }].filter(Boolean).map((o) => ({ ...o, required: true }))} value={kind} onChange={setKind} />
      <Field label={kind === 'center' ? 'Center name' : 'Title'} value={f.title} onChange={set('title')} />
      <Field label="Description" textarea value={f.description} onChange={set('description')} />
      {kind === 'center' ? <>
        <Chips label="Type" options={['food_bank', 'shelter', 'community_fridge', 'free_meal', 'collection_center', 'warehouse', 'distribution_hub']} value={f.type} onChange={set('type')} />
        <Chips label="Accepts" multi options={['food', 'clothing', 'furniture', 'electronics', 'home', 'education']} value={f.accepts} onChange={set('accepts')} />
        <Field label="Address" value={f.address} onChange={set('address')} />
        <div className="row"><div style={{ flex: 1 }}><Field label="Latitude" value={f.lat} onChange={set('lat')} /></div><div style={{ flex: 1 }}><Field label="Longitude" value={f.lng} onChange={set('lng')} /></div></div>
        <Field label="Hours" value={f.hoursText} onChange={set('hoursText')} />
      </> : null}
      {kind === 'distribution' || kind === 'shift' ? <>
        <Chips label="At center" options={(centers || []).map((c) => ({ value: c.id, label: c.name }))} value={f.centerId} onChange={set('centerId')} />
        {!f.centerId ? <><Field label="Or address" value={f.address} onChange={set('address')} /><div className="row"><div style={{ flex: 1 }}><Field label="Lat" value={f.lat} onChange={set('lat')} /></div><div style={{ flex: 1 }}><Field label="Lng" value={f.lng} onChange={set('lng')} /></div></div></> : null}
        <div className="row"><div style={{ flex: 2 }}><Field label="Starts" type="datetime-local" value={f.start} onChange={set('start')} /></div><div style={{ flex: 1 }}><Field label="Length (h)" type="number" value={f.hours} onChange={set('hours')} /></div></div>
        {kind === 'distribution' ? <Field label="Capacity (households)" type="number" value={f.capacity} onChange={set('capacity')} /> : <Field label="Volunteer slots" type="number" value={f.slots} onChange={set('slots')} />}
      </> : null}
      {kind === 'auction' ? <>
        <Chips label="Mode" options={[{ value: 'auction', label: 'Timed auction', required: true }, { value: 'fixed', label: 'Fixed price', required: true }]} value={f.mode} onChange={set('mode')} />
        {f.mode === 'auction' ? <div className="row"><div style={{ flex: 1 }}><Field label="Opening bid $" type="number" value={f.openingBid} onChange={set('openingBid')} /></div><div style={{ flex: 1 }}><Field label="Closes in days" type="number" value={f.days} onChange={set('days')} /></div></div> : <Field label="Price $" type="number" value={f.fixedPrice} onChange={set('fixedPrice')} />}
        <Check label="Donor authorized this item to be sold" value={f.donorAuthorized} onChange={set('donorAuthorized')} />
      </> : null}
      <button className="btn" onClick={send}>Publish</button>
    </div>
  );
}
