import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useApi, useAuth, fmtDate, money, label, submit, Field, Chips, Badge, Empty, ErrorBox, Loading, RequireLogin, PageHead, useForm } from '../lib';

// ------------------------------------------------------------ Barter & Exchange
export function Barter() {
  const { user } = useAuth();
  const [tab, setTab] = useState('browse');
  const [q, setQ] = useState('');
  const list = useApi(tab !== 'proposals' ? `/barter?q=${encodeURIComponent(q)}${tab === 'mine' ? '&mine=true' : ''}` : null, [tab]);
  const props = useApi(tab === 'proposals' && user ? '/barter-proposals' : null, [tab]);
  return (
    <>
      <PageHead title="Barter & Exchange" sub="Offer something you have for something you need, without cash." />
      <div className="card soft">Exchange is always optional. It is <b>never</b> a condition for receiving food or emergency help. People with nothing to trade still get help.</div>
      <Chips options={[{ value: 'browse', label: 'Browse', required: true }, { value: 'new', label: '+ New listing', required: true }, ...(user ? [{ value: 'mine', label: 'My listings', required: true }, { value: 'proposals', label: 'Proposals & chat', required: true }] : [])]} value={tab} onChange={(v) => v && setTab(v)} />
      {tab === 'new' ? <NewListing done={() => setTab('mine')} /> : null}
      {tab === 'browse' || tab === 'mine' ? <>
        <Field placeholder="Search offers and wants" value={q} onChange={(e) => setQ(e.target.value)} />
        <ErrorBox error={list.error} />
        <div className="grid g2">{(list.data || []).map((l) => <ListingCard key={l.id} l={l} user={user} reload={list.reload} goProposals={() => setTab('proposals')} />)}</div>
        {list.data && !list.data.length ? <Empty>No listings yet.</Empty> : null}
      </> : null}
      {tab === 'proposals' ? <div className="grid g2">{(props.data || []).map((p) => <Proposal key={p.id} p={p} me={user} reload={props.reload} />)}{props.data && !props.data.length ? <Empty>No proposals yet.</Empty> : null}</div> : null}
    </>
  );
}

function ListingCard({ l, user, reload, goProposals }) {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [handoff, setHandoff] = useState('collection_center');
  const own = user && l.userId === user.id;
  return (
    <div className="card">
      <div className="row between small muted"><span>{l.userName}{l.verifiedUser ? ' ✔︎ verified' : ''} · {l.city}</span><Badge>{label(l.status)}</Badge></div>
      <p style={{ marginTop: 6 }}><b style={{ color: 'var(--green)' }}>Offers:</b> {l.offer}</p>
      <p><b style={{ color: 'var(--orange)' }}>Wants:</b> {l.want}</p>
      {l.description ? <p className="muted small">{l.description}</p> : null}
      {l.condition ? <p className="small muted">Condition: {label(l.condition)}{l.estimatedValue ? ` · value guide ~$${l.estimatedValue}` : ''}</p> : null}
      {own ? (l.status === 'active' ? <button className="btn small sec" onClick={() => submit(() => api(`/barter/${l.id}`, { method: 'PATCH', body: { status: 'closed' } }), null, reload)}>Close listing</button> : null)
        : l.status === 'active' ? (open ? <div>
          <Field textarea placeholder="What will you offer in exchange?" value={text} onChange={(e) => setText(e.target.value)} />
          <Chips label="Handoff" options={[{ value: 'collection_center', label: 'At a collection center' }, { value: 'volunteer_delivery', label: 'Volunteer delivery' }, { value: 'meet_public', label: 'Public place' }]} value={handoff} onChange={setHandoff} />
          <button className="btn small" onClick={() => submit(() => api(`/barter/${l.id}/propose`, { method: 'POST', body: { offerText: text, handoff } }), 'Proposal sent!', goProposals)}>Send proposal</button>
        </div> : <button className="btn small" onClick={() => (user ? setOpen(true) : nav('/login'))}>Propose exchange</button>) : null}
      {user && !own ? <button className="btn ghost small" onClick={() => submit(() => api('/reports', { method: 'POST', body: { type: 'listing_report', targetId: l.id, targetType: 'barter', reason: 'Reported from listing' } }), 'Reported to moderators.')}>Report</button> : null}
    </div>
  );
}

