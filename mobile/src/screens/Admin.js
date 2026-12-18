import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Screen, Card, H1, H2, P, C, Row, Badge, Button, Field, Chips, Check, useApi, Loading, ErrorBox, Empty, submit, RequireLogin } from '../ui';
import { api, HEMET, money, label, fmtDate } from '../api';
import { useAuth } from '../auth';

export function AdminScreen({ navigation }) {
  const auth = useAuth();
  const isAdmin = auth.has('admin');
  const ops = auth.has('admin', 'center_manager');
  const tabs = [
    ops && 'overview', isAdmin && 'users', ops && 'goods', isAdmin && 'campaigns', auth.has('center_manager', 'organization') && 'requests',
    ops && 'alerts', ops && 'matching', ops && 'forecast', auth.has('recovery_counselor') && 'recovery', isAdmin && 'partners', isAdmin && 'support', isAdmin && 'audit',
    auth.has('center_manager', 'organization') && 'create',
  ].filter(Boolean);
  const [tab, setTab] = useState(tabs[0]);
  return (
    <RequireLogin navigation={navigation} roles={['admin', 'center_manager', 'organization', 'recovery_counselor']} {...auth}>
      <Screen>
        <H1>Staff dashboard</H1>
        <Chips options={tabs.map((t) => ({ value: t, label: label(t), required: true }))} value={tab} onChange={(v) => v && setTab(v)} />
        {tab === 'overview' ? <Overview /> : null}
        {tab === 'users' ? <Users /> : null}
        {tab === 'goods' ? <GoodsReview /> : null}
        {tab === 'campaigns' ? <CampaignReview /> : null}
        {tab === 'requests' ? <FoodRequests /> : null}
        {tab === 'alerts' ? <Alerts /> : null}
        {tab === 'matching' ? <Matching /> : null}
        {tab === 'forecast' ? <Forecast /> : null}
        {tab === 'recovery' ? <RecoveryInbox /> : null}
        {tab === 'partners' ? <Simple path="/partners" render={(p) => <><H2>{p.orgName}</H2><P muted>{p.type} · {p.package || 'no package'} · {p.contactEmail}</P><P>{p.interest} {p.message}</P></>} patch={(p) => `/partners/${p.id}`} actions={['contacted', 'active', 'declined']} /> : null}
        {tab === 'support' ? <><H2>Tickets</H2><Simple path="/tickets" render={(t) => <><H2>{t.subject}</H2><P muted>→ {label(t.routedTo)} · {t.email}</P><P>{t.message}</P></>} patch={(t) => `/tickets/${t.id}`} actions={['in_progress', 'resolved']} /><H2>Reports & disputes</H2><Simple path="/admin/reports" render={(r) => <><H2>{label(r.type)}</H2><P>{r.reason}</P></>} patch={(r) => `/admin/reports/${r.id}`} actions={['investigating', 'resolved']} /></> : null}
        {tab === 'audit' ? <Simple path="/admin/audit" render={(a) => <P>{fmtDate(a.createdAt)} · <Text style={{ fontWeight: '700' }}>{a.userName}</Text> · {a.action}</P>} /> : null}
        {tab === 'create' ? <CreateStuff navigation={navigation} /> : null}
      </Screen>
    </RequireLogin>
  );
}

function Stat({ k, v, color = C.green }) {
  return <View style={{ width: '50%', padding: 4 }}><View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.line }}><Text style={{ fontSize: 22, fontWeight: '900', color }}>{v}</Text><Text style={{ color: C.muted, fontSize: 12 }}>{k}</Text></View></View>;
}

