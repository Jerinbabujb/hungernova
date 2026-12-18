import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, useApi, useAuth, HEMET, label, submit, Field, Chips, Check, Badge, Empty, ErrorBox, Loading, RequireLogin, PageHead, useForm } from '../lib';
import { useLocate } from './Food';

const CATS = [
  { value: 'clothing', label: '👕 Clothing' }, { value: 'furniture', label: '🛋️ Furniture' }, { value: 'electronics', label: '💻 Electronics' },
  { value: 'home', label: '🍳 Home essentials' }, { value: 'education', label: '🎒 Education & work' }, { value: 'other', label: '📦 Other' },
];
const SUBS = {
  clothing: ['adult', 'children', 'baby', 'shoes', 'coats', 'uniforms', 'seasonal', 'accessories'],
  furniture: ['beds', 'tables', 'chairs', 'desks', 'shelves', 'storage', 'sofas'],
  electronics: ['laptops', 'computers', 'phones', 'tablets', 'monitors', 'household electronics'],
  home: ['kitchenware', 'appliances', 'bedding', 'lamps', 'cleaning supplies', 'baby gear'],
  education: ['books', 'school supplies', 'backpacks', 'office equipment'],
  other: ['tools', 'sports', 'toys', 'hygiene'],
};
const PROHIBITED = ['Hazardous materials, chemicals, weapons, ammunition', 'Recalled products (check CPSC/recalls.gov)', 'Stolen, counterfeit or illegal goods', 'Damaged car seats, unsafe cribs, frayed electrical cords', 'Opened or expired medicines, alcohol, tobacco', 'Soiled, wet, moldy or infested clothing and bedding', 'Electronics that are not data-wiped or not yours'];
const emoji = (c) => (CATS.find((x) => x.value === c) || CATS[5]).label.split(' ')[0];

function readPhoto(file) {
  return new Promise((res) => {
    const img = new Image(); const r = new FileReader();
    r.onload = () => { img.onload = () => { const s = Math.min(1, 640 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.6)); }; img.src = r.result; };
    r.readAsDataURL(file);
  });
}

