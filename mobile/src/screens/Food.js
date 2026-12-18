import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, Linking, Alert } from 'react-native';
import * as Location from 'expo-location';
import { Screen, Card, H1, H2, P, C, Row, Badge, Button, Field, Chips, Check, useApi, Loading, ErrorBox, Empty, submit, RequireLogin } from '../ui';
import MapView, { TYPE_COLORS } from '../MapView';
import { api, HEMET, fmtDate, label } from '../api';
import { useAuth } from '../auth';

export function useMyLocation() {
  const [loc, setLoc] = useState(null);
  const locate = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return Alert.alert('Location off', 'Showing Hemet, CA. You can still search by city or ZIP.');
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLoc({ lat: p.coords.latitude, lng: p.coords.longitude });
    } catch { Alert.alert('Location unavailable', 'Showing Hemet, CA.'); }
  };
  return [loc, locate];
}

const TYPES = [
  { value: 'food_bank', label: 'Food banks' }, { value: 'free_meal', label: 'Free meals' }, { value: 'community_fridge', label: 'Fridges' },
  { value: 'shelter', label: 'Shelters' }, { value: 'collection_center', label: 'Collection centers' }, { value: 'distribution_hub', label: 'Hubs' },
];

export function MapScreen({ navigation, route }) {
  const [tab, setTab] = useState(route.params?.tab || 'places');
  const [type, setType] = useState(null);
  const [q, setQ] = useState('');
  const [radius, setRadius] = useState(null);
  const [loc, locate] = useMyLocation();
  const here = loc || HEMET;
  useEffect(() => { if (route.params?.tab) setTab(route.params.tab); }, [route.params?.tab]);

  const qs = `lat=${here.lat}&lng=${here.lng}${type ? `&type=${type}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}${radius ? `&radius=${radius}` : ''}`;
  const centers = useApi(tab === 'places' ? `/centers?${qs}` : null, [tab]);
  const dists = useApi(tab === 'distributions' ? `/distributions?lat=${here.lat}&lng=${here.lng}` : null, [tab]);
  const list = (tab === 'places' ? centers.data : dists.data) || [];
  const err = tab === 'places' ? centers.error : dists.error;

  const points = useMemo(() => [
    ...list.map((x) => ({ id: x.id, lat: x.lat, lng: x.lng, title: x.name || x.title, sub: tab === 'places' ? `${label(x.type)} · ${x.hours || ''}` : fmtDate(x.startsAt), kind: tab === 'places' ? x.type : 'distribution' })),
    ...(loc ? [{ ...loc, title: 'You are here', kind: 'me' }] : []),
  ], [list, loc, tab]);

  const open = (id) => navigation.navigate(tab === 'places' ? 'CenterDetail' : 'DistributionDetail', { id });

  return (
    <Screen onRefresh={tab === 'places' ? centers.reload : dists.reload}>
      <Chips options={[{ value: 'places', label: '📍 Places', required: true }, { value: 'distributions', label: '🚚 Food distributions', required: true }]} value={tab} onChange={(v) => v && setTab(v)} />
      <MapView points={points} center={here} onSelect={open} height={300} />
      <Row style={{ marginBottom: 10 }}>
        <Button small kind="secondary" title={loc ? '📍 Using your location' : '📍 Use my location'} onPress={locate} />
        <Button small kind="orange" title="Request food" onPress={() => navigation.navigate('RequestFood')} />
      </Row>
      {tab === 'places' ? (
        <>
          <Field placeholder="Search name, address, city, ZIP or food type" value={q} onChangeText={setQ} returnKeyType="search" />
          <Chips options={TYPES} value={type} onChange={setType} />
          <Chips options={[{ value: '2', label: '≤ 2 mi' }, { value: '5', label: '≤ 5 mi' }, { value: '15', label: '≤ 15 mi' }]} value={radius} onChange={setRadius} />
        </>
      ) : <P muted style={{ marginBottom: 10 }}>Free food events. Tap one to see details and register (optional).</P>}
      <ErrorBox error={err} />
      {(tab === 'places' ? centers.loading : dists.loading) && !list.length ? <Loading /> : null}
      {list.map((x) => (
        <Card key={x.id} onPress={() => open(x.id)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <H2>{x.name || x.title}</H2>
              <P muted>{tab === 'places' ? x.address : `${fmtDate(x.startsAt)} · ${x.address || x.centerName || ''}`}</P>
              {tab === 'places' ? <P muted>{x.hours}</P> : null}
            </View>
            {x.distance != null ? <Text style={{ fontWeight: '800', color: C.green }}>{x.distance} mi</Text> : null}
          </Row>
          <Row style={{ marginTop: 6, flexWrap: 'wrap' }}>
            <Badge text={tab === 'places' ? label(x.type) : x.driveThru ? 'Drive-thru' : 'Walk-up'} color="#fff" bg={TYPE_COLORS[tab === 'places' ? x.type : 'distribution']} />
            {(x.foodTypes || []).slice(0, 3).map((f) => <Badge key={f} text={f} />)}
            {x.spotsLeft != null ? <Badge text={`${x.spotsLeft} spots left`} color={C.orange} bg={C.orangeSoft} /> : null}
          </Row>
        </Card>
      ))}
      {!list.length && !err && !(centers.loading || dists.loading) ? <Empty text="Nothing found. Try a wider search." /> : null}
    </Screen>
  );
}

const directions = (x) => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}`);

