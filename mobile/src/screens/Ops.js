import React, { useState } from 'react';
import { View, Text, Linking } from 'react-native';
import * as Location from 'expo-location';
import { Screen, Card, H1, H2, P, C, Row, Badge, Button, Field, Chips, useApi, Loading, ErrorBox, Empty, submit, RequireLogin } from '../ui';
import MapView from '../MapView';
import { api, fmtDate, label } from '../api';
import { useAuth } from '../auth';

const PR = { emergency: [C.red, C.redSoft], high: [C.orange, C.orangeSoft], normal: [C.green, C.greenSoft], low: [C.muted, C.line] };
const NEXT = { assigned: 'en_route_pickup', en_route_pickup: 'picked_up', picked_up: 'en_route_dropoff', en_route_dropoff: 'delivered' };
const NEXT_LABEL = { assigned: 'Start: heading to pickup', en_route_pickup: 'Picked up', picked_up: 'Heading to drop-off', en_route_dropoff: 'Mark delivered' };

export function DeliveriesScreen({ navigation }) {
  const auth = useAuth();
  const [scope, setScope] = useState('all');
  const ok = auth.has('driver', 'volunteer', 'center_manager');
  const { data, error, reload } = useApi(auth.user && ok ? `/tasks${scope === 'mine' ? '?scope=mine' : ''}` : null, [scope]);
  const route = useApi(auth.user && ok && scope === 'mine' ? '/tasks/route' : null, [scope]);
  if (auth.user && !ok) {
    return (
      <Screen><H1>Deliver with HungerNova</H1><Card><P>Become a volunteer driver to pick up donations and deliver food and goods.</P>
        <Button title="Become a driver" style={{ marginTop: 10 }} onPress={() => submit(() => api('/me', { method: 'PATCH', body: { addRoles: ['driver'] } }), 'You are now a volunteer driver!', auth.refresh)} /></Card></Screen>
    );
  }
  const stops = route.data?.route || [];
  return (
    <RequireLogin navigation={navigation} {...auth}>
      <Screen onRefresh={() => { reload(); route.reload(); }}>
        <H1>Driver dashboard</H1>
        <Chips options={[{ value: 'all', label: 'Available & mine', required: true }, { value: 'mine', label: 'My route', required: true }]} value={scope} onChange={(v) => v && setScope(v)} />
        {auth.has('admin', 'center_manager') ? <Button small kind="secondary" title="⚡ Auto-assign open tasks to nearest drivers" style={{ marginBottom: 12 }} onPress={() => submit(() => api('/tasks/auto-assign', { method: 'POST' }), (r) => r.assigned.length ? r.assigned.map((a) => `${a.task} → ${a.driver}`).join('\n') : 'No open tasks or drivers with a location.', reload)} /> : null}
        {scope === 'mine' && stops.length ? (
          <>
            <MapView points={stops.map((s, i) => ({ id: s.taskId, lat: s.lat, lng: s.lng, title: `${i + 1}. ${s.type === 'pickup' ? 'Pick up' : 'Drop off'}`, sub: s.address || s.name, kind: s.type, n: i + 1 }))} route={[route.data.start, ...stops]} onSelect={(id) => navigation.navigate('TaskDetail', { id })} height={260} />
            <Card><H2>Optimized route · {route.data.totalMiles} mi</H2>{stops.map((s, i) => <P key={i}>{i + 1}. {s.type === 'pickup' ? '⬆️ Pick up' : '⬇️ Drop off'}: {s.name || s.address} ({s.legMiles} mi)</P>)}
              <Button small title="Open in Google Maps" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => Linking.openURL(`https://www.google.com/maps/dir/${stops.map((s) => `${s.lat},${s.lng}`).join('/')}`)} /></Card>
          </>
        ) : null}
        <ErrorBox error={error} />
        {(data || []).map((t) => (
          <Card key={t.id} onPress={() => navigation.navigate('TaskDetail', { id: t.id })}>
            <Row style={{ justifyContent: 'space-between' }}><Badge text={label(t.kind)} color={C.blue} bg={C.blueSoft} /><Badge text={t.priority} color={(PR[t.priority] || PR.normal)[0]} bg={(PR[t.priority] || PR.normal)[1]} /></Row>
            <H2 style={{ marginTop: 6 }}>{t.title}</H2>
            {t.pickup ? <P muted>⬆️ {t.pickup.name || t.pickup.address}</P> : null}
            {t.dropoff ? <P muted>⬇️ {t.dropoff.name || t.dropoff.address}</P> : null}
            {t.special ? <P style={{ color: C.orange }}>⚠️ {t.special}</P> : null}
            <Row style={{ marginTop: 6, justifyContent: 'space-between' }}><Badge text={label(t.status)} color={C.muted} bg={C.line} />{t.assigneeName ? <Text style={{ color: C.muted }}>👤 {t.assigneeName}</Text> : null}</Row>
            {t.status === 'open' ? <Button small title="Accept task" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => submit(() => api(`/tasks/${t.id}/accept`, { method: 'POST', body: {} }), 'Task accepted. See My route.', reload)} /> : null}
          </Card>
        ))}
        {data && !data.length ? <Empty text="No tasks right now. Thanks for being ready!" /> : null}
      </Screen>
    </RequireLogin>
  );
}

