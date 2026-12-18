import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, ActivityIndicator, Switch, RefreshControl, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from './api';

export const C = {
  green: '#1f7a4d', greenDark: '#155c39', greenSoft: '#e6f3ec', orange: '#e8742a', orangeSoft: '#fdeee3',
  ink: '#1b2420', muted: '#5f6b66', line: '#e2e7e4', bg: '#f6f8f7', white: '#fff', red: '#c0392b', redSoft: '#fbeaea',
  blue: '#2563a8', blueSoft: '#e7f0fa', purple: '#6b4fa3', purpleSoft: '#efeaf8',
};

export function Screen({ children, onRefresh, refreshing = false, pad = true }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: pad ? 16 : 0, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.green} /> : undefined}>
      {children}
    </ScrollView>
  );
}

export const H1 = ({ children, style }) => <Text style={[s.h1, style]}>{children}</Text>;
export const H2 = ({ children, style }) => <Text style={[s.h2, style]}>{children}</Text>;
export const P = ({ children, style, muted, ...rest }) => <Text style={[s.p, muted && { color: C.muted }, style]} {...rest}>{children}</Text>;

export function Card({ children, style, onPress }) {
  const body = <View style={[s.card, style]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.85 }}>{body}</Pressable> : body;
}

export function Button({ title, onPress, kind = 'primary', small, disabled, loading, style }) {
  const bg = { primary: C.green, secondary: C.white, danger: C.red, orange: C.orange, ghost: 'transparent' }[kind];
  const fg = kind === 'secondary' || kind === 'ghost' ? C.green : C.white;
  return (
    <Pressable disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: bg, borderColor: kind === 'secondary' ? C.green : bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, small && { fontSize: 13 }, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, hint, ...props }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor="#98a29e" style={[s.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }]} {...props} />
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Chips({ options, value, onChange, multi, label }) {
  const sel = (o) => (multi ? (value || []).includes(o.value) : value === o.value);
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((raw) => {
          const o = typeof raw === 'string' ? { value: raw, label: raw.replace(/_/g, ' ') } : raw;
          const on = sel(o);
          return (
            <Pressable key={o.value} onPress={() => onChange(multi ? (on ? value.filter((v) => v !== o.value) : [...(value || []), o.value]) : on && !o.required ? null : o.value)}
              style={[s.chip, on && { backgroundColor: C.green, borderColor: C.green }]}>
              <Text style={[s.chipText, on && { color: C.white }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Check({ label, value, onChange }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10 }}>
      <Switch value={!!value} onValueChange={onChange} trackColor={{ true: C.green }} />
      <Text style={[s.p, { flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ text, color = C.green, bg = C.greenSoft }) {
  return <View style={[s.badge, { backgroundColor: bg }]}><Text style={[s.badgeText, { color }]}>{text}</Text></View>;
}

export function Progress({ percent }) {
  return <View style={s.bar}><View style={[s.barFill, { width: `${Math.min(100, percent || 0)}%` }]} /></View>;
}

export function Row({ children, style }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}

export const Empty = ({ text }) => <P muted style={{ textAlign: 'center', marginVertical: 24 }}>{text}</P>;
export const ErrorBox = ({ error }) => (error ? <View style={s.err}><Text style={{ color: C.red }}>{error}</Text></View> : null);
export const Loading = () => <ActivityIndicator style={{ marginVertical: 30 }} color={C.green} size="large" />;

// Load data from the API and reload whenever the screen comes into focus.
export function useApi(path, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!path) { setLoading(false); return; }
    setLoading(true);
    try { setData(await api(path)); setError(null); } catch (e) { setError(e.message); }
    setLoading(false);
  }, [path, ...deps]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { data, error, loading, reload: load, setData };
}

// Submit helper: runs fn, shows success/error alert.
export async function submit(fn, success, after) {
  try {
    const r = await fn();
    if (success) Alert.alert('Done', typeof success === 'function' ? success(r) : success);
    if (after) after(r);
    return r;
  } catch (e) {
    Alert.alert('Oops', e.message);
  }
}

export function RequireLogin({ navigation, children, roles, user, has }) {
  if (!user) {
    return (
      <Screen>
        <Card><H2>Sign in needed</H2><P muted>Create a free account or sign in to continue.</P>
          <Button title="Sign in / Register" onPress={() => navigation.navigate('Tabs', { screen: 'Account' })} style={{ marginTop: 12 }} /></Card>
      </Screen>
    );
  }
  if (roles && !has(...roles)) {
    return <Screen><Card><H2>Not available for your role</H2><P muted>This area is for: {roles.join(', ').replace(/_/g, ' ')}. Add a role in Account (some roles need admin verification).</P></Card></Screen>;
  }
  return children;
}

const s = StyleSheet.create({
  h1: { fontSize: 24, fontWeight: '800', color: C.ink, marginBottom: 6 },
  h2: { fontSize: 17, fontWeight: '700', color: C.ink, marginBottom: 4 },
  p: { fontSize: 14.5, color: C.ink, lineHeight: 20 },
  card: { backgroundColor: C.white, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.line },
  btn: { borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', borderWidth: 1.5 },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  btnText: { fontSize: 15, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '700', color: C.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
  hint: { fontSize: 12, color: C.muted, marginTop: 4 },
  input: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: C.ink },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontSize: 13, color: C.ink, fontWeight: '600', textTransform: 'capitalize' },
  badge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { fontSize: 11.5, fontWeight: '700', textTransform: 'capitalize' },
  bar: { height: 9, backgroundColor: C.line, borderRadius: 5, overflow: 'hidden', marginVertical: 8 },
  barFill: { height: '100%', backgroundColor: C.green },
  err: { backgroundColor: C.redSoft, padding: 12, borderRadius: 10, marginBottom: 12 },
});
