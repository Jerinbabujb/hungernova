import React, { useState, useEffect } from 'react';
import { View, Text } from 'react-native';
import { Screen, Card, H1, H2, P, C, Row, Badge, Button, Field, Chips, useApi, Loading, ErrorBox, Empty, submit, RequireLogin } from '../ui';
import { api, fmtDate, money, label } from '../api';
import { useAuth } from '../auth';

// ------------------------------------------------------------ Barter & Exchange
export function BarterScreen({ navigation }) {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const { data, error, reload } = useApi(`/barter?q=${encodeURIComponent(q)}${mine ? '&mine=true' : ''}`);
  return (
    <Screen onRefresh={reload}>
      <H1>Barter & Exchange</H1>
      <Card style={{ backgroundColor: C.greenSoft, borderColor: C.greenSoft }}>
        <P>Trade items or services without cash. Exchange is always optional and is never required to receive food or emergency help.</P>
      </Card>
      <Row style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <Button small title="+ New listing" onPress={() => navigation.navigate('BarterNew')} />
        <Button small kind="secondary" title="My proposals & chats" onPress={() => navigation.navigate('Proposals')} />
        {user ? <Button small kind={mine ? 'primary' : 'secondary'} title="My listings" onPress={() => setMine(!mine)} /> : null}
      </Row>
      <Field placeholder="Search offers and wants" value={q} onChangeText={setQ} />
      <ErrorBox error={error} />
      {(data || []).map((l) => <BarterCard key={l.id} l={l} navigation={navigation} user={user} reload={reload} />)}
      {data && !data.length ? <Empty text="No listings yet. Be the first!" /> : null}
    </Screen>
  );
}

function BarterCard({ l, navigation, user, reload }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [handoff, setHandoff] = useState('collection_center');
  const own = user && l.userId === user.id;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}><Text style={{ color: C.muted, fontSize: 12 }}>{l.userName}{l.verifiedUser ? ' ✔︎ verified' : ''} · {l.city || ''}</Text><Badge text={label(l.status)} /></Row>
      <P style={{ marginTop: 6 }}><Text style={{ fontWeight: '800', color: C.green }}>Offers: </Text>{l.offer}</P>
      <P><Text style={{ fontWeight: '800', color: C.orange }}>Wants: </Text>{l.want}</P>
      {l.description ? <P muted>{l.description}</P> : null}
      {l.condition ? <P muted>Condition: {label(l.condition)}</P> : null}
      {own ? (
        <Row style={{ marginTop: 8 }}>{l.status === 'active' ? <Button small kind="secondary" title="Close listing" onPress={() => submit(() => api(`/barter/${l.id}`, { method: 'PATCH', body: { status: 'closed' } }), null, reload)} /> : null}</Row>
      ) : l.status === 'active' ? (
        open ? (
          <View style={{ marginTop: 8 }}>
            <Field placeholder="What will you offer in exchange?" value={text} onChangeText={setText} multiline />
            <Chips label="Handoff" options={[{ value: 'collection_center', label: 'At a collection center' }, { value: 'volunteer_delivery', label: 'Volunteer delivery' }, { value: 'meet_public', label: 'Meet in a public place' }]} value={handoff} onChange={setHandoff} />
            <Button small title="Send proposal" onPress={() => submit(() => api(`/barter/${l.id}/propose`, { method: 'POST', body: { offerText: text, handoff } }), 'Proposal sent!', () => { setOpen(false); navigation.navigate('Proposals'); })} />
          </View>
        ) : <Button small title="Propose exchange" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => (user ? setOpen(true) : navigation.navigate('Tabs', { screen: 'Account' }))} />
      ) : null}
    </Card>
  );
}