export function CenterDetailScreen({ route, navigation }) {
  const { data: c, error, reload } = useApi(`/centers/${route.params.id}`);
  const { has, user } = useAuth();
  if (error) return <Screen><ErrorBox error={error} /></Screen>;
  if (!c) return <Loading />;
  const manage = has('admin') || (user && c.managerId === user.id);
  return (
    <Screen onRefresh={reload}>
      <MapView points={[{ id: c.id, lat: c.lat, lng: c.lng, title: c.name, kind: c.type }]} center={c} zoom={15} height={200} />
      <H1>{c.name}</H1>
      <Badge text={label(c.type)} color="#fff" bg={TYPE_COLORS[c.type]} />
      <Card style={{ marginTop: 12 }}>
        <P>{c.description}</P>
        <P style={{ marginTop: 8 }}>📍 {c.address}</P>
        {c.hours ? <P>🕒 {c.hours}</P> : null}
        {c.phone ? <P>📞 {c.phone}</P> : null}
        {c.foodTypes?.length ? <P>🥕 {c.foodTypes.join(', ')}</P> : null}
        {c.accepts?.length ? <P>📦 Accepts: {c.accepts.join(', ')}</P> : null}
        {c.capacity ? <P>🏬 Capacity: {c.capacity}</P> : null}
        <Row style={{ marginTop: 12 }}>
          <Button small title="Directions" onPress={() => directions(c)} />
          {c.phone ? <Button small kind="secondary" title="Call" onPress={() => Linking.openURL('tel:' + c.phone.replace(/\D/g, ''))} /> : null}
          <Button small kind="orange" title="Request food" onPress={() => navigation.navigate('RequestFood', { centerId: c.id })} />
        </Row>
      </Card>
      {c.distributions?.length ? <H2>Upcoming distributions</H2> : null}
      {c.distributions?.map((d) => <Card key={d.id} onPress={() => navigation.navigate('DistributionDetail', { id: d.id })}><H2>{d.title}</H2><P muted>{fmtDate(d.startsAt)}</P></Card>)}
      {manage ? <Button title="Manage inventory" onPress={() => navigation.navigate('Inventory', { id: c.id })} style={{ marginTop: 8 }} /> : null}
    </Screen>
  );
}

