import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Map from '../Map';
import { api, useApi, useAuth, HEMET, label, submit, Field, Chips, Check, Badge, Empty, ErrorBox, PageHead, useForm } from '../lib';
import { useLocate } from './Food';

const SERVICES = [
  { value: 'detox', label: 'Detox' }, { value: 'outpatient', label: 'Outpatient' }, { value: 'residential', label: 'Residential' },
  { value: 'medication_assisted', label: 'Medication-assisted' }, { value: 'counseling', label: 'Counseling' }, { value: 'support_group', label: 'Support groups' },
  { value: 'sober_living', label: 'Sober living' }, { value: 'youth', label: 'Youth' }, { value: 'family_support', label: 'Family support' },
];

export function Recovery() {
  const { user } = useAuth();
  const [type, setType] = useState(null);
  const [free, setFree] = useState(false);
  const [loc, locate] = useLocate();
  const here = loc || HEMET;
  const { data, error } = useApi(`/recovery/programs?lat=${here.lat}&lng=${here.lng}${type ? '&type=' + type : ''}${free ? '&free=true' : ''}`);
  const [sent, setSent] = useState(false);
  const [f, set] = useForm({ firstName: user ? user.name.split(' ')[0] : '', forWhom: 'myself', helpType: null, substances: '', insurance: null, contact: user?.phone || '', contactMethod: 'call', bestTime: '', language: 'English', zip: '', needsFood: false, needsShelter: false, notes: '' });
  return (
    <>
      <PageHead title="Drug & alcohol recovery support" sub="Free, confidential help for you or someone you care about. You are not alone." />
      <div className="grid g3">
        <div className="card danger"><h3>In danger or someone overdosed?</h3><p className="small">Call 911 now. If someone is unresponsive and naloxone (Narcan) is available, use it and stay with them.</p><div className="row"><a className="btn small danger" href="tel:911">Call 911</a><a className="btn small sec" href="tel:988">Call or text 988</a></div></div>
        <div className="card purple"><h3>SAMHSA National Helpline</h3><p className="small"><b>1-800-662-4357</b>: free, confidential, 24/7, in English & Spanish. Treatment referrals and information.</p><div className="row"><a className="btn small" href="tel:18006624357">Call helpline</a><a className="btn small sec" href="https://findtreatment.gov" target="_blank" rel="noreferrer">FindTreatment.gov</a></div></div>
        <div className="card soft"><h3>Also need food or a place to stay?</h3><p className="small">Recovery is easier with basics covered.</p><div className="row"><Link className="btn small" to="/food">Find food</Link><Link className="btn small sec" to="/food?type=shelter">Shelters</Link></div></div>
      </div>
      <div className="split" style={{ marginTop: 10 }}>
        <div>
          <h2>Programs near you</h2>
          <Map points={(data || []).map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, title: p.name, sub: (p.services || []).map(label).join(', '), kind: 'recovery' }))} height={320} center={here} />
          <div className="row" style={{ marginBottom: 10 }}><button className="btn small sec" onClick={locate}>📍 {loc ? 'Near you' : 'Use my location'}</button><button className={'btn small ' + (free ? '' : 'sec')} onClick={() => setFree(!free)}>Free / sliding scale</button></div>
          <Chips options={SERVICES} value={type} onChange={setType} />
          <ErrorBox error={error} />
          {(data || []).map((p) => (
            <div className="card" key={p.id}>
              <div className="row between"><h3>{p.name}</h3>{p.distance != null ? <b style={{ color: 'var(--purple)' }}>{p.distance} mi</b> : null}</div>
              <p className="small muted">{p.description}</p>
              <p>{(p.services || []).map((s) => <Badge key={s} tone="purple">{label(s)}</Badge>)}{p.walkIn ? <Badge>Walk-ins welcome</Badge> : null}</p>
              <p className="small">📍 {p.address}{p.hours ? ` · 🕒 ${p.hours}` : ''}</p>
              <p className="small">💳 {(p.payment || []).join(', ')}{p.ages ? ` · 👤 Ages ${p.ages}` : ''} · 🗣 {(p.languages || []).join(', ')}</p>
              <div className="row">{p.phone ? <a className="btn small" href={'tel:' + p.phone.replace(/\D/g, '')}>Call {p.phone}</a> : null}<a className="btn small sec" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}>Directions</a></div>
            </div>
          ))}
          {data && !data.length ? <Empty>No programs match. Try the SAMHSA helpline above.</Empty> : null}
          <p className="small muted">Listings marked “sample” are demo data. Always confirm details with the program. HungerNova does not provide medical advice.</p>
        </div>
        <div className="sticky">
          <div className="card">
            <h2>Talk to a counselor (confidential)</h2>
            {sent ? <div className="card soft">Received. A counselor will reach out. If you are in danger, call 911 or 988 now.</div> : <>
              <p className="small muted">Share only what you're comfortable with. Only verified recovery counselors can read this.</p>
              <Field label="First name or nickname" value={f.firstName} onChange={set('firstName')} />
              <Chips label="Help is for" options={['myself', 'family member', 'friend', 'client']} value={f.forWhom} onChange={set('forWhom')} />
              <Chips label="Looking for" options={SERVICES} value={f.helpType} onChange={set('helpType')} />
              <Field label="Substance(s) (optional)" value={f.substances} onChange={set('substances')} />
              <Chips label="Insurance" options={['Medi-Cal / Medicaid', 'private', 'none', 'not sure']} value={f.insurance} onChange={set('insurance')} />
              <Field label="Phone or email *" value={f.contact} onChange={set('contact')} />
              <Chips label="Contact me by" options={['call', 'text', 'email']} value={f.contactMethod} onChange={set('contactMethod')} />
              <div className="row"><div style={{ flex: 1 }}><Field label="Best time" value={f.bestTime} onChange={set('bestTime')} /></div><div style={{ flex: 1 }}><Field label="ZIP" value={f.zip} onChange={set('zip')} /></div></div>
              <Chips label="Language" options={['English', 'Spanish', 'Other']} value={f.language} onChange={set('language')} />
              <Check label="I also need food help" value={f.needsFood} onChange={set('needsFood')} />
              <Check label="I also need a safe place to stay" value={f.needsShelter} onChange={set('needsShelter')} />
              <Field label="Anything else" textarea value={f.notes} onChange={set('notes')} />
              <button className="btn" onClick={() => submit(() => api('/recovery/requests', { method: 'POST', body: f }), 'Sent confidentially.', () => setSent(true))}>Send confidentially</button>
            </>}
          </div>
        </div>
      </div>
    </>
  );
}