function Overview() {
  const { data: o, error, reload } = useApi('/admin/overview');
  if (error) return <ErrorBox error={error} />;
  if (!o) return <Loading />;
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginBottom: 8 }}>
        <Stat k="Users" v={o.users} /><Stat k="Pending verification" v={o.pendingVerification} color={C.orange} />
        <Stat k="Goods to review" v={o.pendingGoods} color={C.orange} /><Stat k="Campaigns to review" v={o.pendingCampaigns} color={C.orange} />
        <Stat k="Open food requests" v={o.openFoodRequests} color={C.red} /><Stat k="Open delivery tasks" v={o.openTasks} color={C.blue} />
        <Stat k="Active deliveries" v={o.activeTasks} color={C.blue} /><Stat k="Live auctions" v={o.liveAuctions} />
        <Stat k="New recovery requests" v={o.newRecoveryRequests} color="#7c3aed" /><Stat k="Open tickets / reports" v={`${o.openTickets} / ${o.openReports}`} color={C.red} />
      </View>
      <Card>
        <H2>Finance (separate funds)</H2>
        <P>General fund: {money(o.finance.general)}</P><P>Restricted campaigns: {money(o.finance.restricted_campaign)}</P><P>Auction proceeds: {money(o.finance.auction_proceeds)}</P>
        <P muted>Refunds: {money(o.finance.refunds)} · Failed payments: {o.finance.failed}</P>
      </Card>
      <Button small kind="secondary" title="Refresh" onPress={reload} style={{ alignSelf: 'flex-start' }} />
    </>
  );
}

function Users() {
  const [pending, setPending] = useState(true);
  const { data, reload } = useApi(`/admin/users?pending=${pending}`);
  return (
    <>
      <Chips options={[{ value: true, label: 'Pending verification' }, { value: false, label: 'All users' }]} value={pending} onChange={(v) => setPending(!!v)} />
      {(data || []).map((u) => (
        <Card key={u.id}>
          <H2>{u.name}{u.orgName ? ` · ${u.orgName}` : ''}</H2>
          <P muted>{u.email}</P>
          <Row style={{ flexWrap: 'wrap', marginVertical: 6 }}>{u.roles.map((r) => <Badge key={r} text={label(r)} />)}{u.suspended ? <Badge text="Suspended" color={C.red} bg={C.redSoft} /> : null}</Row>
          <Row>
            {!u.verified ? <Button small title="Verify" onPress={() => submit(() => api(`/admin/users/${u.id}`, { method: 'PATCH', body: { verified: true } }), null, reload)} /> : null}
            <Button small kind={u.suspended ? 'secondary' : 'danger'} title={u.suspended ? 'Unsuspend' : 'Suspend'} onPress={() => submit(() => api(`/admin/users/${u.id}`, { method: 'PATCH', body: { suspended: !u.suspended } }), null, reload)} />
          </Row>
        </Card>
      ))}
      {data && !data.length ? <Empty text="Nobody waiting." /> : null}
    </>
  );
}

function GoodsReview() {
  const { data, reload } = useApi('/goods?status=pending_review');
  const act = (g, status, disposition) => submit(() => api(`/goods/${g.id}/review`, { method: 'PATCH', body: { status, disposition, note: status === 'rejected' ? 'Does not meet acceptance standards' : '' } }), null, reload);
  return (
    <>
      {(data || []).map((g) => (
        <Card key={g.id}>
          <H2>{g.title}</H2>
          <P muted>{g.category} · {label(g.condition)} · by {g.donorName}</P>
          {g.faults ? <P>⚠️ {g.faults}</P> : null}
          <P muted>Wants: {label(g.disposition)} · {g.category === 'electronics' ? `data wiped: ${g.dataWiped ? 'yes' : 'NO'}` : ''}</P>
          <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
            <Button small title="Approve" onPress={() => act(g, 'approved')} />
            <Button small kind="secondary" title="→ Auction" onPress={() => act(g, 'approved', 'auction_resale')} />
            <Button small kind="secondary" title="→ Exchange" onPress={() => act(g, 'approved', 'exchange')} />
            <Button small kind="danger" title="Reject" onPress={() => act(g, 'rejected')} />
          </Row>
        </Card>
      ))}
      {data && !data.length ? <Empty text="No donations waiting for review." /> : null}
    </>
  );
}