export function DistributionDetailScreen({ route, navigation }) {
  const { data: list } = useApi('/distributions?upcoming=false');
  const { user } = useAuth();
  const [size, setSize] = useState('1');
  const d = (list || []).find((x) => x.id === route.params.id);
  if (!d) return <Loading />;
  const mine = user && (d.registrations || []).some((r) => r.userId === user.id);
  return (
    <Screen>
      <MapView points={[{ id: d.id, lat: d.lat, lng: d.lng, title: d.title, kind: 'distribution' }]} center={d} zoom={15} height={200} />
      <H1>{d.title}</H1>
      <Card>
        <P>{d.description}</P>
        <P style={{ marginTop: 8 }}>🗓 {fmtDate(d.startsAt)} – {d.endsAt ? new Date(d.endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}</P>
        <P>📍 {d.address}</P>
        {d.requirements ? <P>✅ {d.requirements}</P> : null}
        {d.foodTypes?.length ? <P>🥕 {d.foodTypes.join(', ')}</P> : null}
        {d.spotsLeft != null ? <P>👥 {d.spotsLeft} of {d.capacity} pre-registration spots left</P> : null}
        {d.volunteersNeeded ? <P>🙋 {d.volunteersNeeded} volunteers needed</P> : null}
        <Button small title="Directions" onPress={() => directions(d)} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
      </Card>
      <Card>
        <H2>{mine ? '✅ You are registered' : 'Pre-register (optional)'}</H2>
        <P muted>Registration helps organizers plan. Walk-ups are welcome while food lasts.</P>
        {!mine ? (
          user ? <>
            <Field label="Household size" keyboardType="number-pad" value={size} onChangeText={setSize} />
            <Button title="Register" onPress={() => submit(() => api(`/distributions/${d.id}/register`, { method: 'POST', body: { householdSize: +size || 1 } }), 'You are registered. See you there!', () => navigation.goBack())} />
          </> : <Button title="Sign in to register" kind="secondary" onPress={() => navigation.navigate('Tabs', { screen: 'Account' })} />
        ) : null}
      </Card>
    </Screen>
  );
}

export function RequestFoodScreen({ navigation, route }) {
  const auth = useAuth();
  const [loc, locate] = useMyLocation();
  const [f, setF] = useState({ householdSize: '', children: '', seniors: '', dietaryNeeds: '', allergies: '', urgency: 'normal', type: 'groceries', preference: 'pickup', address: '', zip: '', notes: '' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <RequireLogin navigation={navigation} {...auth}>
      <Screen>
        <H1>Request food</H1>
        <Card style={{ backgroundColor: C.greenSoft, borderColor: C.greenSoft }}><P>Free and private. We only share what a coordinator needs to help you. No payment, trade, or volunteering is ever required.</P></Card>
        <Chips label="What do you need?" options={[{ value: 'groceries', label: 'Groceries' }, { value: 'meals', label: 'Prepared meals' }, { value: 'emergency', label: 'Emergency food' }, { value: 'baby', label: 'Baby food/formula' }]} value={f.type} onChange={set('type')} />
        <Field label="People in household *" keyboardType="number-pad" value={f.householdSize} onChangeText={set('householdSize')} />
        <Row><View style={{ flex: 1 }}><Field label="Children" keyboardType="number-pad" value={f.children} onChangeText={set('children')} /></View><View style={{ flex: 1 }}><Field label="Seniors 60+" keyboardType="number-pad" value={f.seniors} onChangeText={set('seniors')} /></View></Row>
        <Field label="Dietary needs" placeholder="e.g. vegetarian, halal, diabetic" value={f.dietaryNeeds} onChangeText={set('dietaryNeeds')} />
        <Field label="Allergies" placeholder="e.g. peanuts, gluten" value={f.allergies} onChangeText={set('allergies')} />
        <Chips label="How urgent?" options={['low', 'normal', 'high', 'emergency']} value={f.urgency} onChange={set('urgency')} />
        {f.urgency === 'emergency' ? <Card style={{ backgroundColor: C.orangeSoft, borderColor: C.orangeSoft }}><P>For food today, the nearest free meal or pantry on the map may be fastest. For any danger, call 911.</P></Card> : null}
        <Chips label="Pickup or delivery?" options={[{ value: 'pickup', label: 'I can pick up' }, { value: 'delivery', label: 'Please deliver' }]} value={f.preference} onChange={set('preference')} />
        {f.preference === 'delivery' ? <Field label="Delivery address" value={f.address} onChangeText={set('address')} /> : null}
        <Field label="ZIP code" keyboardType="number-pad" value={f.zip} onChangeText={set('zip')} />
        <Button small kind="secondary" title={loc ? '📍 Location added' : '📍 Add my location (optional)'} onPress={locate} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
        <Field label="Anything else?" multiline value={f.notes} onChangeText={set('notes')} />
        <Button title="Send request" onPress={() => submit(() => api('/food-requests', { method: 'POST', body: { ...f, householdSize: +f.householdSize, ...(loc || {}), preferredCenterId: route.params?.centerId } }), 'Request sent. You will get updates in Account → Notifications.', () => navigation.goBack())} />
      </Screen>
    </RequireLogin>
  );
}

const ALLERGENS = ['milk', 'eggs', 'peanuts', 'tree nuts', 'wheat', 'soy', 'fish', 'shellfish', 'sesame'];
export function DonateFoodScreen({ navigation }) {
  const auth = useAuth();
  const { data: centers } = useApi('/centers?type=');
  const [loc, locate] = useMyLocation();
  const [f, setF] = useState({ title: '', foodType: 'prepared meals', items: '', quantity: '', unit: 'servings', allergens: [], expiryDays: '1', storage: 'refrigerated', pickupHours: '3', address: '', deliveryMethod: 'pickup', centerId: null, notes: '', safetyConfirmed: false, donorType: 'individual' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const send = () => submit(() => api('/food-donations', { method: 'POST', body: {
    ...f, quantity: +f.quantity, servings: f.unit === 'servings' ? +f.quantity : undefined, ...(loc || HEMET),
    expiry: new Date(Date.now() + (+f.expiryDays || 1) * 864e5).toISOString(),
    pickupStart: new Date().toISOString(), pickupEnd: new Date(Date.now() + (+f.pickupHours || 3) * 36e5).toISOString(),
  } }), f.deliveryMethod === 'pickup' ? 'Thank you! A volunteer driver will be assigned to pick it up.' : 'Thank you! Please drop it off at the center you chose.', () => navigation.goBack());
  return (
    <RequireLogin navigation={navigation} {...auth}>
      <Screen>
        <H1>Donate food</H1>
        <Chips label="You are a" options={['individual', 'restaurant', 'grocery_store', 'farm', 'manufacturer', 'caterer']} value={f.donorType} onChange={set('donorType')} />
        <Field label="What are you donating? *" placeholder="e.g. 20 trays of pasta, surplus bread" value={f.title} onChangeText={set('title')} />
        <Chips label="Type" options={['prepared meals', 'packaged food', 'produce', 'bakery', 'dairy', 'grains & rice', 'flour', 'pantry staples']} value={f.foodType} onChange={set('foodType')} />
        <Field label="Item details" value={f.items} onChangeText={set('items')} />
        <Row><View style={{ flex: 1 }}><Field label="Quantity *" keyboardType="decimal-pad" value={f.quantity} onChangeText={set('quantity')} /></View>
          <View style={{ flex: 1.3 }}><Chips label="Unit" options={['servings', 'lbs', 'boxes', 'items']} value={f.unit} onChange={set('unit')} /></View></Row>
        <Chips label="Contains allergens" multi options={ALLERGENS} value={f.allergens} onChange={set('allergens')} />
        <Field label="Good for how many days? *" keyboardType="number-pad" value={f.expiryDays} onChangeText={set('expiryDays')} hint="Use the best-by date for packaged food." />
        <Chips label="Storage" options={['refrigerated', 'frozen', 'hot holding', 'room temperature', 'dry']} value={f.storage} onChange={set('storage')} />
        <Chips label="How will it get to us?" options={[{ value: 'pickup', label: 'Please pick up' }, { value: 'dropoff', label: 'I’ll drop off' }]} value={f.deliveryMethod} onChange={set('deliveryMethod')} />
        {f.deliveryMethod === 'pickup' ? <>
          <Field label="Pickup address" value={f.address} onChangeText={set('address')} />
          <Button small kind="secondary" title={loc ? '📍 Location added' : '📍 Use my location'} onPress={locate} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
          <Field label="Pickup window (hours from now)" keyboardType="number-pad" value={f.pickupHours} onChangeText={set('pickupHours')} />
        </> : null}
        <Chips label={f.deliveryMethod === 'pickup' ? 'Deliver to (optional)' : 'Drop-off center'} options={(centers || []).filter((c) => (c.accepts || ['food']).includes('food') || c.type === 'food_bank').map((c) => ({ value: c.id, label: c.name }))} value={f.centerId} onChange={set('centerId')} />
        <Card style={{ backgroundColor: C.orangeSoft, borderColor: C.orangeSoft }}>
          <H2>Food safety checklist</H2>
          <P>• Cold food kept at or below 41°F, hot food at or above 135°F</P><P>• Allergens labeled, prep time noted</P><P>• Packaged food sealed and in date</P><P>• No home-canned or unpasteurized items</P>
        </Card>
        <Check label="I confirm this food meets the safety checklist" value={f.safetyConfirmed} onChange={set('safetyConfirmed')} />
        <Field label="Notes" multiline value={f.notes} onChangeText={set('notes')} />
        <Button title="Submit donation" onPress={send} />
      </Screen>
    </RequireLogin>
  );
}

export function FoodRescueScreen({ navigation }) {
  const { has } = useAuth();
  const { data, error, reload } = useApi('/food-donations?status=available');
  return (
    <Screen onRefresh={reload}>
      <H1>Food rescue board</H1>
      <P muted style={{ marginBottom: 10 }}>Available donations, soonest-expiring first.</P>
      <ErrorBox error={error} />
      {(data || []).map((d) => (
        <Card key={d.id}>
          <Row style={{ justifyContent: 'space-between' }}><H2 style={{ flex: 1 }}>{d.title}</H2>{d.expiringSoon ? <Badge text={`⏰ ${d.hoursLeft}h left`} color={C.red} bg={C.redSoft} /> : <Badge text={`${Math.round(d.hoursLeft / 24)}d left`} />}</Row>
          <P muted>{d.donorName} · {d.quantity} {d.unit} · {d.storage}</P>
          {d.allergens?.length ? <P muted>Allergens: {d.allergens.join(', ')}</P> : null}
          {has('center_manager', 'organization') ? <Button small title="Claim for my center" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => submit(() => api(`/food-donations/${d.id}/claim`, { method: 'POST', body: {} }), 'Claimed!', reload)} /> : null}
        </Card>
      ))}
      {data && !data.length ? <Empty text="No available donations right now." /> : null}
    </Screen>
  );
}
