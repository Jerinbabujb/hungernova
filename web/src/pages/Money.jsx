import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, useApi, useAuth, fmtDate, money, label, submit, Field, Chips, Check, Badge, Empty, ErrorBox, Loading, Progress, RequireLogin, PageHead, useForm, toast } from '../lib';

const EMOJI = { food: '🥫', clothing: '🧥', home: '🛏️' };

export function Campaigns() {
  const { has } = useAuth();
  const { data, error } = useApi('/campaigns');
  return (
    <>
      <PageHead title="Donate money" sub="Give to the general fund or a specific campaign. Restricted gifts are used only for their campaign.">
        {has('organization', 'center_manager') ? <Link className="btn" to="/campaigns/new">+ Start a campaign</Link> : null}
      </PageHead>
      <div className="hero" style={{ gridTemplateColumns: '1fr auto', padding: 28 }}>
        <div><h2 style={{ fontSize: 24 }}>General hunger-relief fund</h2><p>Goes wherever the need is greatest: food purchases, cold storage, delivery fuel.</p></div>
        <div className="row"><Link className="btn orange" to="/donate">Give once</Link><Link className="btn sec" to="/donate?recurring=monthly">Give monthly</Link></div>
      </div>
      <ErrorBox error={error} />
      <div className="grid g3">
        {(data || []).map((c) => (
          <Link key={c.id} to={`/campaigns/${c.id}`} className="card click" style={{ color: 'inherit' }}>
            <div style={{ fontSize: 40 }}>{EMOJI[c.image] || '💚'}</div>
            <h3>{c.title}</h3>
            <p className="small muted">by {c.organizerName} {c.status !== 'active' ? <Badge tone="orange">{label(c.status)}</Badge> : null}</p>
            <Progress percent={c.percent} />
            <div className="row between"><span><b>{money(c.raised)}</b> <span className="muted">of {money(c.goal)}</span></span><span className="muted small">{c.donorCount} donors</span></div>
          </Link>
        ))}
      </div>
      <div className="card soft" style={{ marginTop: 20 }}><div className="row between"><div><h3>Companies & foundations</h3><p className="small">Sponsor meals, drives or a collection center.</p></div><Link className="btn sec" to="/partners">Corporate sponsorship</Link></div></div>
    </>
  );
}

export function CampaignDetail() {
  const { id } = useParams();
  const { user, has } = useAuth();
  const { data: c, reload } = useApi(`/campaigns/${id}`);
  const [update, setUpdate] = useState('');
  if (!c) return <Loading />;
  const owner = user && (c.organizerId === user.id || has('admin'));
  return (
    <div className="split">
      <div>
        <div style={{ fontSize: 70 }}>{EMOJI[c.image] || '💚'}</div>
        <h1>{c.title}</h1>
        <p className="muted">by {c.organizerName}{c.verificationDocs ? ' · ✔︎ verified organizer' : ''} · {c.category}</p>
        <div className="card"><h2>Story</h2><p style={{ whiteSpace: 'pre-wrap' }}>{c.story}</p></div>
        {c.useOfFunds ? <div className="card soft"><h3>Use of funds</h3><p>{c.useOfFunds}</p><p className="small muted">Restricted donation: used only for this campaign.</p></div> : null}
        <div className="card">
          <h2>Updates</h2>
          {(c.updates || []).slice().reverse().map((u, i) => <div key={i} style={{ marginBottom: 10 }}><p className="small muted">{fmtDate(u.at)}</p><p>{u.text}</p></div>)}
          {!c.updates?.length ? <p className="muted">No updates yet.</p> : null}
          {owner ? <><Field textarea placeholder="Post an update to donors" value={update} onChange={(e) => setUpdate(e.target.value)} /><button className="btn small" onClick={() => submit(() => api(`/campaigns/${c.id}`, { method: 'PATCH', body: { update } }), 'Posted', () => { setUpdate(''); reload(); })}>Post update</button></> : null}
        </div>
      </div>
      <div className="sticky">
        <div className="card">
          <b style={{ fontSize: 28, color: 'var(--green)' }}>{money(c.raised)}</b> <span className="muted">raised of {money(c.goal)}</span>
          <Progress percent={c.percent} />
          <p className="muted small">{c.donorCount} donors{c.deadline ? ` · ends ${new Date(c.deadline).toLocaleDateString()}` : ''}</p>
          <Link className="btn" style={{ width: '100%', margin: '10px 0' }} to={`/donate?campaign=${c.id}`}>Donate</Link>
          <button className="btn sec" style={{ width: '100%' }} onClick={() => { navigator.clipboard?.writeText(location.href); toast('Link copied. Share it!'); }}>Copy share link</button>
          <h3 style={{ marginTop: 16 }}>Recent donors</h3>
          {(c.recentDonors || []).map((d, i) => <p key={i} className="small">{d.name} · {money(d.amount)}</p>)}
        </div>
      </div>
    </div>
  );
}

