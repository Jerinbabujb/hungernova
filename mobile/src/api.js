import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

// In Expo Go the phone already talks to your computer (Metro on port 8081),
// so we guess the API lives on the same computer at port 4000.
function guessServer() {
  const host = Constants.expoConfig?.hostUri || Constants.expoGoConfig?.debuggerHost || '';
  const ip = host.split(':')[0];
  if (ip && !ip.includes('exp.direct')) return `http://${ip}:4000`;
  return Constants.expoConfig?.extra?.apiUrl || 'http://192.168.1.100:4000';
}

let server = guessServer();
let token = null;

export async function loadSettings() {
  const [s, t] = await Promise.all([AsyncStorage.getItem('server'), AsyncStorage.getItem('token')]);
  if (s) server = s;
  token = t;
  return { server, token };
}
export const getServer = () => server;
export async function setServer(url) {
  server = url.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(server)) server = 'http://' + server;
  await AsyncStorage.setItem('server', server);
}
export async function setToken(t) {
  token = t;
  if (t) await AsyncStorage.setItem('token', t);
  else await AsyncStorage.removeItem('token');
}

export async function api(path, { method = 'GET', body, timeout = 12000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(server + '/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  } catch (e) {
    if (e.name === 'AbortError' || /Network request failed/i.test(e.message)) {
      throw new Error(`Can't reach the server at ${server}. Start it on your computer and check the address in Account → Server.`);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export const HEMET = { lat: 33.7475, lng: -116.972 };
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
export const money = (n) => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
export const label = (s) => String(s || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
