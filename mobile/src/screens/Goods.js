import React, { useState } from 'react';
import { View, Image, ScrollView, Pressable, Text } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Screen, Card, H1, H2, P, C, Row, Badge, Button, Field, Chips, Check, useApi, Loading, ErrorBox, Empty, submit, RequireLogin } from '../ui';
import { api, HEMET, label } from '../api';
import { useAuth } from '../auth';
import { useMyLocation } from './Food';

const CATS = [
  { value: 'clothing', label: '👕 Clothing' }, { value: 'furniture', label: '🛋️ Furniture' }, { value: 'electronics', label: '💻 Electronics' },
  { value: 'home', label: '🍳 Home' }, { value: 'education', label: '🎒 Education' }, { value: 'other', label: '📦 Other' },
];
const SUBS = {
  clothing: ['adult', 'children', 'baby', 'shoes', 'coats', 'uniforms', 'seasonal', 'accessories'],
  furniture: ['beds', 'tables', 'chairs', 'desks', 'shelves', 'storage', 'sofas'],
  electronics: ['laptops', 'computers', 'phones', 'tablets', 'monitors', 'household electronics'],
  home: ['kitchenware', 'appliances', 'bedding', 'lamps', 'cleaning supplies', 'baby gear'],
  education: ['books', 'school supplies', 'backpacks', 'office equipment'],
  other: ['tools', 'sports', 'toys', 'hygiene'],
};
export const PROHIBITED = ['Hazardous materials, chemicals, weapons', 'Recalled products', 'Stolen, counterfeit or illegal goods', 'Damaged car seats, unsafe cribs, frayed cords', 'Opened or expired medicine, alcohol, tobacco', 'Soiled, wet, moldy or infested items', 'Electronics not data-wiped, or not yours'];