export function DonateGoods() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { data: centers } = useApi('/centers');
  const [loc, locate] = useLocate();
  const [f, set, setF] = useForm({ category: sp.get('category') || 'clothing', subcategory: null, title: '', description: '', condition: 'gently_used', sizes: '', gender: null, season: null, quantity: '1', dimensions: '', estimatedValue: '', faults: '', disposition: 'direct_to_people', deliveryMethod: 'dropoff', address: '', transport: '', centerId: null, photos: [], ownershipDeclared: false, cleanConfirmed: false, dataWiped: false });
  const cat = f.category;
  const send = () => submit(() => api('/goods', { method: 'POST', body: { ...f, quantity: +f.quantity || 1, estimatedValue: f.estimatedValue ? +f.estimatedValue : undefined, ...(loc || HEMET) } }), (g) => `Thank you! Receipt #${g.receiptNo}.`, () => nav('/account'));
  return (
    <RequireLogin>
      <PageHead title={cat === 'clothing' ? 'Donate clothing' : 'Donate goods & essentials'} sub="Individuals, retailers, brands, manufacturers, charities and companies." />
      <div className="split">
        <div className="card">
          <Chips label="Category" options={CATS.map((c) => ({ ...c, required: true }))} value={cat} onChange={(v) => setF((x) => ({ ...x, category: v, subcategory: null }))} />
          <Chips label="Type" options={SUBS[cat]} value={f.subcategory} onChange={set('subcategory')} />
          <Field label="Title *" value={f.title} onChange={set('title')} placeholder={cat === 'clothing' ? 'e.g. Bag of kids winter clothes' : 'e.g. Wooden desk'} />
          <Field label="Description" textarea value={f.description} onChange={set('description')} />
          <label className="field"><span>Photos (up to 4)</span><input type="file" accept="image/*" multiple onChange={async (e) => { const ps = await Promise.all([...e.target.files].slice(0, 4).map(readPhoto)); setF((x) => ({ ...x, photos: [...x.photos, ...ps].slice(0, 4) })); }} /></label>
          <div className="row" style={{ marginBottom: 12 }}>{f.photos.map((p, i) => <img key={i} src={p} className="thumb" alt="" onClick={() => setF((x) => ({ ...x, photos: x.photos.filter((_, j) => j !== i) }))} title="Click to remove" />)}</div>
          <Chips label="Condition *" options={[{ value: 'new', label: 'New (tags)' }, { value: 'unused', label: 'Unused' }, { value: 'gently_used', label: 'Gently used' }, { value: 'used_fair', label: 'Used / fair' }, { value: 'unsuitable_for_direct', label: 'Not suitable for direct use' }]} value={f.condition} onChange={set('condition')} />
          {cat === 'clothing' ? <>
            <Field label="Sizes" placeholder="Kids 6, 8 / Adult M, L / Shoes 9" value={f.sizes} onChange={set('sizes')} />
            <Chips label="For" options={['men', 'women', 'unisex', 'boys', 'girls', 'baby']} value={f.gender} onChange={set('gender')} />
            <Chips label="Season" options={['all season', 'winter', 'summer', 'school']} value={f.season} onChange={set('season')} />
          </> : <Field label="Dimensions" placeholder='48" x 30" x 30"' value={f.dimensions} onChange={set('dimensions')} />}
          <div className="row"><div style={{ flex: 1 }}><Field label="Quantity" type="number" value={f.quantity} onChange={set('quantity')} /></div><div style={{ flex: 1 }}><Field label="Est. value $ (optional)" type="number" value={f.estimatedValue} onChange={set('estimatedValue')} /></div></div>
          <Field label="Known faults or damage" value={f.faults} onChange={set('faults')} />
          <Chips label="Where should it go?" options={[{ value: 'direct_to_people', label: 'Directly to people in need' }, { value: 'collection_center', label: 'A collection center' }, { value: 'exchange', label: 'Community exchange' }, { value: 'auction_resale', label: 'Sell/auction to fund the mission' }]} value={f.disposition} onChange={set('disposition')} />
          <Chips label="Getting it to us" options={[{ value: 'dropoff', label: 'I’ll drop off' }, { value: 'pickup', label: 'Schedule a pickup' }]} value={f.deliveryMethod} onChange={set('deliveryMethod')} />
          {f.deliveryMethod === 'pickup' ? <>
            <Field label="Pickup address" value={f.address} onChange={set('address')} />
            <button className="btn sec small" onClick={locate} style={{ marginBottom: 12 }}>{loc ? '📍 Location added' : '📍 Use my location'}</button>
            {['furniture', 'home'].includes(cat) ? <Field label="Handling needs" placeholder="2nd floor, needs 2 people…" value={f.transport} onChange={set('transport')} /> : null}
          </> : <Chips label="Drop-off center" options={(centers || []).filter((c) => (c.accepts || []).includes(cat) || c.type === 'collection_center').map((c) => ({ value: c.id, label: c.name }))} value={f.centerId} onChange={set('centerId')} />}
          {cat === 'clothing' ? <Check label="Items are clean, dry and free of stains, damage or pests" value={f.cleanConfirmed} onChange={set('cleanConfirmed')} /> : null}
          {cat === 'electronics' ? <Check label="I factory-reset / wiped all personal data and removed accounts (iCloud/Google lock)" value={f.dataWiped} onChange={set('dataWiped')} /> : null}
          <Check label="I own these items, they are not stolen, recalled or prohibited, and I authorize HungerNova to distribute, exchange or sell them as chosen above" value={f.ownershipDeclared} onChange={set('ownershipDeclared')} />
          <button className="btn" onClick={send}>Submit donation</button>
        </div>
        <div>
          <div className="card danger"><h3>Prohibited items</h3><ul className="small">{PROHIBITED.map((p) => <li key={p}>{p}</li>)}</ul></div>
          <div className="card soft small"><h3>What happens next</h3><ol><li>You get a receipt number right away.</li><li>Staff review the item against quality and safety standards.</li><li>Approved items go to people, a center, the exchange, or an authorized auction.</li><li>Pickups are assigned to volunteer drivers. Large items get a 2-person crew.</li><li>Track status any time in your account.</li></ol></div>
          <div className="card blue small"><h3>Recipient organizations</h3><p>Need specific sizes, uniforms or furniture? <Link to="/needs">Post on the Needs Board</Link>.</p></div>
        </div>
      </div>
    </RequireLogin>
  );
}

export function Goods() {
  const [sp] = useSearchParams();
  const [cat, setCat] = useState(sp.get('category'));
  const [q, setQ] = useState('');
  const { data, error, loading } = useApi(`/goods?${cat ? 'category=' + cat : ''}${q ? '&q=' + encodeURIComponent(q) : ''}`);
  return (
    <>
      <PageHead title="Free clothes & goods" sub="Donated items available to people and organizations in need."><Link className="btn sec" to="/needs">📋 Needs board</Link><Link className="btn" to="/donate-goods">+ Donate items</Link></PageHead>
      <Field placeholder="Search (coat size 8, laptop, bed…)" value={q} onChange={(e) => setQ(e.target.value)} />
      <Chips options={CATS} value={cat} onChange={setCat} />
      <ErrorBox error={error} />
      {loading && !data ? <Loading /> : null}
      <div className="grid g3">
        {(data || []).map((g) => (
          <Link key={g.id} to={`/goods/${g.id}`} className="card click" style={{ color: 'inherit' }}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              {g.photos?.[0] ? <img src={g.photos[0]} className="thumb" alt="" /> : <div className="thumb">{emoji(g.category)}</div>}
              <div><h3>{g.title}</h3><p className="small muted">{[label(g.condition), g.sizes, g.dimensions, g.quantity > 1 && `×${g.quantity}`].filter(Boolean).join(' · ')}</p>
                <Badge>{g.category}</Badge>{g.disposition === 'auction_resale' ? <Badge tone="orange">For auction</Badge> : null}</div>
            </div>
          </Link>
        ))}
      </div>
      {data && !data.length ? <Empty>No items match yet.</Empty> : null}
    </>
  );
}

