import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Map, { TYPE_COLORS } from '../Map';
import { api, useApi, useAuth, HEMET, fmtDate, label, submit, Field, Chips, Check, Badge, Empty, ErrorBox, Loading, RequireLogin, PageHead, useForm } from '../lib';

export function useLocate() {
  const [loc, setLoc] = useState(null);
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }), () => alert('Location unavailable. Showing Hemet, CA.'));
  return [loc, locate];
}
const TYPES = [
  { value: 'food_bank', label: 'Food banks' }, { value: 'free_meal', label: 'Free meals' }, { value: 'community_fridge', label: 'Community fridges' },
  { value: 'shelter', label: 'Shelters' }, { value: 'collection_center', label: 'Collection centers' }, { value: 'distribution_hub', label: 'Distribution hubs' },
];
const dir = (x) => `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}`;

export function FindFood() {
  const [sp] = useSearchParams();
  const { user } = useAuth();
  const [tab, setTab] = useState(sp.get('tab') || 'places');
  const [type, setType] = useState(sp.get('type'));
  const [q, setQ] = useState(sp.get('q') || '');
  const [radius, setRadius] = useState(null);
  const [sel, setSel] = useState(null);
  const [loc, locate] = useLocate();
  const here = loc || HEMET;
  const places = useApi(tab === 'places' ? `/centers?lat=${here.lat}&lng=${here.lng}${type ? '&type=' + type : ''}${q ? '&q=' + encodeURIComponent(q) : ''}${radius ? '&radius=' + radius : ''}` : null);
  const dists = useApi(tab === 'distributions' ? `/distributions?lat=${here.lat}&lng=${here.lng}` : null);
  const list = (tab === 'places' ? places.data : dists.data) || [];
  const points = useMemo(() => [...list.map((x) => ({ id: x.id, lat: x.lat, lng: x.lng, title: x.name || x.title, sub: tab === 'places' ? `${label(x.type)} · ${x.hours || ''}` : fmtDate(x.startsAt), kind: tab === 'places' ? x.type : 'distribution' })), ...(loc ? [{ ...loc, title: 'You are here', kind: 'me' }] : [])], [list, loc, tab]);
  const selected = list.find((x) => x.id === sel);
  return (
    <>
      <PageHead title="Find Free Food" sub="Food banks, free meals, community fridges, shelters, distributions and collection centers.">
        <button className="btn sec" onClick={locate}>📍 {loc ? 'Using your location' : 'Use my location'}</button>
        <Link className="btn orange" to="/food/request">Request food</Link>
      </PageHead>
      <Chips options={[{ value: 'places', label: '📍 Places', required: true }, { value: 'distributions', label: '🚚 Food distributions', required: true }]} value={tab} onChange={(v) => { if (v) { setTab(v); setSel(null); } }} />
      <div className="split">
        <div className="sticky">
          <Map points={points} height={520} onSelect={setSel} center={here} />
          <div className="row small muted">{Object.entries(TYPE_COLORS).slice(0, 8).map(([k, c]) => <span key={k}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 5, background: c, marginRight: 4 }} />{label(k)}</span>)}</div>
        </div>
        <div>
          {tab === 'places' ? <>
            <Field placeholder="Search name, address, city, ZIP or food type" value={q} onChange={(e) => setQ(e.target.value)} />
            <Chips options={TYPES} value={type} onChange={setType} />
            <Chips options={[{ value: '2', label: '≤ 2 mi' }, { value: '5', label: '≤ 5 mi' }, { value: '15', label: '≤ 15 mi' }]} value={radius} onChange={setRadius} />
          </> : <p className="muted">Free food events. Registration is optional; walk-ups are welcome while food lasts.</p>}
          {selected ? <Detail x={selected} tab={tab} user={user} onClose={() => setSel(null)} reload={dists.reload} /> : null}
          <ErrorBox error={places.error || dists.error} />
          {(places.loading || dists.loading) && !list.length ? <Loading /> : null}
          {list.map((x) => (
            <div key={x.id} className="card click" onClick={() => setSel(x.id)} style={sel === x.id ? { borderColor: 'var(--green)' } : null}>
              <div className="row between"><h3>{x.name || x.title}</h3>{x.distance != null ? <b style={{ color: 'var(--green)' }}>{x.distance} mi</b> : null}</div>
              <p className="muted small">{tab === 'places' ? `${x.address} · ${x.hours || ''}` : `${fmtDate(x.startsAt)} · ${x.address || x.centerName || ''}`}</p>
              <span className="badge" style={{ background: TYPE_COLORS[tab === 'places' ? x.type : 'distribution'], color: '#fff' }}>{tab === 'places' ? label(x.type) : x.driveThru ? 'Drive-thru' : 'Walk-up'}</span>
              {(x.foodTypes || []).slice(0, 4).map((f) => <Badge key={f}>{f}</Badge>)}
              {x.spotsLeft != null ? <Badge tone="orange">{x.spotsLeft} spots left</Badge> : null}
            </div>
          ))}
          {!list.length && !(places.loading || dists.loading) ? <Empty>Nothing found. Try a wider search.</Empty> : null}
        </div>
      </div>
    </>
  );
}

