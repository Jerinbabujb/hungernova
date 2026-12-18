import React, { useState, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, TextInput, ScrollView, KeyboardAvoidingView, Platform, Linking } from 'react-native';
import { Screen, Card, H1, H2, P, C, Row, Badge, useApi, Button } from '../ui';
import { api, HEMET } from '../api';
import { useAuth } from '../auth';

const TILES = [
  { t: 'Find Free Food', s: 'Map of pantries, meals & fridges', screen: 'Map', icon: '📍', c: C.green },
  { t: 'Food Distributions', s: 'Upcoming free food events', screen: 'Map', params: { tab: 'distributions' }, icon: '🚚', c: '#d62f6f' },
  { t: 'Request Food', s: 'Groceries, meals, emergency', screen: 'RequestFood', icon: '🥫', c: C.orange },
  { t: 'Donate Food', s: 'Restaurants, stores, farms, you', screen: 'DonateFood', icon: '🍎', c: C.green },
  { t: 'Donate Clothes', s: 'New & gently used', screen: 'DonateGoods', params: { category: 'clothing' }, icon: '👕', c: C.blue },
  { t: 'Donate Goods', s: 'Furniture, electronics, home', screen: 'DonateGoods', params: { category: 'furniture' }, icon: '🛋️', c: '#8a5a2b' },
  { t: 'Browse Free Items', s: 'Clothes, furniture & more', screen: 'Goods', icon: '🎁', c: C.purple },
  { t: 'Barter & Exchange', s: 'Trade without cash', screen: 'Barter', icon: '🔄', c: '#0f766e' },
  { t: 'Auctions & Resale', s: 'Buy donated items for good', screen: 'Auctions', icon: '🔨', c: '#b45309' },
  { t: 'Donate Money', s: 'Campaigns & fundraising', screen: 'Campaigns', icon: '💚', c: C.green },
  { t: 'Recovery Support', s: 'Drug & alcohol rehab help', screen: 'Recovery', icon: '🤝', c: '#7c3aed' },
  { t: 'Volunteer', s: 'Shifts: pack, sort, distribute', screen: 'Volunteer', icon: '🙋', c: C.orange },
  { t: 'Deliver / Drive', s: 'Pickup & delivery tasks', screen: 'Deliveries', icon: '🚗', c: C.blue },
  { t: 'Needs Board', s: 'What organizations need now', screen: 'Needs', icon: '📋', c: '#be123c' },
  { t: 'Become a Partner', s: 'Business & corporate', screen: 'Partners', icon: '🏢', c: '#334155' },
  { t: 'Support & About', s: 'Help, impact, legal', screen: 'Support', icon: 'ℹ️', c: C.muted },
];

