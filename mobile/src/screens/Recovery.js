import React, { useState } from 'react';
import { View, Text, Linking, Pressable } from 'react-native';
import { Screen, Card, H1, H2, P, C, Row, Badge, Button, Field, Chips, Check, useApi, ErrorBox, Empty, submit } from '../ui';
import MapView from '../MapView';
import { api, HEMET, label } from '../api';
import { useAuth } from '../auth';
import { useMyLocation } from './Food';

const SERVICES = [
  { value: 'detox', label: 'Detox' }, { value: 'outpatient', label: 'Outpatient' }, { value: 'residential', label: 'Residential' },
  { value: 'medication_assisted', label: 'Medication-assisted' }, { value: 'counseling', label: 'Counseling' }, { value: 'support_group', label: 'Support groups' },
  { value: 'sober_living', label: 'Sober living' }, { value: 'youth', label: 'Youth' }, { value: 'family_support', label: 'Family support' },
];

export function RecoveryScreen({ navigation }) {
  const { user } = useAuth();
  const [type, setType] = useState(null);
  const [free, setFree] = useState(false);
  const [loc, locate] = useMyLocation();
  const here = loc || HEMET;
  const { data, error, reload } = useApi(`/recovery/programs?lat=${here.lat}&lng=${here.lng}${type ? '&type=' + type : ''}${free ? '&free=true' : ''}`);
  const call = (n) => Linking.openURL('tel:' + n.replace(/\D/g, ''));
  return (
    <Screen onRefresh={reload}>
      <H1>Recovery support</H1>
      <P muted style={{ marginBottom: 12 }}>Free, confidential help for drug and alcohol use, for you or someone you care about.</P>

      <Card style={{ backgroundColor: C.redSoft, borderColor: C.redSoft }}>
        <H2>In danger or someone overdosed?</H2>
        <P>Call 911 now. If someone is unresponsive and naloxone (Narcan) is available, use it, then stay with them.</P>
        <Row style={{ marginTop: 10 }}><Button small kind="danger" title="Call 911" onPress={() => call('911')} /><Button small kind="secondary" title="Call or text 988" onPress={() => call('988')} /></Row>
      </Card>

      <Card style={{ backgroundColor: C.purpleSoft, borderColor: C.purpleSoft }}>
        <H2>SAMHSA National Helpline</H2>
        <P>1-800-662-4357 · free, confidential, 24/7, English & Spanish. Treatment referrals and information.</P>
        <Row style={{ marginTop: 10, flexWrap: 'wrap' }}>
          <Button small title="Call helpline" onPress={() => call('18006624357')} />
          <Button small kind="secondary" title="FindTreatment.gov" onPress={() => Linking.openURL('https://findtreatment.gov')} />
        </Row>
      </Card>

      <Card>
        <H2>Talk to a counselor (confidential)</H2>
        <P muted>Leave a way to reach you. You can stay anonymous. Only verified recovery counselors can read it.</P>
        <Button title="Request a callback" style={{ marginTop: 10 }} onPress={() => navigation.navigate('RecoveryRequest')} />
      </Card>

      <H2 style={{ marginTop: 4 }}>Programs near you</H2>
      <MapView points={(data || []).map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, title: p.name, sub: (p.services || []).map(label).join(', '), kind: 'recovery' }))} center={here} height={240} />
      <Row style={{ marginBottom: 10, flexWrap: 'wrap' }}>
        <Button small kind="secondary" title={loc ? '📍 Near you' : '📍 Use my location'} onPress={locate} />
        <Button small kind={free ? 'primary' : 'secondary'} title="Free / sliding scale" onPress={() => setFree(!free)} />
      </Row>
      <Chips options={SERVICES} value={type} onChange={setType} />
      <ErrorBox error={error} />
      {(data || []).map((p) => (
        <Card key={p.id}>
          <Row style={{ justifyContent: 'space-between' }}><H2 style={{ flex: 1 }}>{p.name}</H2>{p.distance != null ? <Text style={{ fontWeight: '800', color: '#7c3aed' }}>{p.distance} mi</Text> : null}</Row>
          <P muted>{p.description}</P>
          <Row style={{ flexWrap: 'wrap', marginVertical: 6 }}>{(p.services || []).map((s) => <Badge key={s} text={label(s)} color="#7c3aed" bg={C.purpleSoft} />)}</Row>
          <P muted>📍 {p.address}</P>
          {p.hours ? <P muted>🕒 {p.hours}</P> : null}
          {p.payment ? <P muted>💳 {p.payment.join(', ')}</P> : null}
          {p.ages ? <P muted>👤 Ages {p.ages}</P> : null}
          {p.languages ? <P muted>🗣 {p.languages.join(', ')}</P> : null}
          {p.walkIn ? <Badge text="Walk-ins welcome" /> : null}
          <Row style={{ marginTop: 8 }}>
            {p.phone ? <Button small title="Call" onPress={() => call(p.phone)} /> : null}
            <Button small kind="secondary" title="Directions" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`)} />
          </Row>
        </Card>
      ))}
      {data && !data.length ? <Empty text="No programs match. Try the SAMHSA helpline above." /> : null}
      <P muted style={{ fontSize: 12, marginTop: 8 }}>Listings marked "sample" are demo data for this prototype. Always confirm details with the program. HungerNova does not provide medical advice.</P>
      <Card style={{ marginTop: 10, backgroundColor: C.greenSoft, borderColor: C.greenSoft }}>
        <H2>Also need food or a place to stay?</H2>
        <Row style={{ marginTop: 6 }}><Button small title="Find food" onPress={() => navigation.navigate('Tabs', { screen: 'Map' })} /><Button small kind="secondary" title="Shelters" onPress={() => navigation.navigate('Tabs', { screen: 'Map' })} /></Row>
      </Card>
    </Screen>
  );
}

export function RecoveryRequestScreen({ navigation }) {
  const { user } = useAuth();
  const [f, setF] = useState({ firstName: user ? user.name.split(' ')[0] : '', forWhom: 'myself', helpType: null, substances: '', contact: user?.phone || '', contactMethod: 'call', bestTime: '', language: 'English', zip: '', insurance: null, needsFood: false, needsShelter: false, notes: '' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Screen>
      <H1>Confidential request</H1>
      <P muted style={{ marginBottom: 12 }}>Share only what you are comfortable with. All fields are optional except a way to reach you.</P>
      <Field label="First name or nickname" value={f.firstName} onChangeText={set('firstName')} />
      <Chips label="Help is for" options={['myself', 'family member', 'friend', 'client']} value={f.forWhom} onChange={set('forWhom')} />
      <Chips label="Looking for" options={SERVICES} value={f.helpType} onChange={set('helpType')} />
      <Field label="Substance(s) (optional)" value={f.substances} onChangeText={set('substances')} />
      <Chips label="Insurance" options={['Medi-Cal / Medicaid', 'private', 'none', 'not sure']} value={f.insurance} onChange={set('insurance')} />
      <Field label="Phone or email *" value={f.contact} onChangeText={set('contact')} autoCapitalize="none" />
      <Chips label="Contact me by" options={['call', 'text', 'email']} value={f.contactMethod} onChange={set('contactMethod')} />
      <Field label="Best time" placeholder="e.g. weekday evenings" value={f.bestTime} onChangeText={set('bestTime')} />
      <Chips label="Language" options={['English', 'Spanish', 'Other']} value={f.language} onChange={set('language')} />
      <Field label="ZIP" keyboardType="number-pad" value={f.zip} onChangeText={set('zip')} />
      <Check label="I also need food help" value={f.needsFood} onChange={set('needsFood')} />
      <Check label="I also need a safe place to stay" value={f.needsShelter} onChange={set('needsShelter')} />
      <Field label="Anything else" multiline value={f.notes} onChangeText={set('notes')} />
      <Button title="Send confidentially" onPress={() => submit(() => api('/recovery/requests', { method: 'POST', body: f }), 'Received. A counselor will reach out. If you are in danger, call 911 or 988 now.', () => navigation.goBack())} />
    </Screen>
  );
}
