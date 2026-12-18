import React, { useState } from 'react';
import { View, Text, Share } from 'react-native';
import { Screen, Card, H1, H2, P, C, Row, Badge, Button, Field, Chips, Check, Progress, useApi, Loading, ErrorBox, Empty, submit, RequireLogin } from '../ui';
import { api, fmtDate, money, label, getServer } from '../api';
import { useAuth } from '../auth';

const EMOJI = { food: '🥫', clothing: '🧥', home: '🛏️' };

export function CampaignsScreen({ navigation }) {
  const { has } = useAuth();
  const { data, error, reload } = useApi('/campaigns');
  return (
    <Screen onRefresh={reload}>
      <H1>Donate money</H1>
      <Card style={{ backgroundColor: C.green, borderColor: C.green }}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>General hunger-relief fund</Text>
        <Text style={{ color: '#d6f0e1', marginVertical: 6 }}>Goes wherever the need is greatest.</Text>
        <Button kind="secondary" title="Give now" onPress={() => navigation.navigate('Checkout', {})} />
      </Card>
      <Row style={{ justifyContent: 'space-between', marginVertical: 6 }}>
        <H2>Campaigns</H2>
        {has('organization', 'center_manager') ? <Button small title="+ Start a campaign" onPress={() => navigation.navigate('CampaignNew')} /> : null}
      </Row>
      <ErrorBox error={error} />
      {(data || []).map((c) => (
        <Card key={c.id} onPress={() => navigation.navigate('CampaignDetail', { id: c.id })}>
          <Row><Text style={{ fontSize: 30 }}>{EMOJI[c.image] || '💚'}</Text><View style={{ flex: 1 }}><H2>{c.title}</H2><P muted>by {c.organizerName}</P></View></Row>
          {c.status !== 'active' ? <Badge text={label(c.status)} color={C.orange} bg={C.orangeSoft} /> : null}
          <Progress percent={c.percent} />
          <Row style={{ justifyContent: 'space-between' }}><Text style={{ fontWeight: '800' }}>{money(c.raised)} <Text style={{ color: C.muted, fontWeight: '400' }}>of {money(c.goal)}</Text></Text><Text style={{ color: C.muted }}>{c.donorCount} donors</Text></Row>
        </Card>
      ))}
      <Button kind="secondary" title="🏢 Corporate sponsorship" onPress={() => navigation.navigate('Partners')} />
    </Screen>
  );
}

export function CampaignDetailScreen({ route, navigation }) {
  const { data: c, reload } = useApi(`/campaigns/${route.params.id}`);
  const { user, has } = useAuth();
  const [update, setUpdate] = useState('');
  if (!c) return <Loading />;
  const owner = user && (c.organizerId === user.id || has('admin'));
  return (
    <Screen onRefresh={reload}>
      <Text style={{ fontSize: 50, textAlign: 'center' }}>{EMOJI[c.image] || '💚'}</Text>
      <H1>{c.title}</H1>
      <P muted>by {c.organizerName}{c.verificationDocs ? ' · ✔︎ verified organizer' : ''}</P>
      <Card style={{ marginTop: 10 }}>
        <Progress percent={c.percent} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: C.green }}>{money(c.raised)} <Text style={{ fontSize: 14, color: C.muted, fontWeight: '500' }}>raised of {money(c.goal)}</Text></Text>
        <P muted>{c.donorCount} donors{c.deadline ? ` · ends ${new Date(c.deadline).toLocaleDateString()}` : ''}</P>
        <Row style={{ marginTop: 10 }}>
          <Button title="Donate" onPress={() => navigation.navigate('Checkout', { campaignId: c.id, title: c.title })} style={{ flex: 1 }} />
          <Button kind="secondary" title="Share" onPress={() => Share.share({ message: `Support "${c.title}" on HungerNova: ${getServer()}/campaigns/${c.id}` })} />
        </Row>
      </Card>
      <Card><H2>Story</H2><P>{c.story}</P></Card>
      {c.useOfFunds ? <Card><H2>Use of funds</H2><P>{c.useOfFunds}</P><P muted style={{ marginTop: 6 }}>Restricted donation: used only for this campaign.</P></Card> : null}
      <Card>
        <H2>Updates</H2>
        {(c.updates || []).slice().reverse().map((u, i) => <View key={i} style={{ marginBottom: 8 }}><P muted style={{ fontSize: 12 }}>{fmtDate(u.at)}</P><P>{u.text}</P></View>)}
        {!c.updates?.length ? <P muted>No updates yet.</P> : null}
        {owner ? <><Field placeholder="Post an update to donors" value={update} onChangeText={setUpdate} multiline /><Button small title="Post update" onPress={() => submit(() => api(`/campaigns/${c.id}`, { method: 'PATCH', body: { update } }), 'Posted', () => { setUpdate(''); reload(); })} /></> : null}
      </Card>
      <Card><H2>Recent donors</H2>{(c.recentDonors || []).map((d, i) => <P key={i}>{d.name} · {money(d.amount)}</P>)}</Card>
    </Screen>
  );
}

