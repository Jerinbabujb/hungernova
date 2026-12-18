// Free map: Leaflet + OpenStreetMap inside a WebView. No API key, no billing.
// Works the same in Expo Go and in a built APK.
import React, { useMemo } from 'react';
import { View, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { LEAFLET_JS, LEAFLET_CSS } from './leafletAssets';

export const TYPE_COLORS = {
  food_bank: '#1f7a4d', free_meal: '#e8742a', community_fridge: '#2563a8', shelter: '#6b4fa3',
  collection_center: '#8a5a2b', warehouse: '#555', distribution_hub: '#0f766e', distribution: '#d62f6f',
  recovery: '#7c3aed', pickup: '#e8742a', dropoff: '#1f7a4d', me: '#2563a8',
};

export default function MapView({ points = [], center, zoom = 12, height = 320, onSelect, route }) {
  const html = useMemo(() => {
    const pts = points.filter((p) => p.lat != null && p.lng != null).map((p) => ({
      id: p.id, lat: p.lat, lng: p.lng, title: p.title || p.name, sub: p.sub || '', color: TYPE_COLORS[p.kind] || '#1f7a4d', kind: p.kind, n: p.n,
    }));
    const c = center || (pts[0] ? { lat: pts[0].lat, lng: pts[0].lng } : { lat: 33.7475, lng: -116.972 });
    return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>${LEAFLET_CSS}</style>
<script>${LEAFLET_JS.replace(/<\/script/gi, "<\\/script")}</script>
<style>html,body,#m{height:100%;margin:0}.lbl{font:600 13px system-ui}.sub{font:12px system-ui;color:#555}.go{display:inline-block;margin-top:6px;background:#1f7a4d;color:#fff;padding:5px 10px;border-radius:8px;font:600 12px system-ui;text-decoration:none}
.num{background:#1f7a4d;color:#fff;border-radius:50%;width:22px;height:22px;line-height:22px;text-align:center;font:700 12px system-ui;border:2px solid #fff}</style></head>
<body><div id="m"></div><script>
var pts=${JSON.stringify(pts)}, route=${JSON.stringify(route || null)};
var map=L.map('m',{zoomControl:true}).setView([${c.lat},${c.lng}],${zoom});
L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',{maxZoom:19,subdomains:'abcd',attribution:'© OpenStreetMap contributors © CARTO'}).addTo(map);
var b=[];
pts.forEach(function(p){
  var mk = p.n ? L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',html:'<div class="num" style="background:'+p.color+'">'+p.n+'</div>',iconSize:[22,22]})})
    : L.circleMarker([p.lat,p.lng],{radius:p.kind==='me'?7:10,color:'#fff',weight:2,fillColor:p.color,fillOpacity:0.95});
  mk.addTo(map).bindPopup('<div class="lbl">'+p.title+'</div><div class="sub">'+p.sub+'</div>'+(p.id&&p.kind!=='me'?'<a class="go" href="#" onclick="window.ReactNativeWebView.postMessage(\\''+p.id+'\\');return false;">Details</a>':''));
  b.push([p.lat,p.lng]);
});
if(route&&route.length>1){route.forEach(function(r){b.push([r.lat,r.lng])});L.polyline(route.map(function(r){return [r.lat,r.lng]}),{color:'#1f7a4d',weight:4,opacity:0.7,dashArray:'6 6'}).addTo(map);}
if(b.length>1)map.fitBounds(b,{padding:[30,30],maxZoom:14});
</script></body></html>`;
  }, [points, center, zoom, route]);

  return (
    <View style={{ height, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e7e4', marginBottom: 12 }}>
      {Platform.OS === 'web' ? <iframe srcDoc={html.replace(/window\.ReactNativeWebView\.postMessage/g, 'parent.postMessage')} style={{ border: 0, width: '100%', height: '100%' }} /> :
      <WebView originWhitelist={['*']} source={{ html, baseUrl: 'https://hungernova.app/' }} onMessage={(e) => onSelect && onSelect(e.nativeEvent.data)} javaScriptEnabled domStorageEnabled />}
    </View>
  );
}