function Detail({ x, tab, user, onClose, reload }) {
  const nav = useNavigate();
  const [size, setSize] = useState('1');
  const mine = user && (x.registrations || []).some((r) => r.userId === user.id);
  return (
    <div className="card soft">
      <div className="row between"><h2>{x.name || x.title}</h2><button className="btn ghost small" onClick={onClose}>✕</button></div>
      {x.description ? <p>{x.description}</p> : null}
      {tab === 'distributions' ? <p>🗓 {fmtDate(x.startsAt)}{x.endsAt ? ' – ' + new Date(x.endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}</p> : null}
      <p>📍 {x.address}</p>
      {x.hours ? <p>🕒 {x.hours}</p> : null}
      {x.phone ? <p>📞 {x.phone}</p> : null}
      {x.accepts?.length ? <p>📦 Accepts donations: {x.accepts.join(', ')}</p> : null}
      {x.requirements ? <p>✅ {x.requirements}</p> : null}
      {x.volunteersNeeded ? <p>🙋 {x.volunteersNeeded} volunteers needed · <Link to="/volunteer">sign up</Link></p> : null}
      <div className="row" style={{ marginTop: 8 }}>
        <a className="btn small" href={dir(x)} target="_blank" rel="noreferrer">Directions</a>
        {tab === 'places' ? <button className="btn small orange" onClick={() => nav('/food/request?center=' + x.id)}>Request food here</button> : null}
        {tab === 'distributions' && !mine ? (user ? <><input style={{ width: 70, padding: 6, borderRadius: 8, border: '1px solid var(--line)' }} type="number" min="1" value={size} onChange={(e) => setSize(e.target.value)} title="Household size" />
          <button className="btn small sec" onClick={() => submit(() => api(`/distributions/${x.id}/register`, { method: 'POST', body: { householdSize: +size } }), 'Registered! See you there.', reload)}>Pre-register household</button></>
          : <Link className="btn small sec" to="/login">Sign in to pre-register</Link>) : null}
        {mine ? <Badge>✓ Registered</Badge> : null}
      </div>
    </div>
  );
}

export function RequestFood() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [loc, locate] = useLocate();
  const [f, set] = useForm({ type: 'groceries', householdSize: '', children: '', seniors: '', dietaryNeeds: '', allergies: '', urgency: 'normal', preference: 'pickup', address: '', zip: '', notes: '' });
  return (
    <RequireLogin>
      <div className="narrow">
        <h1>Request food</h1>
        <div className="card soft">Free and private. We share only what a coordinator needs to help you. No payment, trade, or volunteering is ever required.</div>
        <div className="card">
          <Chips label="What do you need?" options={[{ value: 'groceries', label: 'Groceries' }, { value: 'meals', label: 'Prepared meals' }, { value: 'emergency', label: 'Emergency food' }, { value: 'baby', label: 'Baby food / formula' }]} value={f.type} onChange={set('type')} />
          <div className="grid g3" style={{ gap: 10 }}>
            <Field label="People in household *" type="number" min="1" value={f.householdSize} onChange={set('householdSize')} />
            <Field label="Children" type="number" value={f.children} onChange={set('children')} />
            <Field label="Seniors 60+" type="number" value={f.seniors} onChange={set('seniors')} />
          </div>
          <Field label="Dietary needs" placeholder="vegetarian, halal, diabetic…" value={f.dietaryNeeds} onChange={set('dietaryNeeds')} />
          <Field label="Allergies" value={f.allergies} onChange={set('allergies')} />
          <Chips label="How urgent?" options={['low', 'normal', 'high', 'emergency']} value={f.urgency} onChange={set('urgency')} />
          {f.urgency === 'emergency' ? <div className="card warn small">For food today, the nearest free meal or pantry on the <Link to="/food">map</Link> may be fastest. For any danger, call 911.</div> : null}
          <Chips label="Pickup or delivery?" options={[{ value: 'pickup', label: 'I can pick up' }, { value: 'delivery', label: 'Please deliver' }]} value={f.preference} onChange={set('preference')} />
          {f.preference === 'delivery' ? <Field label="Delivery address" value={f.address} onChange={set('address')} /> : null}
          <Field label="ZIP" value={f.zip} onChange={set('zip')} />
          <button className="btn sec small" onClick={locate} style={{ marginBottom: 12 }}>{loc ? '📍 Location added' : '📍 Add my location (optional)'}</button>
          <Field label="Anything else?" textarea value={f.notes} onChange={set('notes')} />
          <button className="btn" onClick={() => submit(() => api('/food-requests', { method: 'POST', body: { ...f, householdSize: +f.householdSize, ...(loc || {}), preferredCenterId: sp.get('center') } }), 'Request sent. You will get updates in your account.', () => nav('/account'))}>Send request</button>
        </div>
      </div>
    </RequireLogin>
  );
}