export function DonateGoodsScreen({ navigation, route }) {
  const auth = useAuth();
  const { data: centers } = useApi('/centers');
  const [loc, locate] = useMyLocation();
  const [f, setF] = useState({ category: route.params?.category || 'clothing', subcategory: null, title: '', description: '', condition: 'gently_used', sizes: '', gender: null, season: null, quantity: '1', dimensions: '', estimatedValue: '', faults: '', disposition: 'direct_to_people', deliveryMethod: 'dropoff', address: '', transport: '', centerId: null, photos: [], ownershipDeclared: false, cleanConfirmed: false, dataWiped: false });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const cat = f.category;
  const addPhoto = async (camera) => {
    const fn = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
    if (camera) { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) return; }
    const r = await fn({ quality: 0.25, base64: true, allowsEditing: true });
    if (!r.canceled && r.assets?.[0]?.base64) set('photos')([...f.photos, `data:image/jpeg;base64,${r.assets[0].base64}`].slice(0, 4));
  };
  const send = () => submit(() => api('/goods', { method: 'POST', body: { ...f, quantity: +f.quantity || 1, estimatedValue: f.estimatedValue ? +f.estimatedValue : undefined, ...(loc || HEMET) } }),
    (g) => `Thank you! Receipt #${g.receiptNo}. Track status in Account → My activity.`, () => navigation.goBack());
  return (
    <RequireLogin navigation={navigation} {...auth}>
      <Screen>
        <H1>Donate goods</H1>
        <Chips label="Category" options={CATS.map((c) => ({ ...c, required: true }))} value={cat} onChange={(v) => setF((x) => ({ ...x, category: v, subcategory: null }))} />
        <Chips label="Type" options={SUBS[cat]} value={f.subcategory} onChange={set('subcategory')} />
        <Field label="Title *" placeholder={cat === 'clothing' ? 'e.g. Bag of kids winter clothes' : 'e.g. Wooden desk'} value={f.title} onChangeText={set('title')} />
        <Field label="Description" multiline value={f.description} onChangeText={set('description')} />
        <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted, marginBottom: 6 }}>PHOTOS</Text>
        <ScrollView horizontal style={{ marginBottom: 8 }}>
          {f.photos.map((p, i) => (
            <Pressable key={i} onLongPress={() => set('photos')(f.photos.filter((_, j) => j !== i))}><Image source={{ uri: p }} style={{ width: 80, height: 80, borderRadius: 10, marginRight: 8 }} /></Pressable>
          ))}
        </ScrollView>
        <Row style={{ marginBottom: 12 }}><Button small kind="secondary" title="📷 Camera" onPress={() => addPhoto(true)} /><Button small kind="secondary" title="🖼 Gallery" onPress={() => addPhoto(false)} /></Row>
        <Chips label="Condition *" options={[{ value: 'new', label: 'New (tags)' }, { value: 'unused', label: 'Unused' }, { value: 'gently_used', label: 'Gently used' }, { value: 'used_fair', label: 'Used / fair' }, { value: 'unsuitable_for_direct', label: 'Not for direct use' }]} value={f.condition} onChange={set('condition')} />
        {cat === 'clothing' ? <>
          <Field label="Sizes" placeholder="e.g. Kids 6, 8 / Adult M, L / Shoes 9" value={f.sizes} onChangeText={set('sizes')} />
          <Chips label="For" options={['men', 'women', 'unisex', 'boys', 'girls', 'baby']} value={f.gender} onChange={set('gender')} />
          <Chips label="Season" options={['all season', 'winter', 'summer', 'school']} value={f.season} onChange={set('season')} />
        </> : null}
        {['furniture', 'home', 'electronics'].includes(cat) ? <Field label="Dimensions / size" placeholder='e.g. 48" x 30" x 30"' value={f.dimensions} onChangeText={set('dimensions')} /> : null}
        <Row><View style={{ flex: 1 }}><Field label="Quantity" keyboardType="number-pad" value={f.quantity} onChangeText={set('quantity')} /></View>
          <View style={{ flex: 1 }}><Field label="Est. value $ (optional)" keyboardType="decimal-pad" value={f.estimatedValue} onChangeText={set('estimatedValue')} /></View></Row>
        <Field label="Known faults or damage" value={f.faults} onChangeText={set('faults')} />
        <Chips label="Where should it go?" options={[{ value: 'direct_to_people', label: 'Directly to people in need' }, { value: 'collection_center', label: 'A collection center' }, { value: 'exchange', label: 'Community exchange' }, { value: 'auction_resale', label: 'Sell/auction to fund the mission' }]} value={f.disposition} onChange={set('disposition')} />
        <Chips label="Getting it to us" options={[{ value: 'dropoff', label: 'I’ll drop off' }, { value: 'pickup', label: 'Schedule a pickup' }]} value={f.deliveryMethod} onChange={set('deliveryMethod')} />
        {f.deliveryMethod === 'pickup' ? <>
          <Field label="Pickup address" value={f.address} onChangeText={set('address')} />
          <Button small kind="secondary" title={loc ? '📍 Location added' : '📍 Use my location'} onPress={locate} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
          {cat === 'furniture' || f.subcategory === 'appliances' ? <Field label="Handling needs" placeholder="e.g. 2nd floor, no elevator, needs 2 people" value={f.transport} onChangeText={set('transport')} /> : null}
        </> : <Chips label="Drop-off center" options={(centers || []).filter((c) => (c.accepts || []).includes(cat) || c.type === 'collection_center').map((c) => ({ value: c.id, label: c.name }))} value={f.centerId} onChange={set('centerId')} />}
        <Card style={{ backgroundColor: C.redSoft, borderColor: C.redSoft }}>
          <H2>Not accepted</H2>
          {PROHIBITED.map((p) => <P key={p}>• {p}</P>)}
        </Card>
        {cat === 'clothing' ? <Check label="Items are clean, dry and free of stains, damage or pests" value={f.cleanConfirmed} onChange={set('cleanConfirmed')} /> : null}
        {cat === 'electronics' ? <Check label="I factory-reset / wiped all personal data and removed accounts (iCloud/Google lock)" value={f.dataWiped} onChange={set('dataWiped')} /> : null}
        <Check label="I own these items, they are not stolen, recalled or prohibited, and I authorize HungerNova to distribute, exchange or sell them as I chose above" value={f.ownershipDeclared} onChange={set('ownershipDeclared')} />
        <Button title="Submit donation" onPress={send} />
      </Screen>
    </RequireLogin>
  );
}

export function GoodsScreen({ navigation, route }) {
  const [cat, setCat] = useState(route.params?.category || null);
  const [q, setQ] = useState('');
  const { data, error, loading, reload } = useApi(`/goods?${cat ? 'category=' + cat : ''}${q ? '&q=' + encodeURIComponent(q) : ''}`);
  return (
    <Screen onRefresh={reload}>
      <H1>Free items</H1>
      <P muted style={{ marginBottom: 10 }}>Donated items available to people and organizations in need.</P>
      <Field placeholder="Search (e.g. coat size 8, laptop, bed)" value={q} onChangeText={setQ} />
      <Chips options={CATS} value={cat} onChange={setCat} />
      <Button small kind="secondary" title="📋 See what organizations need" onPress={() => navigation.navigate('Needs')} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
      <ErrorBox error={error} />
      {loading && !data ? <Loading /> : null}
      {(data || []).map((g) => (
        <Card key={g.id} onPress={() => navigation.navigate('GoodsDetail', { id: g.id })}>
          <Row>
            {g.photos?.[0] ? <Image source={{ uri: g.photos[0] }} style={{ width: 60, height: 60, borderRadius: 8 }} /> : <View style={{ width: 60, height: 60, borderRadius: 8, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 26 }}>{(CATS.find((c) => c.value === g.category) || CATS[5]).label.split(' ')[0]}</Text></View>}
            <View style={{ flex: 1 }}>
              <H2>{g.title}</H2>
              <P muted>{[label(g.condition), g.sizes, g.dimensions, g.quantity > 1 && `×${g.quantity}`].filter(Boolean).join(' · ')}</P>
              <Row style={{ marginTop: 4 }}><Badge text={g.category} />{g.disposition === 'auction_resale' ? <Badge text="For auction" color={C.orange} bg={C.orangeSoft} /> : null}</Row>
            </View>
          </Row>
        </Card>
      ))}
      {data && !data.length ? <Empty text="No items match yet." /> : null}
    </Screen>
  );
}

