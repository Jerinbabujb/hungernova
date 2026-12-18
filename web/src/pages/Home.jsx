import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, useApi, HEMET, money } from '../lib';

const TILES = [
  ['/food', '📍', 'Find Free Food', 'Food banks, meals, fridges, shelters on a map', '#1f7a4d'],
  ['/food?tab=distributions', '🚚', 'Food Distributions', 'Upcoming free food events near you', '#d62f6f'],
  ['/food/request', '🥫', 'Request Food or Groceries', 'Meals, groceries, emergency food', '#e8742a'],
  ['/food/donate', '🍎', 'Donate Food', 'Surplus meals, produce, pantry staples', '#1f7a4d'],
  ['/donate-goods?category=clothing', '👕', 'Donate New or Used Clothes', 'Adults, kids, babies, coats, uniforms', '#2563a8'],
  ['/donate-goods?category=furniture', '🛋️', 'Donate Furniture, Electronics & Household Goods', 'Beds, laptops, kitchenware, books', '#8a5a2b'],
  ['/barter', '🔄', 'Exchange or Barter Items', 'Trade what you have for what you need', '#0f766e'],
  ['/auctions', '🔨', 'Sell or Auction Donated Items', 'Proceeds fund the mission', '#b45309'],
  ['/campaigns', '💚', 'Donate Money', 'One-time or monthly', '#1f7a4d'],
  ['/campaigns/new', '📣', 'Start a Fundraising Campaign', 'For verified organizations', '#be123c'],
  ['/food?type=collection_center', '🏬', 'Find Collection Centers', 'Drop-off & pickup points', '#8a5a2b'],
  ['/volunteer', '🙋', 'Volunteer or Deliver', 'Shifts and driving routes', '#e8742a'],
  ['/partners', '🏢', 'Become a Business or Corporate Partner', 'Restaurants, retailers, sponsors', '#334155'],
  ['/recovery', '🤝', 'Drug & Alcohol Recovery Support', 'Confidential help and treatment finder', '#7c3aed'],
  ['/goods', '🎁', 'Browse Free Items', 'Clothes, furniture, electronics', '#6b4fa3'],
  ['/support', 'ℹ️', 'Support Center', 'About, impact reports, legal', '#5f6b66'],
];