export function TaskDetailScreen({ route, navigation }) {
  const { user, has } = useAuth();
  const { data, reload } = useApi('/tasks');
  const [proof, setProof] = useState({ recipientName: '', proofNote: '' });
  const t = (data || []).find((x) => x.id === route.params.id);
  if (!t) return <Loading />;
  const mine = t.assigneeId === user?.id || has('admin', 'center_manager');
  const advance = async (status) => {
    let coords = {};
    try { const p = await Location.getLastKnownPositionAsync(); if (p) coords = { lat: p.coords.latitude, lng: p.coords.longitude }; } catch {}
    submit(() => api(`/tasks/${t.id}/status`, { method: 'POST', body: { status, ...proof, ...coords } }), status === 'delivered' ? 'Delivered! Thank you. 1 service hour added.' : null, reload);
  };
  const pts = [t.pickup && { ...t.pickup, title: 'Pickup', kind: 'pickup', n: 1 }, t.dropoff && { ...t.dropoff, title: 'Drop-off', kind: 'dropoff', n: 2 }].filter((p) => p && p.lat != null);
  return (
    <Screen onRefresh={reload}>
      {pts.length ? <MapView points={pts} route={pts} height={220} /> : null}
      <H1>{t.title}</H1>
      <Card>
        {t.pickup ? <><H2>⬆️ Pickup</H2><P>{t.pickup.name || ''} {t.pickup.address}</P>{t.pickup.lat ? <Button small kind="secondary" title="Navigate" style={{ alignSelf: 'flex-start', marginVertical: 6 }} onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${t.pickup.lat},${t.pickup.lng}`)} /> : null}</> : null}
        {t.dropoff ? <><H2>⬇️ Drop-off</H2><P>{t.dropoff.name || ''} {t.dropoff.address}</P>{t.dropoff.lat ? <Button small kind="secondary" title="Navigate" style={{ alignSelf: 'flex-start', marginVertical: 6 }} onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${t.dropoff.lat},${t.dropoff.lng}`)} /> : null}</> : null}
        {t.special ? <P style={{ color: C.orange, marginTop: 6 }}>⚠️ {t.special}</P> : null}
      </Card>
      <Card>
        <H2>Status: {label(t.status)}</H2>
        {(t.timeline || []).map((e, i) => <P key={i} muted>• {label(e.status)} · {fmtDate(e.at)}{e.by ? ` · ${e.by}` : ''}{e.note ? ` · ${e.note}` : ''}</P>)}
        {t.proof ? <P style={{ marginTop: 6 }}>✅ Proof: {t.proof.recipientName} {t.proof.note}</P> : null}
      </Card>
      {t.status === 'open' ? <Button title="Accept task" onPress={() => submit(() => api(`/tasks/${t.id}/accept`, { method: 'POST', body: {} }), 'Accepted', reload)} /> : null}
      {mine && NEXT[t.status] ? (
        <Card>
          {NEXT[t.status] === 'delivered' ? <>
            <H2>Proof of delivery</H2>
            <Field label="Received by" value={proof.recipientName} onChangeText={(v) => setProof({ ...proof, recipientName: v })} />
            <Field label="Note" placeholder="e.g. Left with front desk" value={proof.proofNote} onChangeText={(v) => setProof({ ...proof, proofNote: v })} />
          </> : null}
          <Button title={NEXT_LABEL[t.status]} onPress={() => advance(NEXT[t.status])} />
          <Button small kind="ghost" title="Report a problem / can't complete" onPress={() => advance('failed')} style={{ marginTop: 6 }} />
        </Card>
      ) : null}
    </Screen>
  );
}

