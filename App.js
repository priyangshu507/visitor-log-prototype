import React, { useEffect, useState, useCallback } from 'react';
import {
  Alert,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* ---------- constants & helpers ---------- */

const STORAGE_KEY = 'visitor-log:v1';

const C = {
  bg: '#F3F1EC',
  card: '#FFFFFF',
  ink: '#1D2A33',
  muted: '#6B7780',
  line: '#DAD6CC',
  inside: '#0F766E',
  insideBg: '#D8EFEB',
  left: '#6B7780',
  leftBg: '#E7E5DF',
  danger: '#B3261E',
};

// Synthetic data only. Everyone here is fictional.
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
const SEED = [
  { id: 's1', name: 'Mira Okafor', host: 'Dev Sharma', purpose: 'Interview', checkInAt: hoursAgo(1), checkOutAt: null },
  { id: 's2', name: 'Tomas Lindgren', host: 'Anita Rao', purpose: 'Delivery', checkInAt: hoursAgo(2.5), checkOutAt: null },
  { id: 's3', name: 'Priya Nair', host: 'Dev Sharma', purpose: 'Client meeting', checkInAt: hoursAgo(5), checkOutAt: hoursAgo(3) },
  { id: 's4', name: 'Jonas Weber', host: 'Kabir Singh', purpose: 'Maintenance', checkInAt: hoursAgo(7), checkOutAt: hoursAgo(6) },
];

const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short' });
const fmtStamp = (iso) => `${fmtDate(iso)}, ${fmtTime(iso)}`;

const duration = (from, to) => {
  const mins = Math.max(0, Math.round((new Date(to) - new Date(from)) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
};


// Dialog helper: Alert.alert does nothing on the web, so use the browser's own dialogs there.
const ask = (title, message, buttons) => {
  if (Platform.OS !== 'web') return Alert.alert(title, message, buttons);
  if (!buttons || buttons.length === 0) return window.alert(`${title}\n\n${message}`);
  const cancel = buttons.find((b) => b.style === 'cancel');
  const action = buttons.find((b) => b.style !== 'cancel');
  if (window.confirm(`${title}\n\n${message}`)) action && action.onPress && action.onPress();
  else cancel && cancel.onPress && cancel.onPress();
};

const newId = () => `v${Date.now()}${Math.floor(Math.random() * 1000)}`;

/* ---------- small UI pieces ---------- */

function Button({ label, onPress, kind = 'primary', style }) {
  const bg = kind === 'primary' ? C.ink : kind === 'danger' ? C.danger : 'transparent';
  const color = kind === 'ghost' ? C.ink : '#fff';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, opacity: pressed ? 0.8 : 1 },
        kind === 'ghost' && { borderWidth: 1, borderColor: C.line },
        style,
      ]}
    >
      <Text style={[styles.btnText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function StatusPill({ visitor }) {
  const isIn = !visitor.checkOutAt;
  return (
    <View style={[styles.pill, { backgroundColor: isIn ? C.insideBg : C.leftBg }]}>
      <Text style={[styles.pillText, { color: isIn ? C.inside : C.left }]}>
        {isIn ? 'Inside' : 'Left'}
      </Text>
    </View>
  );
}

function Field({ label, value, onChangeText, error, placeholder, maxLength }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9AA3AA"
        maxLength={maxLength}
        style={[styles.input, error && { borderColor: C.danger }]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/* ---------- screens ---------- */

function ListScreen({ visitors, onAdd, onOpen, onReset }) {
  const [tab, setTab] = useState('inside');
  const inside = visitors.filter((v) => !v.checkOutAt);
  const left = visitors.filter((v) => v.checkOutAt);
  const data = tab === 'inside' ? inside : left;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Text style={styles.title}>Front desk</Text>
        <Text style={styles.subtitle}>
          {inside.length} {inside.length === 1 ? 'person' : 'people'} inside right now
        </Text>
      </View>

      <View style={styles.tabs}>
        {[
          ['inside', `Inside (${inside.length})`],
          ['left', `Left (${left.length})`],
        ].map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setTab(key)}
            style={[styles.tab, tab === key && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === key && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={data}
        keyExtractor={(v) => v.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {tab === 'inside'
              ? 'No one is inside. Tap "Add visitor" to log an arrival.'
              : 'No check-outs yet today.'}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => onOpen(item.id)} style={styles.card}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.cardMeta} numberOfLines={1}>
                {item.purpose} · for {item.host}
              </Text>
              <Text style={styles.cardMeta}>
                In {fmtTime(item.checkInAt)}
                {item.checkOutAt ? `  ·  Out ${fmtTime(item.checkOutAt)}` : ''}
              </Text>
            </View>
            <StatusPill visitor={item} />
          </Pressable>
        )}
        ListFooterComponent={
          <Pressable onPress={onReset} style={{ alignSelf: 'center', padding: 12 }}>
            <Text style={{ color: C.muted, textDecorationLine: 'underline' }}>
              Reset demo data
            </Text>
          </Pressable>
        }
      />

      <View style={styles.fabWrap}>
        <Button label="Add visitor" onPress={onAdd} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function FormScreen({ visitors, onSave, onCancel }) {
  const [name, setName] = useState('');
  const [host, setHost] = useState('');
  const [purpose, setPurpose] = useState('');
  const [errors, setErrors] = useState({});

  const dirty = !!(name.trim() || host.trim() || purpose.trim());

  const requestCancel = useCallback(() => {
    if (!dirty) return onCancel();
    ask('Discard this entry?', 'What you typed will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onCancel },
    ]);
  }, [dirty, onCancel]);

  // Android hardware back button behaves like Cancel.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      requestCancel();
      return true;
    });
    return () => sub.remove();
  }, [requestCancel]);

  const validate = () => {
    const e = {};
    const n = name.trim();
    if (!n) e.name = 'Enter the visitor’s name.';
    else if (n.length < 2) e.name = 'Name needs at least 2 characters.';
    else if (!/^[\p{L}][\p{L}\s.'-]*$/u.test(n)) e.name = 'Use letters only (spaces, . ’ - allowed).';
    else if (
      visitors.some((v) => !v.checkOutAt && v.name.toLowerCase() === n.toLowerCase())
    )
      e.name = `${n} is already checked in. Check them out first.`;
    if (!host.trim()) e.host = 'Enter who the visitor is meeting.';
    if (!purpose.trim()) e.purpose = 'Enter the reason for the visit.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = () => {
    if (!validate()) return;
    onSave({
      id: newId(),
      name: name.trim(),
      host: host.trim(),
      purpose: purpose.trim(),
      checkInAt: new Date().toISOString(),
      checkOutAt: null,
    });
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>New visitor</Text>
        <Text style={[styles.subtitle, { marginBottom: 20 }]}>
          Check-in time is recorded when you save.
        </Text>
        <Field label="Visitor name" value={name} onChangeText={setName} error={errors.name} placeholder="e.g. Mira Okafor" maxLength={60} />
        <Field label="Meeting with" value={host} onChangeText={setHost} error={errors.host} placeholder="e.g. Dev Sharma" maxLength={60} />
        <Field label="Purpose of visit" value={purpose} onChangeText={setPurpose} error={errors.purpose} placeholder="e.g. Interview" maxLength={80} />
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
          <Button label="Cancel" kind="ghost" onPress={requestCancel} style={{ flex: 1 }} />
          <Button label="Check in" onPress={submit} style={{ flex: 1 }} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DetailScreen({ visitor, onBack, onCheckOut }) {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  if (!visitor) return null;
  const isIn = !visitor.checkOutAt;

  const confirmCheckOut = () =>
    ask('Check out visitor?', `${visitor.name} will be marked as left.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Check out', onPress: () => onCheckOut(visitor.id) },
    ]);

  const Row = ({ k, v }) => (
    <View style={styles.row}>
      <Text style={styles.rowKey}>{k}</Text>
      <Text style={styles.rowVal}>{v}</Text>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 20 }}>
      <Pressable onPress={onBack} style={{ marginBottom: 12 }}>
        <Text style={{ color: C.muted, fontSize: 15 }}>‹ Back to list</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[styles.title, { flex: 1 }]}>{visitor.name}</Text>
        <StatusPill visitor={visitor} />
      </View>

      <View style={[styles.card, { flexDirection: 'column', alignItems: 'stretch', marginTop: 20 }]}>
        <Row k="Meeting with" v={visitor.host} />
        <Row k="Purpose" v={visitor.purpose} />
        <Row k="Checked in" v={fmtStamp(visitor.checkInAt)} />
        <Row k="Checked out" v={visitor.checkOutAt ? fmtStamp(visitor.checkOutAt) : 'Still inside'} />
        <Row k="Time on site" v={duration(visitor.checkInAt, visitor.checkOutAt || new Date())} />
      </View>

      {isIn ? (
        <Button label="Check out" kind="danger" onPress={confirmCheckOut} style={{ marginTop: 24 }} />
      ) : null}
    </ScrollView>
  );
}

/* ---------- root ---------- */

export default function App() {
  const [visitors, setVisitors] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [screen, setScreen] = useState({ name: 'list' });

  // Load once on launch. Seed synthetic data the very first time.
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        setVisitors(raw ? JSON.parse(raw) : SEED);
      } catch (e) {
        setVisitors(SEED);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Persist on every change after the initial load.
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(visitors)).catch(() =>
      ask('Could not save', 'Your latest change may not be stored.')
    );
  }, [visitors, loaded]);

  const goList = useCallback(() => setScreen({ name: 'list' }), []);

  const addVisitor = (v) => {
    setVisitors((prev) => [v, ...prev]);
    goList();
  };

  const checkOut = (id) => {
    const now = new Date().toISOString();
    setVisitors((prev) => prev.map((v) => (v.id === id ? { ...v, checkOutAt: now } : v)));
    goList();
  };

  const resetDemo = () =>
    ask('Reset demo data?', 'This replaces all entries with the sample visitors.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: () => setVisitors(SEED) },
    ]);

  if (!loaded) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={[styles.subtitle, { padding: 20 }]}>Loading…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      {screen.name === 'list' && (
        <ListScreen
          visitors={visitors}
          onAdd={() => setScreen({ name: 'form' })}
          onOpen={(id) => setScreen({ name: 'detail', id })}
          onReset={resetDemo}
        />
      )}
      {screen.name === 'form' && (
        <FormScreen visitors={visitors} onSave={addVisitor} onCancel={goList} />
      )}
      {screen.name === 'detail' && (
        <DetailScreen
          visitor={visitors.find((v) => v.id === screen.id)}
          onBack={goList}
          onCheckOut={checkOut}
        />
      )}
    </SafeAreaView>
  );
}

/* ---------- styles ---------- */

const styles = StyleSheet.create({
  safe: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: C.bg, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  header: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: '700', color: C.ink },
  subtitle: { fontSize: 15, color: C.muted, marginTop: 4 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 4 },
  tab: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, backgroundColor: C.leftBg },
  tabActive: { backgroundColor: C.ink },
  tabText: { fontSize: 14, fontWeight: '600', color: C.ink },
  card: {
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.line,
  },
  cardName: { fontSize: 17, fontWeight: '600', color: C.ink },
  cardMeta: { fontSize: 13, color: C.muted, marginTop: 3 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  pillText: { fontSize: 12, fontWeight: '700' },
  empty: { textAlign: 'center', color: C.muted, marginTop: 40, paddingHorizontal: 24, lineHeight: 22 },
  fabWrap: { position: 'absolute', left: 16, right: 16, bottom: 20, flexDirection: 'row' },
  btn: { paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 14, fontWeight: '600', color: C.ink, marginBottom: 6 },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: C.ink,
  },
  error: { color: C.danger, fontSize: 13, marginTop: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  rowKey: { color: C.muted, fontSize: 14 },
  rowVal: { color: C.ink, fontSize: 15, fontWeight: '500', flexShrink: 1, textAlign: 'right', marginLeft: 16 },
});