export function BarterNewScreen({ navigation }) {
  const auth = useAuth();
  const [f, setF] = useState({ offer: '', want: '', category: 'household', description: '', condition: 'gently_used', city: auth.user?.city || 'Hemet', estimatedValue: '' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <RequireLogin navigation={navigation} {...auth}>
      <Screen>
        <H1>New exchange listing</H1>
        <Field label="I can offer *" placeholder="An item, or a service like yard work or tutoring" value={f.offer} onChangeText={set('offer')} />
        <Field label="I need *" placeholder="An item, service or essential" value={f.want} onChangeText={set('want')} />
        <Chips label="Category" options={['household', 'clothing', 'baby', 'electronics', 'furniture', 'education', 'service', 'other']} value={f.category} onChange={set('category')} />
        <Chips label="Condition (honest disclosure)" options={['new', 'gently_used', 'used_fair', 'service']} value={f.condition} onChange={set('condition')} />
        <Field label="Description" multiline value={f.description} onChangeText={set('description')} />
        <Field label="Optional value guide $" hint="Only a guide, not a guaranteed market price." keyboardType="decimal-pad" value={f.estimatedValue} onChangeText={set('estimatedValue')} />
        <Field label="City" value={f.city} onChangeText={set('city')} />
        <Button title="Post listing" onPress={() => submit(() => api('/barter', { method: 'POST', body: f }), 'Listing posted. Listings are moderated.', () => navigation.goBack())} />
      </Screen>
    </RequireLogin>
  );
}

export function ProposalsScreen({ navigation }) {
  const auth = useAuth();
  const { data, error, reload } = useApi(auth.user ? '/barter-proposals' : null);
  return (
    <RequireLogin navigation={navigation} {...auth}>
      <Screen onRefresh={reload}>
        <H1>Exchange proposals</H1>
        <ErrorBox error={error} />
        {(data || []).map((p) => <ProposalCard key={p.id} p={p} me={auth.user} reload={reload} />)}
        {data && !data.length ? <Empty text="No proposals yet." /> : null}
      </Screen>
    </RequireLogin>
  );
}

function ProposalCard({ p, me, reload }) {
  const [msg, setMsg] = useState('');
  const act = (a, body) => submit(() => api(`/barter-proposals/${p.id}/${a}`, { method: 'POST', body: body || {} }), null, reload);
  const incoming = p.toId === me.id;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}><H2 style={{ flex: 1 }}>{p.listing?.offer} ⇄</H2><Badge text={p.status} /></Row>
      <P muted>{incoming ? `${p.fromName} offers:` : 'You offered:'} {p.offerText}</P>
      <P muted>Handoff: {label(p.handoff)}</P>
      <View style={{ backgroundColor: C.bg, borderRadius: 10, padding: 8, marginVertical: 8 }}>
        {(p.messages || []).map((m) => <Text key={m.id} style={{ marginBottom: 4 }}><Text style={{ fontWeight: '700' }}>{m.fromId === me.id ? 'You' : m.fromName}: </Text>{m.text}</Text>)}
      </View>
      <Row><View style={{ flex: 1 }}><Field placeholder="Message…" value={msg} onChangeText={setMsg} /></View><Button small title="Send" onPress={() => { act('message', { text: msg }); setMsg(''); }} style={{ marginBottom: 12 }} /></Row>
      <Row style={{ flexWrap: 'wrap' }}>
        {incoming && p.status === 'pending' ? <><Button small title="Accept" onPress={() => act('accept')} /><Button small kind="secondary" title="Decline" onPress={() => act('decline')} /></> : null}
        {!incoming && p.status === 'pending' ? <Button small kind="secondary" title="Cancel" onPress={() => act('cancel')} /> : null}
        {p.status === 'accepted' ? <Button small title="Mark completed" onPress={() => act('complete')} /> : null}
        {['accepted', 'pending'].includes(p.status) ? <Button small kind="danger" title="Report problem" onPress={() => act('dispute', { reason: 'Reported from app' })} /> : null}
      </Row>
    </Card>
  );
}