function CampaignReview() {
  const { data, reload } = useApi('/campaigns');
  const flags = useApi('/admin/flags');
  const sus = (flags.data?.suspicious || []).reduce((m, s) => ({ ...m, [s.id]: s.reasons }), {});
  return (data || []).filter((c) => c.status !== 'active' || sus[c.id]).map((c) => (
    <Card key={c.id}>
      <Row style={{ justifyContent: 'space-between' }}><H2 style={{ flex: 1 }}>{c.title}</H2><Badge text={label(c.status)} /></Row>
      <P muted>{c.organizerName} · goal {money(c.goal)}</P>
      <P numberOfLines={3}>{c.story}</P>
      {sus[c.id] ? <P style={{ color: C.red }}>🚩 {sus[c.id].join(', ')}</P> : null}
      <Row style={{ marginTop: 6 }}>
        {c.status !== 'active' ? <Button small title="Approve" onPress={() => submit(() => api(`/campaigns/${c.id}`, { method: 'PATCH', body: { status: 'active' } }), null, reload)} /> : null}
        <Button small kind="danger" title={c.status === 'active' ? 'Pause' : 'Reject'} onPress={() => submit(() => api(`/campaigns/${c.id}`, { method: 'PATCH', body: { status: c.status === 'active' ? 'paused' : 'rejected' } }), null, reload)} />
      </Row>
    </Card>
  ));
}

function FoodRequests() {
  const { data, reload } = useApi('/food-requests');
  const { data: centers } = useApi('/centers');
  const open = (data || []).filter((r) => ['submitted', 'approved'].includes(r.status));
  return (
    <>
      <P muted style={{ marginBottom: 8 }}>Sorted by urgency. Names and addresses are hidden until a center is assigned.</P>
      {open.map((r) => (
        <Card key={r.id}>
          <Row style={{ justifyContent: 'space-between' }}><H2>{r.requester} · household of {r.householdSize}</H2><Badge text={r.urgency} color={r.urgency === 'emergency' ? C.red : C.orange} bg={r.urgency === 'emergency' ? C.redSoft : C.orangeSoft} /></Row>
          <P muted>{label(r.type || 'groceries')} · {label(r.preference)} · ZIP {r.zip || '—'}</P>
          {r.dietaryNeeds || r.allergies ? <P>🥗 {r.dietaryNeeds} {r.allergies ? `· allergies: ${r.allergies}` : ''}</P> : null}
          <Row style={{ marginTop: 6, flexWrap: 'wrap' }}>
            {r.status === 'submitted' ? <Button small title={r.preference === 'delivery' ? 'Approve + create delivery' : 'Approve'} onPress={() => submit(() => api(`/food-requests/${r.id}`, { method: 'PATCH', body: { status: 'approved', assignedCenterId: r.preferredCenterId || centers?.[0]?.id } }), 'Approved', reload)} /> : null}
            <Button small kind="secondary" title="Mark fulfilled" onPress={() => submit(() => api(`/food-requests/${r.id}`, { method: 'PATCH', body: { status: 'fulfilled' } }), null, reload)} />
            <Button small kind="ghost" title="Refer elsewhere" onPress={() => submit(() => api(`/food-requests/${r.id}`, { method: 'PATCH', body: { status: 'referred' } }), null, reload)} />
          </Row>
        </Card>
      ))}
      {data && !open.length ? <Empty text="No open requests." /> : null}
    </>
  );
}

function Alerts() {
  const { data } = useApi('/admin/flags');
  if (!data) return <Loading />;
  return (
    <>
      <Card><H2>⏰ Food expiring within 48h ({data.expiring.length})</H2>{data.expiring.map((e) => <P key={e.id} style={{ color: e.hoursLeft < 12 ? C.red : C.ink }}>{e.title}: {e.hoursLeft}h left</P>)}{!data.expiring.length ? <P muted>None</P> : null}</Card>
      <Card><H2>📉 Low stock</H2>{data.lowStock.map((l, i) => <P key={i}>{l.center}: {l.item} ({l.quantity})</P>)}{!data.lowStock.length ? <P muted>None</P> : null}</Card>
      <Card><H2>🚩 Suspicious campaigns</H2>{data.suspicious.map((s) => <P key={s.id}>{s.title}: {s.reasons.join(', ')}</P>)}{!data.suspicious.length ? <P muted>None</P> : null}</Card>
      <Card><H2>👯 Possible duplicate listings</H2>{data.duplicates.map((d) => <P key={d.id}>{d.title}</P>)}{!data.duplicates.length ? <P muted>None</P> : null}</Card>
    </>
  );
}