export function DonateScreen({ route, navigation }) {
  const { user } = useAuth();
  const cid = route.params?.campaignId;
  const [f, setF] = useState({ amount: '25', recurring: 'once', anonymous: false, recognitionConsent: false, name: user?.name || '', email: user?.email || '', cardNumber: '4242 4242 4242 4242', exp: '12/30', cvc: '123' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Screen>
      <H1>{cid ? route.params.title : 'Donate to the general fund'}</H1>
      <Chips label="Amount" options={['10', '25', '50', '100', '250'].map((v) => ({ value: v, label: '$' + v }))} value={f.amount} onChange={(v) => v && set('amount')(v)} />
      <Field label="Or custom amount ($)" keyboardType="decimal-pad" value={f.amount} onChangeText={set('amount')} />
      <Chips label="Frequency" options={[{ value: 'once', label: 'One time' }, { value: 'monthly', label: 'Monthly' }]} value={f.recurring} onChange={(v) => v && set('recurring')(v)} />
      {!user ? <><Field label="Name" value={f.name} onChangeText={set('name')} /><Field label="Email for receipt" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" /></> : null}
      <Check label="Give anonymously" value={f.anonymous} onChange={set('anonymous')} />
      <Check label="OK to thank me publicly" value={f.recognitionConsent} onChange={set('recognitionConsent')} />
      <Card style={{ backgroundColor: C.blueSoft, borderColor: C.blueSoft }}>
        <H2>💳 Demo checkout (free, no real charge)</H2>
        <P muted>Use 4242 4242 4242 4242 to succeed or 4000 0000 0000 0002 to see a decline. Real payments (e.g. Stripe) can be added later.</P>
      </Card>
      <Field label="Card number" value={f.cardNumber} onChangeText={set('cardNumber')} keyboardType="number-pad" />
      <Row><View style={{ flex: 1 }}><Field label="Exp" value={f.exp} onChangeText={set('exp')} /></View><View style={{ flex: 1 }}><Field label="CVC" value={f.cvc} onChangeText={set('cvc')} /></View></Row>
      <Button title={`Donate $${f.amount || 0}${f.recurring === 'monthly' ? '/month' : ''}`} onPress={() => submit(() => api('/donations', { method: 'POST', body: { ...f, amount: +f.amount, campaignId: cid } }), (d) => `Thank you! Receipt ${d.receiptNo}.`, () => navigation.goBack())} />
    </Screen>
  );
}

export function CampaignNewScreen({ navigation }) {
  const auth = useAuth();
  const [f, setF] = useState({ title: '', story: '', category: 'emergency food', goal: '', deadlineDays: '30', useOfFunds: '', verificationDocs: '', image: 'food' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <RequireLogin navigation={navigation} roles={['organization', 'center_manager']} {...auth}>
      <Screen>
        <H1>Start a campaign</H1>
        <Field label="Title *" value={f.title} onChangeText={set('title')} />
        <Chips label="Type" options={['emergency food', 'clothing drive', 'furniture', 'community distribution', 'local project']} value={f.category} onChange={set('category')} />
        <Chips label="Icon" options={[{ value: 'food', label: '🥫' }, { value: 'clothing', label: '🧥' }, { value: 'home', label: '🛏️' }]} value={f.image} onChange={set('image')} />
        <Field label="Story *" multiline value={f.story} onChangeText={set('story')} />
        <Field label="Goal ($) *" keyboardType="number-pad" value={f.goal} onChangeText={set('goal')} />
        <Field label="Runs for (days)" keyboardType="number-pad" value={f.deadlineDays} onChangeText={set('deadlineDays')} />
        <Field label="How funds will be used *" multiline value={f.useOfFunds} onChangeText={set('useOfFunds')} />
        <Field label="Verification (EIN, nonprofit letter, partner agreement)" value={f.verificationDocs} onChangeText={set('verificationDocs')} />
        <Button title="Submit for review" onPress={() => submit(() => api('/campaigns', { method: 'POST', body: { ...f, goal: +f.goal, deadline: new Date(Date.now() + (+f.deadlineDays || 30) * 864e5).toISOString() } }), 'Submitted. An admin will review it before it goes live.', () => navigation.goBack())} />
      </Screen>
    </RequireLogin>
  );
}

export function PartnersScreen({ navigation }) {
  const { user } = useAuth();
  const [f, setF] = useState({ orgName: user?.orgName || '', type: 'restaurant', contactName: user?.name || '', contactEmail: user?.email || '', phone: '', interest: [], package: null, recurringSchedule: '', message: '' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Screen>
      <H1>Become a partner</H1>
      <P muted style={{ marginBottom: 12 }}>Restaurants, grocers, farms, manufacturers, retailers, nonprofits and companies.</P>
      {[['🥉 Bronze', '$1,000/yr: sponsor 400 meals, logo on impact page'], ['🥈 Silver', '$5,000/yr: sponsor a monthly distribution + employee volunteer day'], ['🥇 Gold', '$15,000/yr: sponsor a collection center, co-branded drives, quarterly impact reports']].map(([t, s]) => <Card key={t}><H2>{t}</H2><P muted>{s}</P></Card>)}
      <Field label="Organization *" value={f.orgName} onChangeText={set('orgName')} />
      <Chips label="Type" options={['restaurant', 'grocery', 'farm', 'manufacturer', 'retailer', 'nonprofit', 'corporate']} value={f.type} onChange={set('type')} />
      <Chips label="Interested in" multi options={['surplus food', 'clothing', 'equipment', 'sponsorship', 'logistics', 'employee volunteering', 'grants']} value={f.interest} onChange={set('interest')} />
      <Chips label="Package" options={['Bronze', 'Silver', 'Gold', 'Custom']} value={f.package} onChange={set('package')} />
      <Field label="Recurring donation schedule" placeholder="e.g. Bread every Mon & Thu evening" value={f.recurringSchedule} onChangeText={set('recurringSchedule')} />
      <Field label="Contact name" value={f.contactName} onChangeText={set('contactName')} />
      <Field label="Email *" value={f.contactEmail} onChangeText={set('contactEmail')} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Field label="Message" multiline value={f.message} onChangeText={set('message')} />
      <Button title="Send inquiry" onPress={() => submit(() => api('/partners', { method: 'POST', body: { ...f, interest: f.interest.join(', ') } }), 'Thanks! Our partnerships team will contact you.', () => navigation.goBack())} />
    </Screen>
  );
}