// ------------------------------------------------------------ Auctions & resale
function useCountdown(iso) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  if (!iso) return '';
  const ms = new Date(iso) - Date.now();
  if (ms <= 0) return 'Closed';
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4), s = Math.floor((ms % 6e4) / 1000);
  return d ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s}s`;
}
const Countdown = ({ iso }) => <Text style={{ fontWeight: '800', color: C.orange }}>⏱ {useCountdown(iso)}</Text>;

export function AuctionsScreen({ navigation }) {
  const { data, error, reload } = useApi('/auctions');
  return (
    <Screen onRefresh={reload}>
      <H1>Auctions & Resale</H1>
      <P muted style={{ marginBottom: 10 }}>Donated items not needed for direct distribution are sold here. All proceeds are recorded and fund the mission.</P>
      <Button small kind="secondary" title="My orders" onPress={() => navigation.navigate('Orders')} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
      <ErrorBox error={error} />
      {(data || []).map((a) => (
        <Card key={a.id} onPress={() => navigation.navigate('AuctionDetail', { id: a.id })}>
          <Row style={{ justifyContent: 'space-between' }}><H2 style={{ flex: 1 }}>{a.title}</H2><Badge text={a.mode === 'fixed' ? 'Buy now' : 'Auction'} color={a.mode === 'fixed' ? C.blue : C.orange} bg={a.mode === 'fixed' ? C.blueSoft : C.orangeSoft} /></Row>
          <P muted>{label(a.condition)} · {a.purpose}</P>
          <Row style={{ marginTop: 6, justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 18, fontWeight: '900', color: C.green }}>{a.mode === 'fixed' ? money(a.fixedPrice) : money(a.currentBid || a.openingBid)}</Text>
            {a.mode === 'auction' ? <View style={{ alignItems: 'flex-end' }}><Countdown iso={a.closesAt} /><Text style={{ color: C.muted, fontSize: 12 }}>{a.bidCount} bids</Text></View> : null}
          </Row>
        </Card>
      ))}
      {data && !data.length ? <Empty text="No live listings right now." /> : null}
    </Screen>
  );
}

export function AuctionDetailScreen({ route, navigation }) {
  const { user } = useAuth();
  const { data: a, reload } = useApi(`/auctions/${route.params.id}`);
  const [amt, setAmt] = useState('');
  if (!a) return <Loading />;
  return (
    <Screen onRefresh={reload}>
      <H1>{a.title}</H1>
      <Row style={{ marginBottom: 10 }}><Badge text={label(a.condition)} /><Badge text={a.status} color={C.muted} bg={C.line} /></Row>
      <Card>
        <P>{a.description}</P>
        {a.conditionReport ? <P style={{ marginTop: 6 }}>🔎 Condition report: {a.conditionReport}</P> : null}
        <P>🚚 Fulfillment: {label(a.fulfillment)}</P>
        <P>💚 Purpose: {a.purpose}</P>
        {a.terms ? <P muted style={{ marginTop: 6 }}>Terms: {a.terms}</P> : null}
        <P muted style={{ marginTop: 6 }}>Donor authorized this sale. Proceeds are recorded transparently in impact reports.</P>
      </Card>
      {a.status !== 'live' ? <Card><H2>{a.status === 'sold' ? `Sold for ${money(a.salePrice)}` : 'Closed'}</H2></Card> : a.mode === 'fixed' ? (
        <Card><H2>{money(a.fixedPrice)}</H2>
          <Button title="Buy now" onPress={() => (user ? submit(() => api(`/auctions/${a.id}/buy`, { method: 'POST', body: {} }), 'Reserved! Complete the demo payment in My orders.', () => navigation.navigate('Orders')) : navigation.navigate('Tabs', { screen: 'Account' }))} /></Card>
      ) : (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}><H2>{a.currentBid ? `Current: ${money(a.currentBid)}` : 'No bids yet'}</H2><Countdown iso={a.closesAt} /></Row>
          <P muted>Opening bid {money(a.openingBid)} · increment {money(a.increment)}{a.reservePrice ? ' · reserve price set' : ''}</P>
          <Field label={`Your bid (min ${money(a.minNextBid)})`} keyboardType="decimal-pad" value={amt} onChangeText={setAmt} placeholder={String(a.minNextBid)} />
          <Button title="Place bid" onPress={() => (user ? submit(() => api(`/auctions/${a.id}/bid`, { method: 'POST', body: { amount: +(amt || a.minNextBid) } }), 'Bid placed! We will notify you if you are outbid.', () => { setAmt(''); reload(); }) : navigation.navigate('Tabs', { screen: 'Account' }))} />
          <H2 style={{ marginTop: 14 }}>Bid history</H2>
          {(a.bids || []).map((b, i) => <P key={i} muted>{money(b.amount)} · {b.bidder} · {fmtDate(b.at)}</P>)}
          {!a.bids?.length ? <P muted>No bids yet.</P> : null}
        </Card>
      )}
    </Screen>
  );
}

export function OrdersScreen({ navigation }) {
  const auth = useAuth();
  const { data, reload } = useApi(auth.user ? '/orders' : null);
  const [card, setCard] = useState('4242 4242 4242 4242');
  return (
    <RequireLogin navigation={navigation} {...auth}>
      <Screen onRefresh={reload}>
        <H1>My orders</H1>
        {(data || []).map((o) => (
          <Card key={o.id}>
            <Row style={{ justifyContent: 'space-between' }}><H2 style={{ flex: 1 }}>{o.item?.title}</H2><Badge text={label(o.status)} /></Row>
            <P>{money(o.amount)} · {label(o.fulfillment)}</P>
            {o.status === 'awaiting_payment' ? <>
              <Field label="Test card (demo, no real charge)" value={card} onChangeText={setCard} />
              <Row><Button small title="Pay (demo)" onPress={() => submit(() => api(`/orders/${o.id}/pay`, { method: 'POST', body: { cardNumber: card } }), 'Paid (demo). Pickup details will follow.', reload)} />
                <Button small kind="secondary" title="Cancel" onPress={() => submit(() => api(`/orders/${o.id}/cancel`, { method: 'POST' }), null, reload)} /></Row>
            </> : null}
            {o.status === 'paid' ? <Button small kind="danger" title="Report a problem" style={{ alignSelf: 'flex-start', marginTop: 6 }} onPress={() => submit(() => api(`/orders/${o.id}/dispute`, { method: 'POST', body: { reason: 'From app' } }), 'Dispute opened. Support will contact you.', reload)} /> : null}
          </Card>
        ))}
        {data && !data.length ? <Empty text="No orders yet." /> : null}
      </Screen>
    </RequireLogin>
  );
}