function Matching() {
  const { data } = useApi('/admin/matches');
  if (!data) return <Loading />;
  return (
    <>
      <P muted style={{ marginBottom: 8 }}>Suggested matches by distance, expiry, allergies, diet and urgency.</P>
      {data.map((m, i) => (
        <Card key={i}>
          {m.kind === 'food' ? <><H2>🥫 Household of {m.request.householdSize} ({m.request.urgency})</H2><P>↔ {m.donation.title} · {m.donation.hoursLeft}h left</P></>
            : <><H2>📋 {m.need.title}</H2><P muted>{m.need.by}</P><P>↔ {m.item.title}</P></>}
        </Card>
      ))}
      {!data.length ? <Empty text="No matches right now." /> : null}
    </>
  );
}

function Forecast() {
  const { data } = useApi('/admin/forecast');
  if (!data) return <Loading />;
  const max = Math.max(1, ...data.history.map((w) => w.people));
  return (
    <>
      <Card style={{ backgroundColor: C.greenSoft, borderColor: C.greenSoft }}>
        <H2>Next week (forecast)</H2>
        <P>👥 ~{data.nextWeek.people} people · 🍽 ~{data.nextWeek.meals} meals · 📦 ~{data.nextWeek.groceryBoxes} grocery boxes</P>
        <P muted style={{ fontSize: 12 }}>{data.method}</P>
      </Card>
      <Card>
        <H2>People served per week</H2>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: 6, marginTop: 8 }}>
          {data.history.map((w) => (
            <View key={w.weekStart} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ fontSize: 10, color: C.muted }}>{w.people}</Text>
              <View style={{ width: '100%', height: (w.people / max) * 110, backgroundColor: C.green, borderRadius: 4 }} />
              <Text style={{ fontSize: 9, color: C.muted }}>{w.weekStart.slice(5)}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Card><H2>Clothing sizes requested</H2>{Object.entries(data.clothingSizeDemand).sort((a, b) => b[1] - a[1]).map(([s, n]) => <P key={s}>{s}: {n}</P>)}</Card>
    </>
  );
}

function RecoveryInbox() {
  const { data, reload } = useApi('/recovery/requests');
  return (
    <>
      <P muted style={{ marginBottom: 8 }}>Confidential. Do not share outside the care team.</P>
      {(data || []).map((r) => (
        <Card key={r.id}>
          <Row style={{ justifyContent: 'space-between' }}><H2>{r.firstName} · for {r.forWhom || '—'}</H2><Badge text={label(r.status)} color="#7c3aed" bg={C.purpleSoft} /></Row>
          <P>Looking for: {label(r.helpType || 'not specified')}{r.substances ? ` · ${r.substances}` : ''}</P>
          <P>📞 {r.contact} ({r.contactMethod}{r.bestTime ? `, ${r.bestTime}` : ''}) · {r.language}</P>
          {r.insurance ? <P muted>Insurance: {r.insurance}</P> : null}
          {r.needsFood || r.needsShelter ? <P style={{ color: C.orange }}>Also needs: {[r.needsFood && 'food', r.needsShelter && 'shelter'].filter(Boolean).join(', ')}</P> : null}
          {r.notes ? <P muted>{r.notes}</P> : null}
          <Row style={{ marginTop: 6, flexWrap: 'wrap' }}>
            {['contacted', 'referred', 'in_treatment', 'closed'].map((s) => <Button key={s} small kind={r.status === s ? 'primary' : 'secondary'} title={label(s)} onPress={() => submit(() => api(`/recovery/requests/${r.id}`, { method: 'PATCH', body: { status: s } }), null, reload)} />)}
          </Row>
        </Card>
      ))}
      {data && !data.length ? <Empty text="No requests." /> : null}
    </>
  );
}

function Simple({ path, render, patch, actions = [] }) {
  const { data, reload, error } = useApi(path);
  return (
    <>
      <ErrorBox error={error} />
      {(data || []).slice(0, 60).map((x) => (
        <Card key={x.id}>
          {render(x)}
          {x.status ? <Badge text={label(x.status)} /> : null}
          {patch ? <Row style={{ marginTop: 6, flexWrap: 'wrap' }}>{actions.map((a) => <Button key={a} small kind="secondary" title={label(a)} onPress={() => submit(() => api(patch(x), { method: 'PATCH', body: { status: a } }), null, reload)} />)}</Row> : null}
        </Card>
      ))}
      {data && !data.length ? <Empty text="Nothing here." /> : null}
    </>
  );
}

