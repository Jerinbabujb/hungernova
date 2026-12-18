import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, NavLink, useLocation } from 'react-router-dom';
import './styles.css';
import { AuthProvider, useAuth, Toasts } from './lib';
import { Landing, Assistant } from './pages/Home';
import { FindFood, RequestFood, DonateFood, FoodRescue } from './pages/Food';
import { DonateGoods, Goods, GoodsDetail, Needs } from './pages/Goods';
import { Barter, Auctions, AuctionDetail, Orders } from './pages/Market';
import { Campaigns, CampaignDetail, Donate, CampaignNew, Partners } from './pages/Money';
import { Volunteer, Deliveries } from './pages/Ops';
import { Recovery } from './pages/Recovery';
import { Login, Account, Support, About, Impact, Legal } from './pages/Account';
import { Admin } from './pages/Admin';

const MENUS = [
  ['Get help', [
    ['/food', 'Find Free Food', 'Map of pantries, meals, fridges, shelters'],
    ['/food?tab=distributions', 'Food Distributions', 'Upcoming free food events'],
    ['/food/request', 'Request Food or Groceries', 'Private, free, no strings'],
    ['/goods', 'Free Clothes & Goods', 'Browse donated items'],
    ['/recovery', 'Recovery Support', 'Drug & alcohol rehab help'],
    ['/food?type=collection_center', 'Find Collection Centers', 'Drop-off and pickup points'],
  ]],
  ['Give', [
    ['/food/donate', 'Donate Food', 'Restaurants, stores, farms, you'],
    ['/donate-goods?category=clothing', 'Donate Clothes', 'New or gently used'],
    ['/donate-goods?category=furniture', 'Donate Furniture, Electronics & Home', 'Reusable goods'],
    ['/campaigns', 'Donate Money', 'General fund and campaigns'],
    ['/campaigns/new', 'Start a Fundraising Campaign', 'For verified organizations'],
    ['/needs', 'Needs Board', 'What organizations need now'],
  ]],
  ['Community', [
    ['/barter', 'Exchange or Barter Items', 'Trade without cash'],
    ['/auctions', 'Auctions & Resale', 'Buy donated items for good'],
    ['/volunteer', 'Volunteer', 'Pack, sort, distribute'],
    ['/deliveries', 'Deliver / Drive', 'Pickup & delivery tasks'],
    ['/partners', 'Business & Corporate Partners', 'Sponsor, donate, partner'],
  ]],
  ['About', [
    ['/about', 'About Us', 'Mission and how it works'],
    ['/impact', 'Impact Reports', 'Transparent results'],
    ['/support', 'Support Center', 'Get help, report a problem'],
    ['/legal', 'Legal & Policies', 'Privacy, terms, safety'],
  ]],
];

function Header() {
  const { user, has, notifications } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  React.useEffect(() => setOpen(false), [loc]);
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <header className="top">
      <div className="topin">
        <Link to="/" className="brand"><img src="/logo.png" alt="" />HungerNova</Link>
        <button className="burger" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
        <nav className={'main' + (open ? ' show' : '')}>
          {MENUS.map(([t, items]) => (
            <div className="dd" key={t}>
              <button>{t} ▾</button>
              <div className="ddm">{items.map(([to, l, s]) => <Link key={to} to={to}>{l}<small>{s}</small></Link>)}</div>
            </div>
          ))}
          {has('admin', 'center_manager', 'organization', 'recovery_counselor') ? <div className="dd"><NavLink to="/admin" className="navlink">⚙️ Staff</NavLink></div> : null}
        </nav>
        <div className="topright">
          <Link className="btn orange small" to="/campaigns">Donate</Link>
          {user ? <Link className="btn sec small" to="/account">👤 {user.name.split(' ')[0]}{unread ? ` (${unread})` : ''}</Link> : <Link className="btn sec small" to="/login">Sign in</Link>}
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer>
      <div className="in">
        <div><div className="brand" style={{ color: '#fff' }}><img src="/logo.png" alt="" />HungerNova</div><p style={{ marginTop: 8 }}>Rescue Food. Share Goods. End Hunger.</p><p className="small">Starting in Hemet, California.</p></div>
        {MENUS.map(([t, items]) => <div key={t}><b style={{ color: '#fff' }}>{t}</b>{items.slice(0, 5).map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}</div>)}
      </div>
      <p className="small" style={{ textAlign: 'center', marginTop: 20 }}>Free prototype · demo payments only · in an emergency call 911 · crisis line 988</p>
    </footer>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/food" element={<FindFood />} />
            <Route path="/food/request" element={<RequestFood />} />
            <Route path="/food/donate" element={<DonateFood />} />
            <Route path="/food/rescue" element={<FoodRescue />} />
            <Route path="/donate-goods" element={<DonateGoods />} />
            <Route path="/goods" element={<Goods />} />
            <Route path="/goods/:id" element={<GoodsDetail />} />
            <Route path="/needs" element={<Needs />} />
            <Route path="/barter" element={<Barter />} />
            <Route path="/auctions" element={<Auctions />} />
            <Route path="/auctions/:id" element={<AuctionDetail />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/campaigns" element={<Campaigns />} />
            <Route path="/campaigns/new" element={<CampaignNew />} />
            <Route path="/campaigns/:id" element={<CampaignDetail />} />
            <Route path="/donate" element={<Donate />} />
            <Route path="/partners" element={<Partners />} />
            <Route path="/volunteer" element={<Volunteer />} />
            <Route path="/deliveries" element={<Deliveries />} />
            <Route path="/recovery" element={<Recovery />} />
            <Route path="/login" element={<Login />} />
            <Route path="/account" element={<Account />} />
            <Route path="/support" element={<Support />} />
            <Route path="/about" element={<About />} />
            <Route path="/impact" element={<Impact />} />
            <Route path="/legal" element={<Legal />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<div className="card narrow"><h2>Page not found</h2><Link to="/">Go home</Link></div>} />
          </Routes>
        </main>
        <Footer />
        <Assistant />
        <Toasts />
      </AuthProvider>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(<App />);
