import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Location from 'expo-location';
import { WebView } from 'react-native-webview';

import {
  completeTrip,
  connectSocket,
  getAnnouncements,
  getAttendance,
  getMyBus,
  getMyTrip,
  login,
  markAttendance,
  pingPresence,
  postBusLocation,
  setToken,
  startTrip,
} from './src/api';

/* ------------------------------------------------------------------ */
/* Theme — futuristic glassmorphism, light + dark aware                */
/* ------------------------------------------------------------------ */
function useTheme() {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  return {
    dark,
    bg: dark ? '#070b1d' : '#eef1ff',
    orbA: dark ? '#312e81' : '#a5b4fc',
    orbB: dark ? '#0e7490' : '#67e8f9',
    card: dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.62)',
    cardBorder: dark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.85)',
    text: dark ? '#f1f5f9' : '#0f172a',
    muted: dark ? '#94a3b8' : '#475569',
    accent: '#6366f1',
    accent2: '#06b6d4',
    danger: '#ef4444',
    success: '#22c55e',
    inputBg: dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.8)',
  };
}

function GlassCard({ theme, children, style }) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.cardBorder },
        style,
      ]}
    >
      {children}
    </View>
  );
}

function PrimaryButton({ theme, title, onPress, loading, color, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading || disabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: color || theme.accent,
          opacity: disabled ? 0.45 : pressed || loading ? 0.75 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={styles.buttonText}>{title}</Text>
      )}
    </Pressable>
  );
}

function fmtCoord(v) {
  return typeof v === 'number' ? v.toFixed(5) : '—';
}