export function Donate() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const cid = sp.get('campaign');
  const camp = useApi(cid ? `/campaigns/${cid}` : null);
  const [f, set] = useForm({ amount: '25', recurring: sp.get('recurring') || 'once', anonymous: false, recognitionConsent: false, name: user?.name || '', email: user?.email || '', cardNumber: '4242 4242 4242 4242', exp: '12/30', cvc: '123', fund: 'general' });
  return (
    <div className="narrow">
      <h1>{cid ? `Donate to ${camp.data?.title || 'campaign'}` : 'Donate to the general fund'}</h1>
      <div className="card">
        <Chips label="Amount" options={['10', '25', '50', '100', '250', '500'].map((v) => ({ value: v, label: '$' + v, required: true }))} value={f.amount} onChange={set('amount')} />
        <Field label="Or custom amount ($)" type="number" min="1" value={f.amount} onChange={set('amount')} />
        <Chips label="Frequency" options={[{ value: 'once', label: 'One time', required: true }, { value: 'monthly', label: 'Monthly', required: true }]} value={f.recurring} onChange={set('recurring')} />
        {!user ? <div className="row"><div style={{ flex: 1 }}><Field label="Name" value={f.name} onChange={set('name')} /></div><div style={{ flex: 1 }}><Field label="Email for receipt" value={f.email} onChange={set('email')} /></div></div> : null}
        <Check label="Give anonymously" value={f.anonymous} onChange={set('anonymous')} />
        <Check label="OK to thank me publicly" value={f.recognitionConsent} onChange={set('recognitionConsent')} />
        <div className="card blue small"><b>💳 Demo checkout. Free, no real charge.</b><br />Use 4242 4242 4242 4242 to succeed or 4000 0000 0000 0002 to see a decline. Real payments (e.g. Stripe Checkout) can be added later.</div>
        <Field label="Card number" value={f.cardNumber} onChange={set('cardNumber')} />
        <div className="row"><div style={{ flex: 1 }}><Field label="Exp" value={f.exp} onChange={set('exp')} /></div><div style={{ flex: 1 }}><Field label="CVC" value={f.cvc} onChange={set('cvc')} /></div></div>
        <button className="btn" style={{ width: '100%' }} onClick={() => submit(() => api('/donations', { method: 'POST', body: { ...f, amount: +f.amount, campaignId: cid } }), (d) => `Thank you! Receipt ${d.receiptNo}.`, () => nav(cid ? `/campaigns/${cid}` : '/impact'))}>Donate ${f.amount || 0}{f.recurring === 'monthly' ? '/month' : ''}</button>
      </div>
    </div>
  );
}