function NewListing({ done }) {
  const { user } = useAuth();
  const [f, set] = useForm({ offer: '', want: '', category: 'household', condition: 'gently_used', description: '', estimatedValue: '', city: user?.city || 'Hemet' });
  if (!user) return <RequireLogin />;
  return (
    <div className="card narrow">
      <Field label="I can offer *" placeholder="An item, or a service like yard work or tutoring" value={f.offer} onChange={set('offer')} />
      <Field label="I need *" placeholder="An item, service or essential" value={f.want} onChange={set('want')} />
      <Chips label="Category" options={['household', 'clothing', 'baby', 'electronics', 'furniture', 'education', 'service', 'other']} value={f.category} onChange={set('category')} />
      <Chips label="Condition (honest disclosure)" options={['new', 'gently_used', 'used_fair', 'service']} value={f.condition} onChange={set('condition')} />
      <Field label="Description" textarea value={f.description} onChange={set('description')} />
      <Field label="Optional value guide $" hint="Only a guide, not a guaranteed market price." type="number" value={f.estimatedValue} onChange={set('estimatedValue')} />
      <Field label="City" value={f.city} onChange={set('city')} />
      <button className="btn" onClick={() => submit(() => api('/barter', { method: 'POST', body: f }), 'Listing posted.', done)}>Post listing</button>
    </div>
  );
}

function Proposal({ p, me, reload }) {
  const [msg, setMsg] = useState('');
  const act = (a, body) => submit(() => api(`/barter-proposals/${p.id}/${a}`, { method: 'POST', body: body || {} }), null, reload);
  const incoming = p.toId === me.id;
  return (
    <div className="card">
      <div className="row between"><h3>{p.listing?.offer} ⇄</h3><Badge>{p.status}</Badge></div>
      <p className="small muted">{incoming ? `${p.fromName} offers:` : 'You offered:'} {p.offerText} · handoff: {label(p.handoff)}</p>
      <div style={{ background: 'var(--bg)', borderRadius: 10, padding: 10, margin: '8px 0', maxHeight: 200, overflow: 'auto' }}>
        {(p.messages || []).map((m) => <p key={m.id} className="small"><b>{m.fromId === me.id ? 'You' : m.fromName}:</b> {m.text}</p>)}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); act('message', { text: msg }); setMsg(''); }}><input style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid var(--line)' }} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Message…" /><button className="btn small">Send</button></form>
      <div className="row" style={{ marginTop: 8 }}>
        {incoming && p.status === 'pending' ? <><button className="btn small" onClick={() => act('accept')}>Accept</button><button className="btn small sec" onClick={() => act('decline')}>Decline</button></> : null}
        {!incoming && p.status === 'pending' ? <button className="btn small sec" onClick={() => act('cancel')}>Cancel</button> : null}
        {p.status === 'accepted' ? <button className="btn small" onClick={() => act('complete')}>Mark completed</button> : null}
        {['accepted', 'pending'].includes(p.status) ? <button className="btn small danger" onClick={() => act('dispute', { reason: 'Reported from web' })}>Report problem</button> : null}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ Auctions & resale