export function Landing() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const { data: impact } = useApi('/impact');
  const { data: dists } = useApi('/distributions');
  const { data: camps } = useApi('/campaigns');
  return (
    <>
      <div className="hero">
        <div>
          <h1>Rescue Food.<br />Share Goods.<br />End Hunger.</h1>
          <p>One place to get free food, clothing, household essentials and recovery support, and to give money, food, goods or your time.</p>
          <div className="row" style={{ marginTop: 18 }}>
            <Link className="btn sec" to="/food">I need food</Link>
            <Link className="btn orange" to="/food/donate">I want to give</Link>
          </div>
        </div>
        <div className="find">
          <h2>Find free food near you</h2>
          <form onSubmit={(e) => { e.preventDefault(); nav('/food?q=' + encodeURIComponent(q)); }} className="row">
            <input style={{ flex: 1, padding: 12, borderRadius: 10, border: 0, font: 'inherit' }} placeholder="City, ZIP, address or food type" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn orange">Search</button>
          </form>
          {dists?.[0] ? <p style={{ marginTop: 14 }}>Next distribution: <b style={{ color: '#fff' }}>{dists[0].title}</b> · {new Date(dists[0].startsAt).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}</p> : null}
          <p className="small" style={{ marginTop: 8 }}>Food help never requires payment, trading or volunteering.</p>
        </div>
      </div>

      <div className="grid g4">
        {TILES.map(([to, ic, t, s, c]) => (
          <Link key={t} to={to} className="tile"><div className="ic" style={{ background: c + '1a' }}>{ic}</div><b>{t}</b><small>{s}</small></Link>
        ))}
      </div>

      {impact ? (
        <section>
          <h2>Impact so far</h2>
          <div className="grid g4">
            {[['Meals distributed', impact.mealsDistributed], ['Food rescued (lbs)', impact.foodRescuedLbs], ['Households assisted', impact.householdsAssisted], ['Clothing items', impact.clothingItems], ['Goods reused', impact.goodsReused], ['Volunteer hours', impact.volunteerHours], ['Deliveries', impact.deliveriesCompleted], ['Funds raised', money(impact.moneyRaised)]].map(([k, v]) => (
              <div className="stat" key={k}><b>{typeof v === 'number' ? Math.round(v).toLocaleString() : v}</b>{k}</div>
            ))}
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>{impact.note} <Link to="/impact">Full impact report →</Link></p>
        </section>
      ) : null}

      <section>
        <h2>How it works</h2>
        <div className="steps">
          {[['Source', 'Donors, businesses and partners offer food, goods, money and time.'], ['Register', 'We record donations, verify partners and check food safety.'], ['Assess', 'Direct to people, a collection center, an exchange, or an approved auction.'], ['Match', 'Resources are matched to requests and local needs.'], ['Collect & distribute', 'Drop-offs, volunteer pickups, deliveries and events.'], ['Track', 'Inventory, delivery status and transactions are logged.'], ['Report', 'We publish what was collected, delivered, raised and spent.']].map(([t, s]) => <div key={t}><b>{t}</b><p className="small muted">{s}</p></div>)}
        </div>
      </section>

      {camps?.length ? (
        <section>
          <div className="row between"><h2>Active campaigns</h2><Link to="/campaigns">See all →</Link></div>
          <div className="grid g3">
            {camps.slice(0, 3).map((c) => (
              <Link to={`/campaigns/${c.id}`} key={c.id} className="card click" style={{ color: 'inherit' }}>
                <h3>{c.title}</h3><p className="muted small">by {c.organizerName}</p>
                <div className="bar"><div style={{ width: c.percent + '%' }} /></div>
                <b>{money(c.raised)}</b> <span className="muted">of {money(c.goal)}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card purple">
        <div className="row between">
          <div><h2>Struggling with drugs or alcohol?</h2><p>Free, confidential help: SAMHSA National Helpline <b>1-800-662-4357</b> (24/7, English & Spanish). In a crisis call or text <b>988</b>. Emergency: <b>911</b>.</p></div>
          <Link className="btn" to="/recovery" style={{ background: '#7c3aed', borderColor: '#7c3aed' }}>Find recovery support</Link>
        </div>
      </section>
    </>
  );
}

// Floating multilingual help assistant (free, rule-based)
export function Assistant() {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([{ from: 'bot', text: 'Hi! Ask me where to find free food, distributions, clothes, recovery help, volunteer shifts, or how to donate. ¡También en español!' }]);
  const [text, setText] = useState('');
  const body = useRef(null);
  useEffect(() => { body.current?.scrollTo(0, 1e6); }, [msgs]);
  const SCREEN = { Map: '/food', RequestFood: '/food/request', Recovery: '/recovery', Goods: '/goods', DonateGoods: '/donate-goods', DonateFood: '/food/donate', Campaigns: '/campaigns', Volunteer: '/volunteer', Deliveries: '/deliveries', Barter: '/barter' };
  const send = async (t = text) => {
    if (!t.trim()) return;
    setMsgs((m) => [...m, { from: 'me', text: t }]); setText('');
    try { const r = await api('/assistant', { method: 'POST', body: { message: t, ...HEMET } }); setMsgs((m) => [...m, { from: 'bot', ...r, text: r.reply }]); }
    catch (e) { setMsgs((m) => [...m, { from: 'bot', text: e.message }]); }
  };
  return (
    <>
      {open ? (
        <div className="chatbox">
          <div className="chathead"><span>💬 HungerNova Assistant</span><button className="btn ghost small" style={{ color: '#fff' }} onClick={() => setOpen(false)}>✕</button></div>
          <div className="chatbody" ref={body}>
            {msgs.map((m, i) => (
              <div key={i} className={'bub ' + m.from}>
                {m.text}
                {(m.results || []).map((r) => <div key={r.id} className="small" style={{ borderTop: '1px solid #ddd', marginTop: 6, paddingTop: 6 }}><b>{r.name}</b><br />{[r.distance != null && `${r.distance} mi`, r.detail, r.address].filter(Boolean).join(' · ')}</div>)}
                <div className="row" style={{ marginTop: 6 }}>{(m.actions || []).map((a) => a.link ? <a key={a.label} className="btn small sec" href={a.link}>{a.label}</a> : <button key={a.label} className="btn small sec" onClick={() => nav(SCREEN[a.screen] || '/')}>{a.label}</button>)}</div>
              </div>
            ))}
            {msgs.length === 1 ? <div className="row">{['Free food today?', 'Food distributions', 'I need a coat', 'Help with addiction', 'Necesito comida'].map((q) => <button key={q} className="chip" onClick={() => send(q)}>{q}</button>)}</div> : null}
          </div>
          <form className="chatin" onSubmit={(e) => { e.preventDefault(); send(); }}><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask anything…" /><button className="btn small">Send</button></form>
        </div>
      ) : null}
      <button className="btn chatfab" onClick={() => setOpen(!open)} style={{ borderRadius: 999, padding: '12px 18px', boxShadow: '0 8px 20px rgba(0,0,0,.2)' }}>{open ? '✕' : '💬 Need help?'}</button>
    </>
  );
}