export function HomeScreen({ navigation }) {
  const { user, has } = useAuth();
  const { data: impact, error: connErr } = useApi('/impact');
  return (
    <Screen>
      <View style={st.hero}>
        <Text style={st.brand}>HungerNova</Text>
        <Text style={st.tag}>Rescue Food. Share Goods. End Hunger.</Text>
        <Text style={st.heroSub}>{user ? `Welcome, ${user.name.split(' ')[0]}` : 'Free help and easy giving in Hemet, CA and beyond.'}</Text>
        <Row style={{ marginTop: 12 }}>
          <Pressable style={st.heroBtn} onPress={() => navigation.navigate('Map')}><Text style={st.heroBtnT}>I need food</Text></Pressable>
          <Pressable style={[st.heroBtn, { backgroundColor: C.orange }]} onPress={() => navigation.navigate('Donate')}><Text style={[st.heroBtnT, { color: '#fff' }]}>I want to give</Text></Pressable>
        </Row>
      </View>

      {connErr ? (
        <Card style={{ backgroundColor: C.orangeSoft, borderColor: C.orange }} onPress={() => navigation.navigate('Account')}>
          <Text style={{ fontWeight: '800', color: C.ink }}>⚠️ Not connected to the HungerNova server</Text>
          <Text style={{ color: C.muted, marginTop: 4 }}>Start the server on your computer, then tap here and enter its address in Account → Server (e.g. http://192.168.1.20:4000).</Text>
        </Card>
      ) : null}

      {has('admin', 'center_manager', 'recovery_counselor', 'organization') ? (
        <Card onPress={() => navigation.navigate('Admin')} style={{ backgroundColor: C.ink }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>⚙️  Staff dashboard</Text>
          <Text style={{ color: '#cfd8d3', marginTop: 2 }}>Verification, reviews, matching, forecasts, inventory</Text>
        </Card>
      ) : null}

      <View style={st.grid}>
        {TILES.map((t) => (
          <Pressable key={t.t} style={({ pressed }) => [st.tile, pressed && { opacity: 0.8 }]} onPress={() => navigation.navigate(t.screen, t.params)}>
            <View style={[st.icon, { backgroundColor: t.c + '1a' }]}><Text style={{ fontSize: 22 }}>{t.icon}</Text></View>
            <Text style={st.tileT}>{t.t}</Text>
            <Text style={st.tileS}>{t.s}</Text>
          </Pressable>
        ))}
      </View>

      {impact ? (
        <Card>
          <H2>Our impact</H2>
          <View style={st.stats}>
            {[['Meals', impact.mealsDistributed], ['Food rescued (lbs)', impact.foodRescuedLbs], ['Households', impact.householdsAssisted], ['Clothing items', impact.clothingItems], ['Goods reused', impact.goodsReused], ['Volunteer hrs', impact.volunteerHours]].map(([k, v]) => (
              <View key={k} style={st.stat}><Text style={st.statN}>{Math.round(v).toLocaleString()}</Text><Text style={st.statK}>{k}</Text></View>
            ))}
          </View>
          <P muted style={{ fontSize: 12 }}>{impact.note}</P>
        </Card>
      ) : null}
      <Card style={{ backgroundColor: C.greenSoft, borderColor: C.greenSoft }}>
        <P>Getting food here never requires payment, trading, or volunteering. Barter and volunteering are always optional.</P>
      </Card>
    </Screen>
  );
}

export function DonateHubScreen({ navigation }) {
  const items = [
    ['🍎 Food', 'Meals, produce, groceries, pantry staples', 'DonateFood'],
    ['👕 Clothing & shoes', 'Adults, kids, babies, coats, uniforms', 'DonateGoods', { category: 'clothing' }],
    ['🛋️ Furniture', 'Beds, tables, chairs, desks, shelves', 'DonateGoods', { category: 'furniture' }],
    ['💻 Electronics', 'Laptops, phones, monitors (data-wiped)', 'DonateGoods', { category: 'electronics' }],
    ['🍳 Home essentials', 'Kitchenware, appliances, bedding, lamps', 'DonateGoods', { category: 'home' }],
    ['🎒 Education & work', 'Books, school supplies, backpacks', 'DonateGoods', { category: 'education' }],
    ['💚 Money', 'One-time or monthly, or a campaign', 'Campaigns'],
    ['🙋 Your time', 'Volunteer shifts and deliveries', 'Volunteer'],
    ['🔄 Exchange', 'Trade something you have for something you need', 'Barter'],
    ['📋 See what’s needed', 'Requests from shelters & nonprofits', 'Needs'],
  ];
  return (
    <Screen>
      <H1>Give what you can</H1>
      <P muted style={{ marginBottom: 12 }}>Every contribution is tracked, and you get a receipt and status updates.</P>
      {items.map(([t, s, screen, params]) => (
        <Card key={t} onPress={() => navigation.navigate(screen, params)}><H2>{t}</H2><P muted>{s}</P></Card>
      ))}
    </Screen>
  );
}

export function AssistantScreen({ navigation }) {
  const [msgs, setMsgs] = useState([{ from: 'bot', text: 'Hi! I can help you find free food, food distributions, clothes, furniture, recovery support, volunteer shifts, or ways to donate. Hablo español también.' }]);
  const [text, setText] = useState('');
  const scroll = useRef(null);
  const send = async (t = text) => {
    if (!t.trim()) return;
    setMsgs((m) => [...m, { from: 'me', text: t }]);
    setText('');
    try {
      const r = await api('/assistant', { method: 'POST', body: { message: t, ...HEMET } });
      setMsgs((m) => [...m, { from: 'bot', text: r.reply, results: r.results, actions: r.actions }]);
    } catch (e) {
      setMsgs((m) => [...m, { from: 'bot', text: e.message }]);
    }
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 100);
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16 }}>
        {msgs.map((m, i) => (
          <View key={i} style={[st.bubble, m.from === 'me' ? st.me : st.bot]}>
            <Text style={{ color: m.from === 'me' ? '#fff' : C.ink, fontSize: 15, lineHeight: 21 }}>{m.text}</Text>
            {(m.results || []).map((r) => (
              <View key={r.id} style={st.result}>
                <Text style={{ fontWeight: '700' }}>{r.name}</Text>
                <Text style={{ color: C.muted, fontSize: 13 }}>{[r.distance != null && `${r.distance} mi`, r.detail, r.address].filter(Boolean).join(' · ')}</Text>
              </View>
            ))}
            <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
              {(m.actions || []).map((a) => (
                <Button key={a.label} small kind="secondary" title={a.label} onPress={() => (a.link ? Linking.openURL(a.link) : navigation.navigate(a.screen))} />
              ))}
            </Row>
          </View>
        ))}
        {msgs.length === 1 ? (
          <Row style={{ flexWrap: 'wrap' }}>
            {['Where can I get food today?', 'Food distributions near me', 'I need a winter coat', 'Help with alcohol addiction', 'How can I volunteer?', 'Necesito comida'].map((q) => (
              <Button key={q} small kind="secondary" title={q} onPress={() => send(q)} />
            ))}
          </Row>
        ) : null}
      </ScrollView>
      <View style={st.inputRow}>
        <TextInput value={text} onChangeText={setText} placeholder="Ask anything… / Pregunte…" style={st.chatInput} onSubmitEditing={() => send()} returnKeyType="send" />
        <Button title="Send" small onPress={() => send()} />
      </View>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.green, borderRadius: 18, padding: 18, marginBottom: 14 },
  brand: { color: '#fff', fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  tag: { color: '#d6f0e1', fontSize: 14, fontWeight: '600', marginTop: 2 },
  heroSub: { color: '#fff', marginTop: 10, fontSize: 15 },
  heroBtn: { backgroundColor: '#fff', paddingVertical: 11, paddingHorizontal: 16, borderRadius: 12, flex: 1, alignItems: 'center' },
  heroBtnT: { fontWeight: '800', color: C.green },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 6 },
  tile: { width: '48.5%', backgroundColor: '#fff', borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.line },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  tileT: { fontWeight: '800', fontSize: 14.5, color: C.ink },
  tileS: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 8 },
  stat: { width: '33.3%', paddingVertical: 8 },
  statN: { fontSize: 19, fontWeight: '900', color: C.green },
  statK: { fontSize: 12, color: C.muted },
  bubble: { borderRadius: 14, padding: 12, marginBottom: 10, maxWidth: '92%' },
  me: { backgroundColor: C.green, alignSelf: 'flex-end' },
  bot: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, alignSelf: 'flex-start' },
  result: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, marginTop: 8 },
  inputRow: { flexDirection: 'row', padding: 10, gap: 8, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: '#fff', alignItems: 'center' },
  chatInput: { flex: 1, backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
});