function CreateStuff({ navigation }) {
  const { has } = useAuth();
  const { data: centers } = useApi('/centers');
  const [kind, setKind] = useState('distribution');
  const [f, setF] = useState({ title: '', description: '', address: '', days: '2', hour: '10', hours: '3', capacity: '100', centerId: null, slots: '6', openingBid: '20', fixedPrice: '', mode: 'auction', donorAuthorized: false, name: '', type: 'food_bank', lat: String(HEMET.lat), lng: String(HEMET.lng), hoursText: '' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const start = () => { const d = new Date(Date.now() + (+f.days || 0) * 864e5); d.setHours(+f.hour || 10, 0, 0, 0); return d; };
  const center = (centers || []).find((c) => c.id === f.centerId);
  const loc = center ? { lat: center.lat, lng: center.lng, address: center.address } : { lat: +f.lat, lng: +f.lng, address: f.address };
  const send = () => {
    const s = start(), e = new Date(s.getTime() + (+f.hours || 2) * 36e5);
    if (kind === 'distribution') return submit(() => api('/distributions', { method: 'POST', body: { title: f.title, description: f.description, centerId: f.centerId, startsAt: s, endsAt: e, capacity: +f.capacity, ...loc } }), 'Distribution published on the map.');
    if (kind === 'shift') return submit(() => api('/shifts', { method: 'POST', body: { title: f.title, task: f.description, centerId: f.centerId, startsAt: s, endsAt: e, slots: +f.slots, ...loc, safety: 'Closed-toe shoes. Gloves provided.' } }), 'Shift created.');
    if (kind === 'auction') return submit(() => api('/auctions', { method: 'POST', body: { title: f.title, description: f.description, mode: f.mode, openingBid: +f.openingBid, fixedPrice: f.fixedPrice ? +f.fixedPrice : null, closesAt: new Date(Date.now() + (+f.days || 3) * 864e5), donorAuthorized: f.donorAuthorized, centerId: f.centerId } }), 'Listing is live.');
    if (kind === 'center') return submit(() => api('/centers', { method: 'POST', body: { name: f.title, type: f.type, description: f.description, address: f.address, lat: +f.lat, lng: +f.lng, hours: f.hoursText } }), 'Center submitted. An admin verifies it before it shows on the map.');
  };
  return (
    <Card>
      <Chips options={[{ value: 'distribution', label: 'Food distribution' }, { value: 'shift', label: 'Volunteer shift' }, has('admin', 'center_manager') && { value: 'auction', label: 'Auction / sale' }, { value: 'center', label: 'Collection center' }].filter(Boolean).map((o) => ({ ...o, required: true }))} value={kind} onChange={(v) => v && setKind(v)} />
      <Field label={kind === 'center' ? 'Center name' : 'Title'} value={f.title} onChangeText={set('title')} />
      <Field label="Description" multiline value={f.description} onChangeText={set('description')} />
      {kind === 'center' ? <>
        <Chips label="Type" options={['food_bank', 'shelter', 'community_fridge', 'free_meal', 'collection_center', 'warehouse', 'distribution_hub']} value={f.type} onChange={set('type')} />
        <Field label="Address" value={f.address} onChangeText={set('address')} />
        <Row><View style={{ flex: 1 }}><Field label="Latitude" value={f.lat} onChangeText={set('lat')} keyboardType="numeric" /></View><View style={{ flex: 1 }}><Field label="Longitude" value={f.lng} onChangeText={set('lng')} keyboardType="numeric" /></View></Row>
        <Field label="Hours" value={f.hoursText} onChangeText={set('hoursText')} />
      </> : null}
      {kind === 'distribution' || kind === 'shift' ? <>
        <Chips label="At center" options={(centers || []).map((c) => ({ value: c.id, label: c.name }))} value={f.centerId} onChange={set('centerId')} />
        {!f.centerId ? <><Field label="Or address" value={f.address} onChangeText={set('address')} /><Row><View style={{ flex: 1 }}><Field label="Lat" value={f.lat} onChangeText={set('lat')} /></View><View style={{ flex: 1 }}><Field label="Lng" value={f.lng} onChangeText={set('lng')} /></View></Row></> : null}
        <Row><View style={{ flex: 1 }}><Field label="In days" value={f.days} onChangeText={set('days')} keyboardType="number-pad" /></View><View style={{ flex: 1 }}><Field label="Start hour (0-23)" value={f.hour} onChangeText={set('hour')} keyboardType="number-pad" /></View><View style={{ flex: 1 }}><Field label="Length (h)" value={f.hours} onChangeText={set('hours')} keyboardType="number-pad" /></View></Row>
        {kind === 'distribution' ? <Field label="Capacity (households)" value={f.capacity} onChangeText={set('capacity')} keyboardType="number-pad" /> : <Field label="Volunteer slots" value={f.slots} onChangeText={set('slots')} keyboardType="number-pad" />}
      </> : null}
      {kind === 'auction' ? <>
        <Chips label="Mode" options={[{ value: 'auction', label: 'Timed auction' }, { value: 'fixed', label: 'Fixed price' }]} value={f.mode} onChange={set('mode')} />
        {f.mode === 'auction' ? <Row><View style={{ flex: 1 }}><Field label="Opening bid $" value={f.openingBid} onChangeText={set('openingBid')} keyboardType="decimal-pad" /></View><View style={{ flex: 1 }}><Field label="Closes in days" value={f.days} onChangeText={set('days')} keyboardType="number-pad" /></View></Row>
          : <Field label="Price $" value={f.fixedPrice} onChangeText={set('fixedPrice')} keyboardType="decimal-pad" />}
        <Check label="Donor authorized this item to be sold" value={f.donorAuthorized} onChange={set('donorAuthorized')} />
      </> : null}
      <Button title="Publish" onPress={send} />
    </Card>
  );
}

export function InventoryScreen({ route }) {
  const { data: c, reload } = useApi(`/centers/${route.params.id}`);
  const [f, setF] = useState({ item: '', quantity: '', unit: 'units', expiryDays: '', direction: 'in', note: '' });
  if (!c) return <Loading />;
  return (
    <Screen onRefresh={reload}>
      <H1>{c.name}</H1>
      <H2>Stock</H2>
      {(c.inventory || []).map((i) => (
        <Card key={i.id}>
          <Row style={{ justifyContent: 'space-between' }}><H2 style={{ flex: 1 }}>{i.item}</H2><Text style={{ fontWeight: '900', fontSize: 18, color: i.quantity < 10 ? C.red : C.green }}>{i.quantity} {i.unit}</Text></Row>
          {i.expiry ? <P muted>Expires {new Date(i.expiry).toLocaleDateString()}</P> : null}
        </Card>
      ))}
      {!c.inventory?.length ? <Empty text="No stock recorded." /> : null}
      <Card>
        <H2>Record movement</H2>
        <Chips options={[{ value: 'in', label: '⬇️ Incoming', required: true }, { value: 'out', label: '⬆️ Distributed', required: true }]} value={f.direction} onChange={(v) => v && setF({ ...f, direction: v })} />
        <Field label="Item" value={f.item} onChangeText={(v) => setF({ ...f, item: v })} />
        <Row><View style={{ flex: 1 }}><Field label="Qty" value={f.quantity} onChangeText={(v) => setF({ ...f, quantity: v })} keyboardType="decimal-pad" /></View><View style={{ flex: 1 }}><Field label="Unit" value={f.unit} onChangeText={(v) => setF({ ...f, unit: v })} /></View><View style={{ flex: 1 }}><Field label="Expires (days)" value={f.expiryDays} onChangeText={(v) => setF({ ...f, expiryDays: v })} keyboardType="number-pad" /></View></Row>
        <Button title="Save" onPress={() => submit(() => api(`/centers/${c.id}/inventory`, { method: 'POST', body: { ...f, quantity: +f.quantity, expiry: f.expiryDays ? new Date(Date.now() + +f.expiryDays * 864e5).toISOString().slice(0, 10) : null } }), null, () => { setF({ ...f, item: '', quantity: '' }); reload(); })} />
      </Card>
      <H2>Recent movements</H2>
      {(c.movements || []).slice().reverse().slice(0, 20).map((m, i) => <P key={i} muted>{m.direction === 'in' ? '⬇️' : '⬆️'} {m.quantity} {m.item} · {m.by} · {fmtDate(m.at)}</P>)}
    </Screen>
  );
}