function fmtWait(sec) {
  const s = Math.max(0, Math.ceil(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function fmtTime(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleTimeString();
}


/* ------------------------------------------------------------------ */
/* Live map — FREE Leaflet + OpenStreetMap inside a WebView.           */
/* (react-native-maps would need a Google Maps API key; this needs     */
/*  no key and no payment. Tiles: © OpenStreetMap contributors.)       */
/* ------------------------------------------------------------------ */
function liveMapHtml(stops, bus) {
  const data = JSON.stringify({ stops: stops || [], bus: bus || null });
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"><\/script>
<style>html,body,#map{height:100%;margin:0}.stop{background:#1d4ed8;color:#fff;border:2px solid #fff;border-radius:50%;width:22px;height:22px;display:grid;place-items:center;font:700 11px sans-serif}.stop.branch{background:#7aa5e8}.bus{font-size:26px}</style>
</head><body><div id="map"></div><script>
var D=${data};
var map=L.map('map').setView([11.33,77.47],10);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap contributors',maxZoom:19}).addTo(map);
var pts=D.stops.filter(function(s){return s.lat&&s.lng});
var main=pts.filter(function(s){return !s.branch});
if(main.length>1)L.polyline(main.map(function(s){return[s.lat,s.lng]}),{color:'#1d4ed8',weight:5}).addTo(map);
var byNum={};pts.forEach(function(s){byNum[s.number]=s});
pts.filter(function(s){return s.branch&&byNum[s.branchFrom]}).forEach(function(s){
  var f=byNum[s.branchFrom];
  L.polyline([[f.lat,f.lng],[s.lat,s.lng]],{color:'#7aa5e8',weight:4,dashArray:'6 6'}).addTo(map);});
pts.forEach(function(s,i){
  L.marker([s.lat,s.lng],{icon:L.divIcon({className:'',html:'<div class="stop'+(s.branch?' branch':'')+'">'+(s.number||i+1)+'</div>',iconSize:[22,22],iconAnchor:[11,11]})})
   .bindPopup('<b>'+(s.number||i+1)+'. '+s.name+'</b>'+(s.nameTa?'<br>'+s.nameTa:'')+(s.time?'<br>'+s.time:'')).addTo(map);});
window.busMarker=null;
window.moveBus=function(lat,lng){
  if(!window.busMarker){window.busMarker=L.marker([lat,lng],{icon:L.divIcon({className:'',html:'<div class="bus">🚌</div>',iconSize:[30,30],iconAnchor:[15,15]})}).addTo(map);}
  else window.busMarker.setLatLng([lat,lng]);};
if(D.bus&&D.bus.lat&&D.bus.lng)window.moveBus(D.bus.lat,D.bus.lng);
if(pts.length)map.fitBounds(L.latLngBounds(pts.map(function(s){return[s.lat,s.lng]})).pad(0.12));
<\/script></body></html>`;
}

function LiveMapWebView({ stops, lat, lng }) {
  const ref = useRef(null);
  const htmlRef = useRef(null);
  if (!htmlRef.current && stops && stops.length) {
    htmlRef.current = liveMapHtml(stops, lat != null ? { lat, lng } : null);
  }
  useEffect(() => {
    if (lat != null && lng != null && ref.current) {
      ref.current.injectJavaScript(`window.moveBus && window.moveBus(${lat}, ${lng}); true;`);
    }
  }, [lat, lng]);
  if (!htmlRef.current) return null;
  return (
    <View style={{ height: 340, borderRadius: 14, overflow: 'hidden', marginTop: 8 }}>
      <WebView ref={ref} originWhitelist={['*']} source={{ html: htmlRef.current }} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Login screen                                                        */
/* ------------------------------------------------------------------ */
function LoginScreen({ theme, onLoggedIn }) {
  const [email, setEmail] = useState('student@arrivo.edu');
  const [password, setPassword] = useState('student123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fillDemo = (e, p) => {
    setEmail(e);
    setPassword(p);
    setError('');
  };

  const onSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await login(email.trim(), password);
      onLoggedIn(data.user);
    } catch (err) {
      setError(
        `${err.message}\n\nCheck: backend running? API_BASE in src/api.js set to your laptop LAN IP? Same Wi-Fi?`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <Text style={[styles.logo, { color: theme.text }]}>🚌 Arrivo</Text>
      <Text style={[styles.subtitle, { color: theme.muted }]}>
        Smart College Transport
      </Text>

      <GlassCard theme={theme}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Sign in</Text>

        <Text style={[styles.label, { color: theme.muted }]}>Email</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.cardBorder }]}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@arrivo.edu"
          placeholderTextColor={theme.muted}
        />

        <Text style={[styles.label, { color: theme.muted }]}>Password</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.cardBorder }]}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="••••••••"
          placeholderTextColor={theme.muted}
        />

        {!!error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}

        <PrimaryButton theme={theme} title="Login" onPress={onSubmit} loading={loading} />

        <Text style={[styles.hint, { color: theme.muted }]}>Demo accounts (tap to fill):</Text>
        <View style={styles.demoRow}>
          <Pressable onPress={() => fillDemo('student@arrivo.edu', 'student123')}>
            <Text style={[styles.demoChip, { color: theme.accent, borderColor: theme.cardBorder }]}>Student</Text>
          </Pressable>
          <Pressable onPress={() => fillDemo('driver@arrivo.edu', 'driver123')}>
            <Text style={[styles.demoChip, { color: theme.accent, borderColor: theme.cardBorder }]}>Driver</Text>
          </Pressable>
          <Pressable onPress={() => fillDemo('admin@arrivo.edu', 'admin123')}>
            <Text style={[styles.demoChip, { color: theme.accent, borderColor: theme.cardBorder }]}>Admin</Text>
          </Pressable>
        </View>
        <Text style={[styles.hint, { color: theme.muted }]}>
          Admins mainly use the web dashboard; mobile is built for students & drivers.
        </Text>
      </GlassCard>
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */
/* Student screen — my bus, ETA, stops, announcements, live location  */
/* ------------------------------------------------------------------ */
function StudentScreen({ theme, user }) {
  const [data, setData] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [live, setLive] = useState(null); // latest socket payload for my bus
  const [attendance, setAttendance] = useState([]);
  const [presence, setPresence] = useState(null); // {near, eligible, waitRemainingSec, distanceM, message, at}
  const [gpsError, setGpsError] = useState('');
  const [, setTick] = useState(0); // 1s re-render for countdown
  const [marking, setMarking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [busData, ann, att] = await Promise.all([
        getMyBus(),
        getAnnouncements(),
        getAttendance().catch(() => []),
      ]);
      setData(busData);
      setAnnouncements(Array.isArray(ann) ? ann : ann?.announcements || []);
      setAttendance(Array.isArray(att) ? att : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Live updates over Socket.IO
  useEffect(() => {
    const socket = connectSocket((payload) => {
      if (!payload) return;
      // Only keep updates for my bus (if we know its id yet)
      if (!user?.busId || String(payload.busId) === String(user.busId)) {
        setLive(payload);
      }
    });
    return () => socket.disconnect();
  }, [user?.busId]);

  const todayISO = new Date().toISOString().slice(0, 10); // matches server date convention
  const todayRecord = attendance.find((a) => a.date === todayISO);
  // Seeded demo rows have no markedAt — only a real mark counts as done.
  const presentToday = todayRecord?.status === 'present' && Boolean(todayRecord?.markedAt);

  // Attendance anti-cheat: ping presence every 15s while not marked.
  // Server requires 5 continuous minutes within 25 m of the bus.
  useEffect(() => {
    if (presentToday) return undefined;
    let cancelled = false;
    const ping = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (!cancelled) setGpsError('📍 Location allow pannunga — bus la irukkinga nu confirm panna location venum.');
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const res = await pingPresence(pos.coords.latitude, pos.coords.longitude);
        if (!cancelled) {
          setGpsError('');
          setPresence({ ...res, at: Date.now() });
        }
      } catch (err) {
        if (!cancelled) setGpsError(err.message || 'GPS kedakkala, konja neram kalichu try pannunga.');
      }
    };
    ping();
    const id = setInterval(ping, 15000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [presentToday]);

  // Tick every second so the countdown moves between pings.
  useEffect(() => {
    if (presentToday || !presence?.near || presence?.eligible) return undefined;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [presentToday, presence?.near, presence?.eligible]);

  const waitLeftSec = presence
    ? Math.max(0, (presence.waitRemainingSec || 0) - (Date.now() - (presence.at || Date.now())) / 1000)
    : null;
  const eligible = Boolean(presence?.eligible) || (presence?.near && waitLeftSec === 0);

  const onMarkAttendance = async () => {
    setMarking(true);
    try {
      // Geofence: present only on/near the bus — send current GPS.
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('📍 Location venum', 'Bus kitta irukkinga nu confirm panna location allow pannunga. / Please allow location access to mark attendance.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const record = await markAttendance(pos.coords.latitude, pos.coords.longitude);
      setAttendance((prev) => [record, ...prev.filter((a) => a.date !== record.date)]);
      Alert.alert('✅ Attendance', record.alreadyMarked ? 'Already marked present today.' : 'Marked present for today!');
    } catch (err) {
      Alert.alert('Could not mark attendance', err.message);
    } finally {
      setMarking(false);
    }
  };

  if (loading) return <ActivityIndicator style={styles.center} color={theme.accent} />;

  const bus = data?.bus || data || {};
  const route = data?.route || bus.route || {};
  const stops = route.stops || data?.stops || [];
  const eta = live?.etaMinutes ?? data?.etaMinutes ?? bus.etaMinutes;
  const lat = live?.lat ?? bus.location?.lat ?? bus.lat;
  const lng = live?.lng ?? bus.location?.lng ?? bus.lng;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
    >
      <Text style={[styles.screenTitle, { color: theme.text }]}>Hi, {user.name} 👋</Text>
      {!!error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}

      <GlassCard theme={theme}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>
          🚌 {bus.name || (bus.number ? `Bus ${bus.number}` : `Bus ${bus.id || user.busId || ''}`)}
        </Text>
        <Text style={[styles.row, { color: theme.muted }]}>
          Route: {route.name || route.id || user.routeId || '—'}
        </Text>
        <Text style={[styles.row, { color: theme.muted }]}>
          Status: {live?.status || bus.status || '—'}
        </Text>
        <Text style={[styles.row, { color: theme.muted }]}>
          Next stop: {live?.nextStop || data?.nextStop || bus.nextStop || '—'}
        </Text>
        <Text style={[styles.bigEta, { color: theme.accent }]}>
          ETA: {eta != null ? `${eta} min` : '—'}
        </Text>
        <Text style={[styles.row, { color: theme.text, fontWeight: '700' }]}>
          🚀 Bus speed: {live?.speed != null ? `${Math.round(live.speed)} km/h` : bus.speed != null ? `${Math.round(bus.speed)} km/h` : '—'}
          {live ? `  (live, updated ${fmtTime(live.updatedAt || Date.now())})` : ''}
        </Text>
        <Text style={[styles.row, { color: theme.muted }]}>
          📍 Live location: {fmtCoord(lat)}, {fmtCoord(lng)}
          {live ? `  (updated ${fmtTime(live.updatedAt || Date.now())})` : '  (waiting for live update…)'}
        </Text>
        <Text style={[styles.row, { color: theme.muted }]}>
          Next stop: {live?.nextStop || bus.nextStop || '—'}{live?.nextStopTa ? ` · ${live.nextStopTa}` : ''}
          {live?.etaToCollegeMinutes != null ? `  ·  ETA to college ~${live.etaToCollegeMinutes} min` : ''}
        </Text>
        <LiveMapWebView stops={stops} lat={lat} lng={lng} />
        <Text style={[styles.hint, { color: theme.muted }]}>
          Dark blue = Main Route / முக்கிய வழித்தடம் · Light blue dashed = Branch / கிளை வழித்தடம்
        </Text>
      </GlassCard>

      <GlassCard theme={theme}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>✅ Attendance · வருகை</Text>
        <Text style={[styles.row, { color: theme.muted }]}>
          {presentToday
            ? `Today: present · marked ${fmtTime(todayRecord.markedAt)}`
            : gpsError
              ? gpsError
              : !presence
                ? '📍 Bus kitta irukkingala nu check pandren…'
                : eligible
                  ? '✅ 5 nimisham bus la irundhachu — ippo attendance podalam!'
                  : presence.near
                    ? `🚌 Bus la irukka confirm aagitu irukku… innum ${fmtWait(waitLeftSec)} wait pannunga.`
                    : `Bus kitta vaanga — neenga ~${presence.distanceM} m thooram irukkinga, 25 m kulla 5 nimisham irundha dhaan attendance poda mudiyum.`}
        </Text>
        <PrimaryButton
          theme={theme}
          title={
            presentToday
              ? '✅ Present today'
              : eligible
                ? '✋ Mark attendance / வருகை'
                : presence?.near
                  ? `⏳ Wait ${fmtWait(waitLeftSec)}…`
                  : '🚌 Bus la yerunga first'
          }
          onPress={onMarkAttendance}
          loading={marking}
          disabled={!presentToday && !eligible}
          color={theme.success}
        />
      </GlassCard>

      <GlassCard theme={theme}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Route stops</Text>
        {stops.length === 0 ? (
          <Text style={[styles.row, { color: theme.muted }]}>No stops returned by the API yet.</Text>
        ) : (
          stops.map((stop, i) => (
            <Text key={stop.id || i} style={[styles.row, { color: theme.text }]}>
              {stop.number ?? i + 1}. {stop.name || stop}
              {stop.nameTa ? ` · ${stop.nameTa}` : ''}
              {stop.branch ? '  (branch)' : ''}
              {stop.time ? `  ·  ${stop.time}` : ''}
            </Text>
          ))
        )}
      </GlassCard>

      <GlassCard theme={theme}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>📢 Announcements</Text>
        {announcements.length === 0 ? (
          <Text style={[styles.row, { color: theme.muted }]}>No announcements.</Text>
        ) : (
          announcements.map((a, i) => (
            <View key={a.id || i} style={styles.announcement}>
              <Text style={[styles.row, { color: theme.text, fontWeight: '600' }]}>
                {a.title || 'Announcement'}
              </Text>
              {!!a.message && <Text style={[styles.row, { color: theme.muted }]}>{a.message}</Text>}
              {!!a.createdAt && (
                <Text style={[styles.hint, { color: theme.muted }]}>{fmtTime(a.createdAt)}</Text>
              )}
            </View>
          ))
        )}
      </GlassCard>
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */
/* Driver screen — trip details, start/complete, GPS sharing          */
/* ------------------------------------------------------------------ */
function DriverScreen({ theme, user }) {
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [liveSpeed, setLiveSpeed] = useState(null); // km/h from socket / GPS
  const [lastSent, setLastSent] = useState(null);
  const [error, setError] = useState('');
  const watchRef = useRef(null);

  const busId = trip?.busId || trip?.bus?.id || user.busId;
  const status = trip?.status || trip?.bus?.status || 'idle';
  const isRunning = ['running', 'started', 'in-progress', 'active'].includes(
    String(status).toLowerCase()
  );

  const load = useCallback(async () => {
    setError('');
    try {
      setTrip(await getMyTrip());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      if (watchRef.current) watchRef.current.remove();
    };
  }, [load]);

  const stopSharing = useCallback(() => {
    if (watchRef.current) {
      watchRef.current.remove();
      watchRef.current = null;
    }
    setSharing(false);
  }, []);

  const startSharing = useCallback(async () => {
    if (!busId) {
      Alert.alert('No bus assigned', 'This driver account has no busId yet.');
      return;
    }
    const { status: perm } = await Location.requestForegroundPermissionsAsync();
    if (perm !== 'granted') {
      Alert.alert(
        'Location permission denied',
        'Allow location access so students can see the bus live. In the demo, the server GPS simulator can move the bus instead.'
      );
      return;
    }
    setSharing(true);
    watchRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 },
      async (loc) => {
        try {
          await postBusLocation(busId, loc.coords.latitude, loc.coords.longitude);
          setLastSent({
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            at: Date.now(),
          });
          // GPS speed is m/s; -1/null means unavailable.
          if (loc.coords.speed != null && loc.coords.speed >= 0) {
            setLiveSpeed(Math.round(loc.coords.speed * 3.6));
          }
        } catch (err) {
          // Keep watching; surface the latest failure only.
          setError(`GPS send failed: ${err.message}`);
        }
      }
    );
  }, [busId]);

  const onStart = async () => {
    if (!busId) return Alert.alert('No bus assigned', 'This driver account has no busId yet.');
    setBusy(true);
    try {
      await startTrip(busId);
      await load();
      await startSharing();
    } catch (err) {
      Alert.alert('Could not start trip', err.message);
    } finally {
      setBusy(false);
    }
  };

  const onComplete = async () => {
    if (!busId) return;
    setBusy(true);
    try {
      stopSharing();
      await completeTrip(busId);
      await load();
    } catch (err) {
      Alert.alert('Could not complete trip', err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <ActivityIndicator style={styles.center} color={theme.accent} />;

  const route = trip?.route || trip?.trip?.route || {};
  const stops = route.stops || trip?.stops || [];

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
    >
      <Text style={[styles.screenTitle, { color: theme.text }]}>Hi, {user.name} 👋</Text>
      {!!error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}

      <GlassCard theme={theme}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>
          🚌 {trip?.bus?.name || trip?.name || `Bus ${busId || '—'}`}
        </Text>
        <Text style={[styles.row, { color: theme.muted }]}>Route: {route.name || user.routeId || '—'}</Text>
        <Text style={[styles.row, { color: theme.muted }]}>Trip status: {status}</Text>
        <Text style={[styles.row, { color: theme.text, fontWeight: '700' }]}>
          🚀 Bus speed: {liveSpeed != null ? `${liveSpeed} km/h` : trip?.bus?.speed != null ? `${Math.round(trip.bus.speed)} km/h` : '—'}
        </Text>
        <Text style={[styles.row, { color: theme.muted }]}>
          GPS sharing: {sharing ? 'ON 📡' : 'OFF'}
          {lastSent
            ? `  ·  last sent ${fmtCoord(lastSent.lat)}, ${fmtCoord(lastSent.lng)} at ${fmtTime(lastSent.at)}`
            : ''}
        </Text>

        {!isRunning ? (
          <PrimaryButton theme={theme} title="▶ Start Trip + Share GPS" onPress={onStart} loading={busy} color={theme.success} />
        ) : (
          <>
            <PrimaryButton
              theme={theme}
              title={sharing ? 'Stop GPS Sharing' : 'Resume GPS Sharing'}
              onPress={sharing ? stopSharing : startSharing}
              color={theme.accent2}
            />
            <PrimaryButton theme={theme} title="⏹ Complete Trip" onPress={onComplete} loading={busy} color={theme.danger} />
          </>
        )}
      </GlassCard>

      <GlassCard theme={theme}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>📍 Live map — Route 1</Text>
        <LiveMapWebView stops={stops} lat={lastSent?.lat ?? trip?.bus?.lat} lng={lastSent?.lng ?? trip?.bus?.lng} />
      </GlassCard>

      <GlassCard theme={theme}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Trip stops</Text>
        {stops.length === 0 ? (
          <Text style={[styles.row, { color: theme.muted }]}>No stops returned by the API yet.</Text>
        ) : (
          stops.map((stop, i) => (
            <Text key={stop.id || i} style={[styles.row, { color: theme.text }]}>
              {stop.number ?? i + 1}. {stop.name || stop}
              {stop.nameTa ? ` · ${stop.nameTa}` : ''}
              {stop.branch ? '  (branch)' : ''}
              {stop.time ? `  ·  ${stop.time}` : ''}
            </Text>
          ))
        )}
      </GlassCard>
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */
export default function App() {
  const theme = useTheme();
  const [user, setUser] = useState(null);

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      {/* Decorative gradient orbs behind the glass cards */}
      <View style={[styles.orb, styles.orbA, { backgroundColor: theme.orbA }]} />
      <View style={[styles.orb, styles.orbB, { backgroundColor: theme.orbB }]} />

      {!user ? (
        <LoginScreen theme={theme} onLoggedIn={setUser} />
      ) : (
        <>
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>🚌 Arrivo</Text>
            <Pressable onPress={logout}>
              <Text style={[styles.logout, { color: theme.danger }]}>Logout</Text>
            </Pressable>
          </View>

          {user.role === 'driver' ? (
            <DriverScreen theme={theme} user={user} />
          ) : user.role === 'student' ? (
            <StudentScreen theme={theme} user={user} />
          ) : (
            <ScrollView contentContainerStyle={styles.scrollContent}>
              <GlassCard theme={theme}>
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  Hi, {user.name} ({user.role})
                </Text>
                <Text style={[styles.row, { color: theme.muted }]}>
                  The admin experience lives in the web dashboard (client/). This mobile
                  starter is built for students and drivers — log in with a student or
                  driver demo account to see those screens.
                </Text>
              </GlassCard>
            </ScrollView>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  orb: { position: 'absolute', width: 280, height: 280, borderRadius: 140, opacity: 0.45 },
  orbA: { top: -90, right: -70 },
  orbB: { bottom: -110, left: -80 },
  scrollContent: { padding: 20, paddingTop: 56, paddingBottom: 40 },
  center: { flex: 1 },
  logo: { fontSize: 42, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 16, textAlign: 'center', marginBottom: 28, marginTop: 4 },
  screenTitle: { fontSize: 24, fontWeight: '700', marginBottom: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 52,
  },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  logout: { fontSize: 15, fontWeight: '600' },
  card: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  cardTitle: { fontSize: 19, fontWeight: '700', marginBottom: 10 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 10, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  button: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  row: { fontSize: 15, lineHeight: 22, marginBottom: 4 },
  bigEta: { fontSize: 28, fontWeight: '800', marginVertical: 8 },
  hint: { fontSize: 12.5, lineHeight: 18, marginTop: 12 },
  error: { fontSize: 14, lineHeight: 20, marginTop: 12 },
  demoRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  demoChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    fontWeight: '700',
    overflow: 'hidden',
  },
  announcement: { marginBottom: 12 },
});