const ALLERGENS = ['milk', 'eggs', 'peanuts', 'tree nuts', 'wheat', 'soy', 'fish', 'shellfish', 'sesame'];
export function DonateFood() {
  const nav = useNavigate();
  const { data: centers } = useApi('/centers');
  const [loc, locate] = useLocate();
  const [f, set] = useForm({ donorType: 'individual', title: '', foodType: 'prepared meals', items: '', quantity: '', unit: 'servings', allergens: [], expiryDays: '1', storage: 'refrigerated', deliveryMethod: 'pickup', address: '', pickupHours: '3', centerId: null, notes: '', safetyConfirmed: false });
  const send = () => submit(() => api('/food-donations', { method: 'POST', body: { ...f, quantity: +f.quantity, servings: f.unit === 'servings' ? +f.quantity : undefined, ...(loc || HEMET), expiry: new Date(Date.now() + (+f.expiryDays || 1) * 864e5).toISOString(), pickupStart: new Date().toISOString(), pickupEnd: new Date(Date.now() + (+f.pickupHours || 3) * 36e5).toISOString() } }),
    f.deliveryMethod === 'pickup' ? 'Thank you! A volunteer driver will be assigned.' : 'Thank you! Please drop it off at the center.', () => nav('/account'));
  return (
    <RequireLogin>
      <PageHead title="Donate food" sub="Restaurants, grocery stores, farms, manufacturers and individuals."><Link className="btn sec" to="/food/rescue">Food rescue board</Link></PageHead>
      <div className="split">
        <div className="card">
          <Chips label="You are a" options={['individual', 'restaurant', 'grocery_store', 'farm', 'manufacturer', 'caterer']} value={f.donorType} onChange={set('donorType')} />
          <Field label="What are you donating? *" placeholder="e.g. 20 trays of pasta" value={f.title} onChange={set('title')} />
          <Chips label="Type" options={['prepared meals', 'packaged food', 'produce', 'bakery', 'dairy', 'grains & rice', 'flour', 'pantry staples']} value={f.foodType} onChange={set('foodType')} />
          <Field label="Item details" value={f.items} onChange={set('items')} />
          <div className="row"><div style={{ flex: 1 }}><Field label="Quantity *" type="number" value={f.quantity} onChange={set('quantity')} /></div><div style={{ flex: 2 }}><Chips label="Unit" options={['servings', 'lbs', 'boxes', 'items']} value={f.unit} onChange={set('unit')} /></div></div>
          <Chips label="Contains allergens" multi options={ALLERGENS} value={f.allergens} onChange={set('allergens')} />
          <Field label="Good for how many days? *" type="number" value={f.expiryDays} onChange={set('expiryDays')} hint="Use the best-by date for packaged food." />
          <Chips label="Storage" options={['refrigerated', 'frozen', 'hot holding', 'room temperature', 'dry']} value={f.storage} onChange={set('storage')} />
          <Chips label="Getting it to us" options={[{ value: 'pickup', label: 'Please pick up' }, { value: 'dropoff', label: 'I’ll drop off' }]} value={f.deliveryMethod} onChange={set('deliveryMethod')} />
          {f.deliveryMethod === 'pickup' ? <>
            <Field label="Pickup address" value={f.address} onChange={set('address')} />
            <button className="btn sec small" onClick={locate} style={{ marginBottom: 12 }}>{loc ? '📍 Location added' : '📍 Use my location'}</button>
            <Field label="Pickup window (hours from now)" type="number" value={f.pickupHours} onChange={set('pickupHours')} />
          </> : null}
          <Chips label={f.deliveryMethod === 'pickup' ? 'Deliver to (optional)' : 'Drop-off center'} options={(centers || []).filter((c) => (c.accepts || []).includes('food') || c.type === 'food_bank').map((c) => ({ value: c.id, label: c.name }))} value={f.centerId} onChange={set('centerId')} />
          <Field label="Notes" textarea value={f.notes} onChange={set('notes')} />
          <Check label="I confirm this food meets the safety checklist" value={f.safetyConfirmed} onChange={set('safetyConfirmed')} />
          <button className="btn" onClick={send}>Submit donation</button>
        </div>
        <div>
          <div className="card warn"><h3>Food safety checklist</h3><ul className="small"><li>Cold food at or below 41°F / 5°C; hot food at or above 135°F / 57°C</li><li>Allergens labeled and prep time noted</li><li>Packaged food sealed and in date</li><li>No home-canned or unpasteurized items</li></ul></div>
          <div className="card soft small">The federal Bill Emerson Good Samaritan Food Donation Act protects good-faith food donors in the U.S. Confirm local rules before launch.</div>
        </div>
      </div>
    </RequireLogin>
  );
}

export function FoodRescue() {
  const { has } = useAuth();
  const { data, error, reload } = useApi('/food-donations?status=available');
  return (
    <>
      <PageHead title="Food rescue board" sub="Available donations, soonest-expiring first." />
      <ErrorBox error={error} />
      <div className="grid g2">
        {(data || []).map((d) => (
          <div className="card" key={d.id}>
            <div className="row between"><h3>{d.title}</h3>{d.expiringSoon ? <Badge tone="red">⏰ {d.hoursLeft}h left</Badge> : <Badge>{Math.round(d.hoursLeft / 24)}d left</Badge>}</div>
            <p className="muted small">{d.donorName} · {d.quantity} {d.unit} · {d.storage}</p>
            {d.allergens?.length ? <p className="small">Allergens: {d.allergens.join(', ')}</p> : null}
            {has('center_manager', 'organization') ? <button className="btn small" onClick={() => submit(() => api(`/food-donations/${d.id}/claim`, { method: 'POST', body: {} }), 'Claimed!', reload)}>Claim for my center</button> : null}
          </div>
        ))}
      </div>
      {data && !data.length ? <Empty>No available donations right now.</Empty> : null}
    </>
  );
}
