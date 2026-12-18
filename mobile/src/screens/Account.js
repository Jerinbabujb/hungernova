import React, { useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { Screen, Card, H1, H2, P, C, Row, Badge, Button, Field, Chips, useApi, Empty, submit } from '../ui';
import { api, getServer, setServer, money, label, fmtDate } from '../api';
import { useAuth } from '../auth';

const ROLE_OPTS = [
  { value: 'recipient', label: 'Need help' }, { value: 'donor', label: 'Donor' }, { value: 'volunteer', label: 'Volunteer' },
  { value: 'driver', label: 'Driver' }, { value: 'buyer', label: 'Auction buyer' }, { value: 'business', label: 'Business / restaurant*' },
  { value: 'organization', label: 'Nonprofit*' }, { value: 'center_manager', label: 'Collection center*' }, { value: 'recovery_counselor', label: 'Recovery counselor*' },
];
const DEMO = ['admin', 'center', 'org', 'business', 'donor', 'driver', 'volunteer', 'recipient', 'counselor'];

function ServerBox() {
  const [url, setUrl] = useState(getServer());
  const [status, setStatus] = useState('');
  const test = async () => {
    await setServer(url);
    setUrl(getServer());
    try { await api('/health'); setStatus('✅ Connected'); } catch (e) { setStatus('❌ ' + e.message); }
  };
  return (
    <Card>
      <H2>Server</H2>
      <P muted>The address of the HungerNova API on your computer, e.g. http://192.168.1.20:4000 (same Wi-Fi as your phone).</P>
      <Field value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <Button small title="Save & test" onPress={test} style={{ alignSelf: 'flex-start' }} />
      {status ? <P style={{ marginTop: 6 }}>{status}</P> : null}
    </Card>
  );
}

export function AccountScreen({ navigation }) {
  const auth = useAuth();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '', phone: '', roles: ['recipient'], orgName: '', city: 'Hemet', zip: '' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const [busy, setBusy] = useState(false);

  if (auth.user) return <ProfileScreen navigation={navigation} />;

  const go = async (fn) => { setBusy(true); try { await fn(); } catch (e) { Alert.alert('Oops', e.message); } setBusy(false); };
  return (
    <Screen>
      <H1>{mode === 'login' ? 'Sign in' : 'Create a free account'}</H1>
      <Chips options={[{ value: 'login', label: 'Sign in', required: true }, { value: 'register', label: 'Register', required: true }]} value={mode} onChange={(v) => v && setMode(v)} />
      {mode === 'register' ? <>
        <Field label="Full name" value={f.name} onChangeText={set('name')} />
        <Chips label="I want to… (pick any)" multi options={ROLE_OPTS} value={f.roles} onChange={set('roles')} />
        <P muted style={{ marginTop: -6, marginBottom: 12, fontSize: 12 }}>* Needs admin verification before those features unlock.</P>
        {f.roles.some((r) => ['business', 'organization', 'center_manager', 'recovery_counselor'].includes(r)) ? <Field label="Organization name" value={f.orgName} onChangeText={set('orgName')} /> : null}
        <Field label="Phone (optional)" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
        <Row><View style={{ flex: 1 }}><Field label="City" value={f.city} onChangeText={set('city')} /></View><View style={{ flex: 1 }}><Field label="ZIP" value={f.zip} onChangeText={set('zip')} keyboardType="number-pad" /></View></Row>
      </> : null}
      <Field label="Email" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Password" value={f.password} onChangeText={set('password')} secureTextEntry />
      <Button loading={busy} title={mode === 'login' ? 'Sign in' : 'Create account'} onPress={() => go(() => (mode === 'login' ? auth.login(f.email, f.password) : auth.register(f)))} />

      <Card style={{ marginTop: 16 }}>
        <H2>Try a demo role</H2>
        <P muted>One tap to explore as each role (password demo123).</P>
        <Row style={{ flexWrap: 'wrap', marginTop: 8 }}>
          {DEMO.map((d) => <Button key={d} small kind="secondary" title={label(d === 'center' ? 'center manager' : d === 'org' ? 'nonprofit' : d)} onPress={() => go(() => auth.login(`${d}@hungernova.org`, 'demo123'))} />)}
        </Row>
      </Card>
      <ServerBox />
    </Screen>
  );
}

function ProfileScreen({ navigation }) {
  const { user, logout, notifications, refresh, has } = useAuth();
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <Screen onRefresh={refresh}>
      <H1>{user.name}</H1>
      <P muted>{user.email}{user.orgName ? ' · ' + user.orgName : ''}</P>
      <Row style={{ flexWrap: 'wrap', marginVertical: 10 }}>
        {user.roles.map((r) => <Badge key={r} text={label(r)} />)}
        {!user.verified ? <Badge text="Verification pending" color={C.orange} bg={C.orangeSoft} /> : <Badge text="✓ Verified" color={C.blue} bg={C.blueSoft} />}
      </Row>
      {has('admin', 'center_manager', 'recovery_counselor', 'organization') ? <Button title="⚙️ Staff dashboard" onPress={() => navigation.navigate('Admin')} style={{ marginBottom: 12 }} /> : null}
      <Card onPress={() => navigation.navigate('Activity')}><H2>📦 My activity</H2><P muted>Requests, donations, receipts and their status</P></Card>
      <Card onPress={() => navigation.navigate('Notifications')}><H2>🔔 Notifications {unread ? `(${unread} new)` : ''}</H2><P muted>{notifications[0]?.text || 'No notifications yet'}</P></Card>
      <Card onPress={() => navigation.navigate('Proposals')}><H2>🔄 Exchange chats</H2></Card>
      <Card onPress={() => navigation.navigate('Orders')}><H2>🔨 My auction orders</H2></Card>
      <Card>
        <H2>Add a role</H2>
        <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
          {ROLE_OPTS.filter((r) => !user.roles.includes(r.value)).map((r) => <Button key={r.value} small kind="secondary" title={'+ ' + r.label} onPress={() => submit(() => api('/me', { method: 'PATCH', body: { addRoles: [r.value] } }), r.label.includes('*') ? 'Added. An admin will verify it.' : 'Role added.', refresh)} />)}
        </Row>
      </Card>
      <Card onPress={() => navigation.navigate('Support')}><H2>ℹ️ Support, about & legal</H2></Card>
      <ServerBox />
      <Button kind="secondary" title="Sign out" onPress={logout} />
    </Screen>
  );
}