export function CampaignNew() {
  const nav = useNavigate();
  const [f, set] = useForm({ title: '', story: '', category: 'emergency food', goal: '', deadlineDays: '30', useOfFunds: '', verificationDocs: '', image: 'food', budget: '' });
  return (
    <RequireLogin roles={['organization', 'center_manager']}>
      <div className="narrow">
        <h1>Start a fundraising campaign</h1>
        <p className="muted">Campaigns are reviewed by an admin before going live.</p>
        <div className="card">
          <Field label="Title *" value={f.title} onChange={set('title')} />
          <Chips label="Type" options={['emergency food', 'clothing drive', 'furniture', 'community distribution', 'local project']} value={f.category} onChange={set('category')} />
          <Chips label="Icon" options={[{ value: 'food', label: '🥫' }, { value: 'clothing', label: '🧥' }, { value: 'home', label: '🛏️' }]} value={f.image} onChange={set('image')} />
          <Field label="Story *" textarea value={f.story} onChange={set('story')} />
          <div className="row"><div style={{ flex: 1 }}><Field label="Goal ($) *" type="number" value={f.goal} onChange={set('goal')} /></div><div style={{ flex: 1 }}><Field label="Runs for (days)" type="number" value={f.deadlineDays} onChange={set('deadlineDays')} /></div></div>
          <Field label="How funds will be used *" textarea value={f.useOfFunds} onChange={set('useOfFunds')} />
          <Field label="Budget breakdown" textarea value={f.budget} onChange={set('budget')} />
          <Field label="Verification (EIN, nonprofit letter, partner agreement)" value={f.verificationDocs} onChange={set('verificationDocs')} />
          <button className="btn" onClick={() => submit(() => api('/campaigns', { method: 'POST', body: { ...f, goal: +f.goal, deadline: new Date(Date.now() + (+f.deadlineDays || 30) * 864e5).toISOString() } }), 'Submitted for review.', () => nav('/campaigns'))}>Submit for review</button>
        </div>
      </div>
    </RequireLogin>
  );
}

export function Partners() {
  const { user } = useAuth();
  const [f, set, setF] = useForm({ orgName: user?.orgName || '', type: 'restaurant', contactName: user?.name || '', contactEmail: user?.email || '', phone: '', interest: [], package: null, recurringSchedule: '', message: '' });
  return (
    <>
      <PageHead title="Become a partner" sub="Restaurants, grocers, farms, manufacturers, retailers, nonprofits and companies." />
      <div className="grid g3" style={{ marginBottom: 20 }}>
        {[['🥉 Bronze', '$1,000 / year', 'Sponsor ~400 meals, logo on impact page'], ['🥈 Silver', '$5,000 / year', 'Sponsor a monthly distribution + employee volunteer day'], ['🥇 Gold', '$15,000 / year', 'Sponsor a collection center, co-branded drives, quarterly impact reports']].map(([t, p, s]) => <div className="card" key={t}><h2>{t}</h2><b style={{ color: 'var(--green)' }}>{p}</b><p className="small muted">{s}</p></div>)}
      </div>
      <div className="split">
        <div className="card">
          <Field label="Organization *" value={f.orgName} onChange={set('orgName')} />
          <Chips label="Type" options={['restaurant', 'grocery', 'farm', 'manufacturer', 'retailer', 'nonprofit', 'corporate']} value={f.type} onChange={set('type')} />
          <Chips label="Interested in" multi options={['surplus food', 'clothing', 'equipment', 'sponsorship', 'logistics', 'employee volunteering', 'grants']} value={f.interest} onChange={set('interest')} />
          <Chips label="Package" options={['Bronze', 'Silver', 'Gold', 'Custom']} value={f.package} onChange={set('package')} />
          <Field label="Recurring donation schedule" placeholder="e.g. Bread every Mon & Thu evening" value={f.recurringSchedule} onChange={set('recurringSchedule')} />
          <div className="row"><div style={{ flex: 1 }}><Field label="Contact name" value={f.contactName} onChange={set('contactName')} /></div><div style={{ flex: 1 }}><Field label="Email *" value={f.contactEmail} onChange={set('contactEmail')} /></div></div>
          <Field label="Phone" value={f.phone} onChange={set('phone')} />
          <Field label="Message" textarea value={f.message} onChange={set('message')} />
          <button className="btn" onClick={() => submit(() => api('/partners', { method: 'POST', body: { ...f, interest: f.interest.join(', ') } }), 'Thanks! Our partnerships team will contact you.', () => setF((x) => ({ ...x, message: '' })))}>Send inquiry</button>
        </div>
        <div className="card soft small">
          <h3>What partners get</h3>
          <ul><li>Verified partner badge and dashboard</li><li>Scheduled pickups of surplus food and goods</li><li>Donation receipts and collection reports</li><li>Impact numbers for CSR / ESG reporting</li><li>Employee volunteer days</li></ul>
          <p>Partners sign a simple donation agreement. Food donors follow our safety checklist.</p>
        </div>
      </div>
    </>
  );
}