export function GoodsDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: g } = useApi(`/goods/${id}`);
  const [note, setNote] = useState('');
  if (!g) return <Loading />;
  return (
    <div className="split">
      <div>
        {g.photos?.length ? <div className="row">{g.photos.map((p, i) => <img key={i} src={p} style={{ width: '48%', borderRadius: 12 }} alt="" />)}</div> : <div className="card" style={{ fontSize: 80, textAlign: 'center' }}>{emoji(g.category)}</div>}
      </div>
      <div>
        <h1>{g.title}</h1>
        <p><Badge>{g.category}</Badge><Badge tone="blue">{label(g.condition)}</Badge><Badge tone="gray">{label(g.status)}</Badge></p>
        <div className="card">
          {g.description ? <p>{g.description}</p> : null}
          {g.sizes ? <p>📏 Sizes: {g.sizes}</p> : null}
          {g.dimensions ? <p>📐 {g.dimensions}</p> : null}
          {g.faults ? <p>⚠️ Faults: {g.faults}</p> : null}
          {g.category === 'electronics' ? <p>🔒 Data wiped: {g.dataWiped ? 'Yes' : 'No'}</p> : null}
          <p>📦 Quantity: {g.quantity || 1}</p>
          <p className="muted small">Donated by {g.donorName}</p>
        </div>
        {g.disposition === 'auction_resale' ? <p className="muted">This item is being sold to raise funds. <Link to="/auctions">See auctions</Link>.</p> : user ? (
          <div className="card"><h3>Request this item</h3><Field textarea placeholder="Who is it for? Size needed?" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn" onClick={() => submit(() => api(`/goods/${g.id}/request`, { method: 'POST', body: { note } }), 'Request sent. The center will contact you.')}>Send request</button></div>
        ) : <Link className="btn sec" to="/login">Sign in to request</Link>}
      </div>
    </div>
  );
}

export function Needs() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, error, reload } = useApi('/needs');
  const [show, setShow] = useState(false);
  const [f, set] = useForm({ title: '', category: 'clothing', sizes: '', quantity: '', season: '', description: '', urgency: 'normal' });
  return (
    <>
      <PageHead title="Needs board" sub="Specific requests from shelters, schools and nonprofits: sizes, uniforms, seasonal clothing, beds and more.">
        {user ? <button className="btn sec" onClick={() => setShow(!show)}>{show ? 'Cancel' : '+ Post a need'}</button> : null}
      </PageHead>
      {show ? (
        <div className="card narrow">
          <Field label="What is needed?" value={f.title} onChange={set('title')} />
          <Chips label="Category" options={CATS} value={f.category} onChange={set('category')} />
          <div className="row"><div style={{ flex: 1 }}><Field label="Sizes" value={f.sizes} onChange={set('sizes')} /></div><div style={{ flex: 1 }}><Field label="Quantity" type="number" value={f.quantity} onChange={set('quantity')} /></div></div>
          <Chips label="Urgency" options={['normal', 'high']} value={f.urgency} onChange={set('urgency')} />
          <Field label="Details" textarea value={f.description} onChange={set('description')} />
          <button className="btn" onClick={() => submit(() => api('/needs', { method: 'POST', body: { ...f, quantity: +f.quantity || 1 } }), 'Posted!', () => { setShow(false); reload(); })}>Post need</button>
        </div>
      ) : null}
      <ErrorBox error={error} />
      <div className="grid g2">
        {(data || []).map((n) => (
          <div className="card" key={n.id}>
            <div className="row between"><h3>{n.title}</h3>{n.urgency === 'high' ? <Badge tone="red">Urgent</Badge> : null}</div>
            <p className="small muted">{n.requesterName} · {n.category}{n.sizes ? ' · ' + n.sizes : ''}</p>
            {n.description ? <p>{n.description}</p> : null}
            <div className="bar"><div style={{ width: `${Math.min(100, ((n.pledged || 0) / (n.quantity || 1)) * 100)}%` }} /></div>
            <p className="small"><b>{n.pledged || 0}</b> of {n.quantity} pledged</p>
            <div className="row">
              <button className="btn small" onClick={() => (user ? submit(() => api(`/needs/${n.id}/pledge`, { method: 'POST', body: { quantity: 1 } }), 'Thank you for your pledge!', reload) : nav('/login'))}>Pledge 1</button>
              <Link className="btn small sec" to={`/donate-goods?category=${n.category}`}>Donate items</Link>
            </div>
          </div>
        ))}
      </div>
      {data && !data.length ? <Empty>No open needs right now.</Empty> : null}
    </>
  );
}