export function GoodsDetailScreen({ route, navigation }) {
  const { data: g } = useApi(`/goods/${route.params.id}`);
  const { user } = useAuth();
  const [note, setNote] = useState('');
  if (!g) return <Loading />;
  return (
    <Screen>
      {g.photos?.length ? <ScrollView horizontal style={{ marginBottom: 12 }}>{g.photos.map((p, i) => <Image key={i} source={{ uri: p }} style={{ width: 260, height: 200, borderRadius: 12, marginRight: 8 }} />)}</ScrollView> : null}
      <H1>{g.title}</H1>
      <Row style={{ marginBottom: 10 }}><Badge text={g.category} /><Badge text={label(g.condition)} color={C.blue} bg={C.blueSoft} /><Badge text={label(g.status)} color={C.muted} bg={C.line} /></Row>
      <Card>
        {g.description ? <P>{g.description}</P> : null}
        {g.sizes ? <P>📏 Sizes: {g.sizes}</P> : null}
        {g.dimensions ? <P>📐 {g.dimensions}</P> : null}
        {g.faults ? <P>⚠️ Faults: {g.faults}</P> : null}
        {g.category === 'electronics' ? <P>🔒 Data wiped: {g.dataWiped ? 'Yes' : 'No'}</P> : null}
        <P>📦 Quantity: {g.quantity || 1}</P>
        <P muted>Donated by {g.donorName}</P>
      </Card>
      {g.disposition === 'auction_resale' ? <P muted>This item is being sold to raise funds. See Auctions.</P> : user ? (
        <Card><H2>Request this item</H2><Field placeholder="Who is it for? (e.g. family of 4, size needed)" value={note} onChangeText={setNote} multiline />
          <Button title="Send request" onPress={() => submit(() => api(`/goods/${g.id}/request`, { method: 'POST', body: { note } }), 'Request sent. The center will contact you to arrange pickup or delivery.', () => navigation.goBack())} /></Card>
      ) : <Button kind="secondary" title="Sign in to request" onPress={() => navigation.navigate('Tabs', { screen: 'Account' })} />}
    </Screen>
  );
}

export function NeedsScreen({ navigation }) {
  const { user } = useAuth();
  const { data, error, reload } = useApi('/needs');
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ title: '', category: 'clothing', sizes: '', quantity: '', season: '', description: '', urgency: 'normal' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Screen onRefresh={reload}>
      <H1>Needs board</H1>
      <P muted style={{ marginBottom: 10 }}>Specific items requested by shelters, schools and nonprofits: sizes, uniforms, seasonal clothing, beds and more.</P>
      {user ? <Button kind="secondary" title={show ? 'Cancel' : '+ Post a need'} onPress={() => setShow(!show)} style={{ marginBottom: 12 }} /> : null}
      {show ? (
        <Card>
          <Field label="What is needed?" value={f.title} onChangeText={set('title')} />
          <Chips label="Category" options={CATS} value={f.category} onChange={set('category')} />
          <Field label="Sizes" value={f.sizes} onChangeText={set('sizes')} />
          <Field label="Quantity" keyboardType="number-pad" value={f.quantity} onChangeText={set('quantity')} />
          <Chips label="Urgency" options={['normal', 'high']} value={f.urgency} onChange={set('urgency')} />
          <Field label="Details" multiline value={f.description} onChangeText={set('description')} />
          <Button title="Post need" onPress={() => submit(() => api('/needs', { method: 'POST', body: { ...f, quantity: +f.quantity || 1 } }), 'Posted!', () => { setShow(false); reload(); })} />
        </Card>
      ) : null}
      <ErrorBox error={error} />
      {(data || []).map((n) => (
        <Card key={n.id}>
          <Row style={{ justifyContent: 'space-between' }}><H2 style={{ flex: 1 }}>{n.title}</H2>{n.urgency === 'high' ? <Badge text="Urgent" color={C.red} bg={C.redSoft} /> : null}</Row>
          <P muted>{n.requesterName} · {n.category}{n.sizes ? ' · ' + n.sizes : ''}</P>
          {n.description ? <P>{n.description}</P> : null}
          <P style={{ marginTop: 4, fontWeight: '700' }}>{n.pledged || 0} of {n.quantity} pledged</P>
          <Row style={{ marginTop: 8 }}>
            <Button small title="Pledge 1" onPress={() => submit(() => api(`/needs/${n.id}/pledge`, { method: 'POST', body: { quantity: 1 } }), 'Thank you for your pledge!', reload)} />
            <Button small kind="secondary" title="Donate items" onPress={() => navigation.navigate('DonateGoods', { category: n.category })} />
          </Row>
        </Card>
      ))}
      {data && !data.length ? <Empty text="No open needs right now." /> : null}
    </Screen>
  );
}