function Countdown({ iso }) {
  const [, t] = useState(0);
  useEffect(() => { const i = setInterval(() => t((x) => x + 1), 1000); return () => clearInterval(i); }, []);
  const ms = new Date(iso) - Date.now();
  if (!iso) return null;
  if (ms <= 0) return <b>Closed</b>;
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4), s = Math.floor((ms % 6e4) / 1000);
  return <b style={{ color: 'var(--orange)' }}>⏱ {d ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s}s`}</b>;
}

export function Auctions() {
  const { data, error } = useApi('/auctions');
  const { has } = useAuth();
  return (
    <>
      <PageHead title="Auctions & Resale" sub="Donated items not needed for direct distribution are sold to fund free meals and essentials. All proceeds are recorded and reported.">
        <Link className="btn sec" to="/orders">My orders</Link>
        {has('admin', 'center_manager') ? <Link className="btn" to="/admin?tab=create">+ List an item</Link> : null}
      </PageHead>
      <ErrorBox error={error} />
      <div className="grid g3">
        {(data || []).map((a) => (
          <Link key={a.id} to={`/auctions/${a.id}`} className="card click" style={{ color: 'inherit' }}>
            <div className="row between"><h3>{a.title}</h3><Badge tone={a.mode === 'fixed' ? 'blue' : 'orange'}>{a.mode === 'fixed' ? 'Buy now' : 'Auction'}</Badge></div>
            <p className="small muted">{label(a.condition)} · {a.purpose}</p>
            <div className="row between"><b style={{ fontSize: 22, color: 'var(--green)' }}>{money(a.mode === 'fixed' ? a.fixedPrice : a.currentBid || a.openingBid)}</b>{a.mode === 'auction' ? <span className="small"><Countdown iso={a.closesAt} /> · {a.bidCount} bids</span> : null}</div>
          </Link>
        ))}
      </div>
      {data && !data.length ? <Empty>No live listings right now.</Empty> : null}
      <div className="card soft small" style={{ marginTop: 20 }}><b>How proceeds are used:</b> only disclosed, authorized costs (processing, transport, storage, repairs) are deducted. Net proceeds go to the stated charitable purpose and appear in impact reports.</div>
    </>
  );
}

export function AuctionDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { data: a, reload } = useApi(`/auctions/${id}`);
  const [amt, setAmt] = useState('');
  if (!a) return <Loading />;
  return (
    <div className="split">
      <div>
        <h1>{a.title}</h1>
        <p><Badge>{label(a.condition)}</Badge><Badge tone="gray">{a.status}</Badge></p>
        <div className="card">
          <p>{a.description}</p>
          {a.conditionReport ? <p>🔎 Condition report: {a.conditionReport}</p> : null}
          <p>🚚 Fulfillment: {label(a.fulfillment)}</p>
          <p>💚 Purpose: {a.purpose}</p>
          {a.terms ? <p className="small muted">Terms: {a.terms}</p> : null}
          <p className="small muted">The donor authorized this sale. HungerNova acts as the seller on behalf of the charitable program.</p>
        </div>
      </div>
      <div className="card">
        {a.status !== 'live' ? <h2>{a.status === 'sold' ? `Sold for ${money(a.salePrice)}` : 'Closed'}</h2> : a.mode === 'fixed' ? <>
          <h2>{money(a.fixedPrice)}</h2>
          <button className="btn" onClick={() => (user ? submit(() => api(`/auctions/${a.id}/buy`, { method: 'POST', body: {} }), 'Reserved! Complete the demo payment in My orders.', () => nav('/orders')) : nav('/login'))}>Buy now</button>
        </> : <>
          <div className="row between"><h2>{a.currentBid ? `Current bid ${money(a.currentBid)}` : 'No bids yet'}</h2><Countdown iso={a.closesAt} /></div>
          <p className="small muted">Opening {money(a.openingBid)} · increment {money(a.increment)}{a.reservePrice ? ' · reserve set' : ''}</p>
          <div className="row"><input type="number" style={{ flex: 1, padding: 10, borderRadius: 10, border: '1px solid var(--line)' }} placeholder={`${a.minNextBid} or more`} value={amt} onChange={(e) => setAmt(e.target.value)} />
            <button className="btn" onClick={() => (user ? submit(() => api(`/auctions/${a.id}/bid`, { method: 'POST', body: { amount: +(amt || a.minNextBid) } }), 'Bid placed!', () => { setAmt(''); reload(); }) : nav('/login'))}>Place bid</button></div>
          <h3 style={{ marginTop: 16 }}>Bid history</h3>
          {(a.bids || []).map((b, i) => <p key={i} className="small">{money(b.amount)} · {b.bidder} · {fmtDate(b.at)}</p>)}
          {!a.bids?.length ? <p className="muted small">No bids yet.</p> : null}
        </>}
      </div>
    </div>
  );
}

export function Orders() {
  const { data, reload } = useApi('/orders');
  const [card, setCard] = useState('4242 4242 4242 4242');
  return (
    <RequireLogin>
      <PageHead title="My orders" />
      {(data || []).map((o) => (
        <div className="card" key={o.id}>
          <div className="row between"><h3>{o.item?.title}</h3><Badge>{label(o.status)}</Badge></div>
          <p>{money(o.amount)} · {label(o.fulfillment)}</p>
          {o.status === 'awaiting_payment' ? <div className="row">
            <input style={{ padding: 8, borderRadius: 8, border: '1px solid var(--line)' }} value={card} onChange={(e) => setCard(e.target.value)} />
            <button className="btn small" onClick={() => submit(() => api(`/orders/${o.id}/pay`, { method: 'POST', body: { cardNumber: card } }), 'Paid (demo). Pickup details will follow.', reload)}>Pay (demo)</button>
            <button className="btn small sec" onClick={() => submit(() => api(`/orders/${o.id}/cancel`, { method: 'POST' }), null, reload)}>Cancel</button>
          </div> : null}
          {o.status === 'paid' ? <button className="btn small danger" onClick={() => submit(() => api(`/orders/${o.id}/dispute`, { method: 'POST', body: { reason: 'web' } }), 'Dispute opened.', reload)}>Report a problem</button> : null}
        </div>
      ))}
      {data && !data.length ? <Empty>No orders yet.</Empty> : null}
    </RequireLogin>
  );
}