export function VolunteerScreen({ navigation }) {
  const auth = useAuth();
  const { data, error, reload } = useApi('/shifts');
  const [edit, setEdit] = useState(false);
  const [p, setP] = useState({ availability: auth.user?.availability || '', serviceArea: auth.user?.serviceArea || '', preferredTasks: auth.user?.preferredTasks || [] });
  return (
    <Screen onRefresh={reload}>
      <H1>Volunteer</H1>
      {auth.user ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}><H2>Your service: {auth.user.volunteerHours || 0} hours</H2><Button small kind="ghost" title={edit ? 'Close' : 'Edit profile'} onPress={() => setEdit(!edit)} /></Row>
          {edit ? <>
            <Field label="Availability" placeholder="e.g. Saturdays, weekday evenings" value={p.availability} onChangeText={(v) => setP({ ...p, availability: v })} />
            <Field label="Service area" placeholder="e.g. Hemet, San Jacinto" value={p.serviceArea} onChangeText={(v) => setP({ ...p, serviceArea: v })} />
            <Chips label="Preferred tasks" multi options={['food packing', 'delivery', 'clothing sorting', 'furniture pickup', 'electronics collection', 'distribution', 'outreach', 'translation']} value={p.preferredTasks} onChange={(v) => setP({ ...p, preferredTasks: v })} />
            <Button small title="Save" onPress={() => submit(() => api('/me', { method: 'PATCH', body: { ...p, addRoles: ['volunteer'] } }), 'Saved', () => { setEdit(false); auth.refresh(); })} />
          </> : <P muted>{auth.user.availability || 'Add your availability and favorite tasks.'}</P>}
        </Card>
      ) : <Card><P>Sign in to sign up for shifts and track your hours.</P></Card>}
      <Card style={{ backgroundColor: C.greenSoft, borderColor: C.greenSoft }}>
        <H2>Other ways to help</H2>
        <P>• Drive: pick up and deliver donations (Deliveries)</P><P>• Share a campaign with friends</P><P>• Offer a skill on the Barter board (repairs, tutoring)</P><P>• Tell neighbors about free food on the map</P>
        <Button small kind="secondary" title="🚗 Driver dashboard" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => navigation.navigate('Deliveries')} />
      </Card>
      <H2>Upcoming shifts</H2>
      <ErrorBox error={error} />
      {(data || []).map((s) => (
        <Card key={s.id}>
          <Row style={{ justifyContent: 'space-between' }}><H2 style={{ flex: 1 }}>{s.title}</H2>{s.signedUp ? <Badge text="✓ Signed up" /> : <Badge text={`${s.slots - s.filled} spots`} color={C.orange} bg={C.orangeSoft} />}</Row>
          <P muted>🗓 {fmtDate(s.startsAt)} – {new Date(s.endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</P>
          <P muted>📍 {s.centerName || s.address}</P>
          {s.training ? <P style={{ marginTop: 4 }}>🎓 {s.training}</P> : null}
          {s.safety ? <P>🦺 {s.safety}</P> : null}
          <Button small kind={s.signedUp ? 'secondary' : 'primary'} title={s.signedUp ? 'Cancel signup' : 'Sign up'} style={{ marginTop: 8, alignSelf: 'flex-start' }}
            onPress={() => (auth.user ? submit(() => api(`/shifts/${s.id}/signup`, { method: 'POST' }), (r) => (r.signedUp ? 'You are signed up! Check the safety notes.' : 'Signup cancelled.'), reload) : navigation.navigate('Tabs', { screen: 'Account' }))} />
        </Card>
      ))}
      {data && !data.length ? <Empty text="No upcoming shifts." /> : null}
    </Screen>
  );
}