export function NotificationsScreen() {
  const { notifications, refresh } = useAuth();
  React.useEffect(() => { api('/me/notifications/read', { method: 'POST' }).catch(() => {}); }, []);
  return (
    <Screen onRefresh={refresh}>
      {notifications.map((n) => <Card key={n.id} style={!n.read && { borderColor: C.green }}><P>{n.text}</P><P muted style={{ fontSize: 12 }}>{fmtDate(n.createdAt)}</P></Card>)}
      {!notifications.length ? <Empty text="No notifications yet." /> : null}
    </Screen>
  );
}

export function ActivityScreen() {
  const reqs = useApi('/food-requests');
  const goods = useApi('/goods?mine=true');
  const food = useApi('/food-donations?mine=true');
  const money_ = useApi('/donations');
  const rec = useApi('/recovery/requests');
  const { has } = useAuth();
  const staff = has('admin', 'center_manager', 'organization');
  return (
    <Screen onRefresh={() => { reqs.reload(); goods.reload(); food.reload(); money_.reload(); }}>
      <H2>🥫 {staff ? 'Food requests (all, privacy-limited)' : 'My food requests'}</H2>
      {(reqs.data || []).slice(0, staff ? 30 : 99).map((r) => <Card key={r.id}><Row style={{ justifyContent: 'space-between' }}><P>{staff ? `${r.requester} · ` : ''}Household of {r.householdSize} · {label(r.preference)}</P><Badge text={label(r.status)} /></Row><P muted>{fmtDate(r.createdAt)} · {r.urgency}</P></Card>)}
      {reqs.data && !reqs.data.length ? <Empty text="None yet." /> : null}
      <H2>👕 Goods I donated</H2>
      {(goods.data || []).map((g) => <Card key={g.id}><Row style={{ justifyContent: 'space-between' }}><P style={{ flex: 1 }}>{g.title}</P><Badge text={label(g.status)} /></Row><P muted>Receipt #{g.receiptNo}</P>{(g.history || []).map((h, i) => <P key={i} muted style={{ fontSize: 12 }}>• {label(h.status)} {h.note ? '· ' + h.note : ''} · {fmtDate(h.at)}</P>)}</Card>)}
      {goods.data && !goods.data.length ? <Empty text="None yet." /> : null}
      <H2>🍎 Food I donated</H2>
      {(food.data || []).map((d) => <Card key={d.id}><Row style={{ justifyContent: 'space-between' }}><P style={{ flex: 1 }}>{d.title}</P><Badge text={label(d.status)} /></Row></Card>)}
      {food.data && !food.data.length ? <Empty text="None yet." /> : null}
      <H2>💚 Money donations</H2>
      {(money_.data || []).slice(0, 30).map((d) => <Card key={d.id}><Row style={{ justifyContent: 'space-between' }}><P>{money(d.amount)} · {d.campaignTitle || label(d.fund)}</P><Badge text={d.status} color={d.status === 'succeeded' ? C.green : C.red} bg={d.status === 'succeeded' ? C.greenSoft : C.redSoft} /></Row><P muted>{d.receiptNo ? 'Receipt ' + d.receiptNo + ' · ' : ''}{fmtDate(d.createdAt)}{d.recurring === 'monthly' ? ' · monthly' : ''}</P></Card>)}
      {money_.data && !money_.data.length ? <Empty text="None yet." /> : null}
      {!has('recovery_counselor') && rec.data?.length ? <><H2>🤝 My recovery requests</H2>{rec.data.map((r) => <Card key={r.id}><P>{label(r.helpType || 'support')} · {label(r.status)}</P></Card>)}</> : null}
    </Screen>
  );
}

export function SupportScreen() {
  const { data: impact } = useApi('/impact');
  const [f, setF] = useState({ subject: '', message: '', email: '' });
  return (
    <Screen>
      <H1>Support</H1>
      <Card>
        <H2>Contact us</H2>
        <Field label="Subject" value={f.subject} onChangeText={(v) => setF({ ...f, subject: v })} />
        <Field label="Message" multiline value={f.message} onChangeText={(v) => setF({ ...f, message: v })} />
        <Field label="Email (if not signed in)" value={f.email} onChangeText={(v) => setF({ ...f, email: v })} autoCapitalize="none" />
        <Button title="Send" onPress={() => submit(() => api('/tickets', { method: 'POST', body: f }), (t) => `Ticket received (routed to ${label(t.routedTo)}).`, () => setF({ subject: '', message: '', email: '' }))} />
      </Card>
      <Card><H2>About HungerNova</H2><P>A community and technology network that helps people get free food, clothing, household essentials and recovery support, while reducing waste and funding charitable services. We start in Hemet, California and grow from there.</P><P style={{ marginTop: 6, fontWeight: '700', color: C.green }}>A world where no one goes hungry, and everyone has something to give.</P></Card>
      {impact ? <Card><H2>Impact report</H2>{Object.entries(impact).filter(([k]) => k !== 'note').map(([k, v]) => <Row key={k} style={{ justifyContent: 'space-between' }}><P muted>{label(k.replace(/([A-Z])/g, ' $1').toLowerCase())}</P><P style={{ fontWeight: '700' }}>{/proceeds|raised/i.test(k) ? money(v) : Math.round(v).toLocaleString()}</P></Row>)}<P muted style={{ fontSize: 12, marginTop: 6 }}>{impact.note}</P></Card> : null}
      <Card><H2>Our promises</H2>
        <P>• Food and emergency help never require payment, barter or volunteering.</P>
        <P>• Recipient information is private and shared only to deliver help.</P>
        <P>• Donated goods are sold only with donor authorization; proceeds are reported.</P>
        <P>• Restricted donations are used only for their campaign.</P>
      </Card>
      <Card><H2>Legal (prototype)</H2>
        <P muted>This is a free prototype. Payments are simulated and no money is charged. Before launch: nonprofit registration, charitable solicitation, tax, food-safety (e.g. Good Samaritan protections), product-safety, insurance, privacy and consumer-protection review are required, and a payment provider must approve the business model.</P>
      </Card>
    </Screen>
  );
}
