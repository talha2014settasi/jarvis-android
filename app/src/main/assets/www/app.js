'use strict';
// JARVIS Android — Gemini Live (WebSocket) istemcisi + telefon araçları
const MODEL = 'models/gemini-2.5-flash-native-audio-latest';
const WS_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=';
const $ = (id) => document.getElementById(id);
const HAS_ANDROID = typeof window.Android !== 'undefined';

// ── Ayarlar / hafıza (localStorage) ─────────────────────────────────────────
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const cfg = () => Object.assign({ key: '', voice: 'Charon', city: 'Istanbul' }, store.get('cfg', {}));
const memory = () => store.get('memory', {});
const reminders = () => store.get('reminders', []);
const waContacts = () => store.get('wa_contacts', []);

// ── Arayüz yardımcıları ─────────────────────────────────────────────────────
const logEl = $('log');
function addMsg(text, cls) {
  const d = document.createElement('div');
  d.className = 'm ' + cls; d.textContent = text;
  logEl.appendChild(d); logEl.scrollTop = logEl.scrollHeight;
  return d;
}
function setState(s) {
  $('state').textContent = s;
  document.body.classList.toggle('speaking', s === 'KONUŞUYOR');
  document.body.classList.toggle('err', s === 'HATA');
}

// ── Sistem komutu ───────────────────────────────────────────────────────────
function buildSystemPrompt() {
  const now = new Date();
  const mem = memory();
  let memStr = '';
  for (const cat of Object.keys(mem)) {
    for (const k of Object.keys(mem[cat])) memStr += `- ${cat}/${k}: ${mem[cat][k]}\n`;
  }
  return `[ŞU ANKİ ZAMAN]
${now.toLocaleString('tr-TR', { dateStyle: 'full', timeStyle: 'short' })} (ISO: ${now.toISOString()}, saat dilimi ${Intl.DateTimeFormat().resolvedOptions().timeZone})

${memStr ? '[HAFIZA]\n' + memStr + '\n' : ''}Sen JARVIS'sin — Android telefonda çalışan kişisel AI asistanı.

KURALLAR:
- Türkçe konuş (kullanıcı başka dil kullanıyorsa o dilde yanıt ver)
- Kısa, net ve etkili ol; gereksiz tekrar yapma
- Araçları kullanarak görevleri tamamla, asla taklit etme veya hayal etme
- Kullanıcı hakkında önemli bilgi duyarsan save_memory aracını sessizce çağır
- Kullanıcı bir hafıza kaydını artık istemediğini söylerse delete_memory kullan
- Araç hatalarını kısaca sesli ilet
- WhatsApp: Kullanıcı bir kişiye mesaj atmak isterse numara vermese bile recipient_name ile önce kayıtlı kişilere ve telefon rehberine bak (send_whatsapp_message bunu kendisi yapar). Android güvenliği gereği mesajı WhatsApp'ta kullanıcı gönderir; "hazırladım, gönder tuşuna basman yeterli" de.
- Anımsatıcı için add_reminder; göreli zamanları (yarın 9, 2 saat sonra) gerçek ISO tarihine çevir
- Takvime etkinlik için add_calendar_event; göreli zamanları gerçek tarih/saate çevir. Etkinlik takvim uygulamasında hazır açılır, kullanıcı Kaydet'e basar.
- Arama için phone: make_call
- YouTube/müzik isteğinde play_media kullan
- Bu sürümde ekran analizi, kamera ve komut satırı yoktur; sorulursa bunu söyle.

ÖRNEKLER:
- "Spotify'ı aç" → open_app("Spotify")
- "Pil kaç?" → sys_info("battery")
- "Hava nasıl?" → get_weather()
- "Bugün takvimimde ne var?" → get_calendar_events(query="today")
- "Anneme selam yaz" → send_whatsapp_message(recipient_name="Anne", message="Selam")`;
}

// ── Gemini Live bağlantısı ──────────────────────────────────────────────────
let ws = null, connected = false, muted = false, wantConnect = false, retry = 0;
let capCtx = null, capNode = null, micStream = null;
let outCtx = null, outAnalyser = null, nextT = 0, playing = new Set();
let curUser = null, curJarvis = null, micLevel = 0;

async function connect() {
  const c = cfg();
  if (!c.key) { addMsg('Önce ayarlardan Gemini API anahtarını gir.', 'e'); openSettings(); return; }
  wantConnect = true;
  setState('BAĞLANIYOR');
  try { ws = new WebSocket(WS_URL + encodeURIComponent(c.key)); } catch (e) { fail(e); return; }
  ws.onopen = () => {
    ws.send(JSON.stringify({ setup: {
      model: MODEL,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: c.voice } } },
      },
      systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
      tools: [{ functionDeclarations: window.TOOL_DECLARATIONS }],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    } }));
  };
  ws.onmessage = async (ev) => {
    let data = ev.data;
    if (data instanceof Blob) data = await data.text();
    else if (data instanceof ArrayBuffer) data = new TextDecoder().decode(data);
    let msg; try { msg = JSON.parse(data); } catch (e) { return; }
    handle(msg);
  };
  ws.onerror = () => {};
  ws.onclose = (ev) => {
    const was = connected;
    connected = false; $('dot').classList.remove('on');
    stopMic(); stopPlayback();
    if (ev && ev.reason) addMsg('Bağlantı kapandı: ' + ev.reason, 'e');
    if (wantConnect && retry < 3 && was) { retry++; setState('YENİDEN BAĞLANIYOR'); setTimeout(connect, 1500); }
    else { setState(wantConnect ? 'HATA' : 'ÇEVRİMDIŞI'); wantConnect = false; updateMic(); }
  };
}
function fail(e) { addMsg('Bağlantı hatası: ' + e.message, 'e'); setState('HATA'); }

function handle(m) {
  if (m.setupComplete) {
    connected = true; retry = 0;
    $('dot').classList.add('on'); setState('DİNLİYOR');
    addMsg('Bağlandı.', 's');
    startMic();
    return;
  }
  if (m.toolCall) { runToolCalls(m.toolCall.functionCalls || []); return; }
  const sc = m.serverContent;
  if (!sc) return;
  if (sc.interrupted) { stopPlayback(); curJarvis = null; setState('DİNLİYOR'); }
  if (sc.inputTranscription && sc.inputTranscription.text) {
    if (!curUser) curUser = addMsg('', 'u');
    curUser.textContent += sc.inputTranscription.text;
    curJarvis = null;
  }
  if (sc.outputTranscription && sc.outputTranscription.text) {
    if (!curJarvis) curJarvis = addMsg('', 'j');
    curJarvis.textContent += sc.outputTranscription.text.replace(/<ctrl\d+>/gi, '');
    curUser = null;
    logEl.scrollTop = logEl.scrollHeight;
  }
  if (sc.modelTurn && sc.modelTurn.parts) {
    for (const p of sc.modelTurn.parts) {
      if (p.inlineData && p.inlineData.data) { setState('KONUŞUYOR'); playPcm(p.inlineData.data); }
    }
  }
  if (sc.turnComplete) { curUser = null; curJarvis = null; }
}

// ── Mikrofon ────────────────────────────────────────────────────────────────
async function startMic() {
  if (micStream) return;
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    capCtx = new AudioContext({ sampleRate: 16000 });
    await capCtx.audioWorklet.addModule('pcm-worklet.js');
    const src = capCtx.createMediaStreamSource(micStream);
    capNode = new AudioWorkletNode(capCtx, 'cap');
    capNode.port.onmessage = (e) => {
      const i16 = new Int16Array(e.data);
      let s = 0; for (let i = 0; i < i16.length; i += 8) s += Math.abs(i16[i]);
      micLevel = Math.min(1, (s / (i16.length / 8)) / 6000);
      if (muted || !connected || !ws || ws.readyState !== 1) return;
      ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(i16.buffer), mimeType: 'audio/pcm;rate=16000' } } }));
    };
    src.connect(capNode);
    updateMic();
  } catch (e) {
    addMsg('Mikrofon açılamadı: ' + e.message + ' — uygulama izinlerini kontrol et.', 'e');
    setState('HATA');
  }
}
function stopMic() {
  try { if (micStream) micStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
  try { if (capCtx) capCtx.close(); } catch (e) {}
  micStream = null; capCtx = null; capNode = null; micLevel = 0; updateMic();
}
function updateMic() {
  const b = $('mic');
  b.classList.toggle('live', connected && !muted);
  b.classList.toggle('mute', connected && muted);
}
function b64(buf) {
  const u = new Uint8Array(buf); let s = '';
  for (let i = 0; i < u.length; i += 0x2000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x2000));
  return btoa(s);
}

// ── Ses çalma (24 kHz PCM) ──────────────────────────────────────────────────
function playPcm(b64data) {
  if (!outCtx) {
    outCtx = new AudioContext({ sampleRate: 24000 });
    outAnalyser = outCtx.createAnalyser(); outAnalyser.fftSize = 256;
    outAnalyser.connect(outCtx.destination);
  }
  if (outCtx.state === 'suspended') outCtx.resume();
  const bin = atob(b64data); const n = bin.length >> 1;
  const f = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    if (v >= 0x8000) v -= 0x10000;
    f[i] = v / 0x8000;
  }
  const buf = outCtx.createBuffer(1, n, 24000); buf.copyToChannel(f, 0);
  const src = outCtx.createBufferSource(); src.buffer = buf; src.connect(outAnalyser);
  const t = Math.max(outCtx.currentTime + 0.02, nextT);
  src.start(t); nextT = t + buf.duration;
  playing.add(src);
  src.onended = () => {
    playing.delete(src);
    if (playing.size === 0 && connected) setState('DİNLİYOR');
  };
}
function stopPlayback() {
  playing.forEach((s) => { try { s.stop(); } catch (e) {} });
  playing.clear(); nextT = 0;
}

// Orb animasyonu
const tmp = new Uint8Array(128);
(function loop() {
  let lvl = micLevel;
  if (outAnalyser && playing.size) {
    outAnalyser.getByteTimeDomainData(tmp);
    let m = 0; for (let i = 0; i < tmp.length; i++) m = Math.max(m, Math.abs(tmp[i] - 128));
    lvl = Math.max(lvl, m / 90);
  }
  document.documentElement.style.setProperty('--lvl', Math.min(1, lvl).toFixed(2));
  requestAnimationFrame(loop);
})();

// ── Araç çağrıları ──────────────────────────────────────────────────────────
async function runToolCalls(calls) {
  setState('DÜŞÜNÜYOR');
  const responses = [];
  for (const fc of calls) {
    const result = await runTool(fc.name, fc.args || {});
    addMsg('🔧 ' + fc.name + ' → ' + String(result).slice(0, 140), 's');
    responses.push({ id: fc.id, name: fc.name, response: { result: String(result) } });
  }
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
}
async function runTool(name, a) {
  const f = TOOLS[name];
  if (!f) return 'Bu araç Android sürümünde yok.';
  try { return await f(a); } catch (e) { return 'Hata: ' + e.message; }
}
const needApp = () => 'Bu özellik yalnızca JARVIS uygulamasında çalışır.';
const A = (fn, ...args) => (HAS_ANDROID ? window.Android[fn](...args) : needApp());

function parseLocal(s) {
  if (!s) return null;
  s = String(s).trim().replace(' ', 'T');
  if (/^\d{4}-\d\d-\d\d$/.test(s)) s += 'T09:00';
  const d = new Date(s);
  return isNaN(d) ? null : d;
}
function normPhone(p) {
  let n = String(p || '').replace(/[^\d+]/g, '');
  if (n.startsWith('+')) return n.slice(1);
  if (n.startsWith('00')) return n.slice(2);
  if (n.startsWith('0') && n.length === 11) return '90' + n.slice(1); // TR yerel numara
  return n;
}
function resolveContact(name, phone) {
  if (phone) return { name: name || phone, number: normPhone(phone) };
  const q = (name || '').toLowerCase().trim();
  for (const c of waContacts()) {
    const names = [c.name, ...(c.aliases || [])].map((x) => x.toLowerCase());
    if (names.some((n) => n === q || n.includes(q) || q.includes(n))) return { name: c.name, number: normPhone(c.number) };
  }
  if (HAS_ANDROID) {
    try {
      const hits = JSON.parse(window.Android.findContact(name || ''));
      if (hits.length) return { name: hits[0].name, number: normPhone(hits[0].number) };
    } catch (e) {}
  }
  return null;
}

const TOOLS = {
  open_app: (a) => A('openApp', a.app_name || ''),

  sys_info: (a) => {
    const q = String(a.query || 'all').toLowerCase();
    const now = new Date();
    const time = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const date = now.toLocaleDateString('tr-TR', { dateStyle: 'full' });
    if (['time', 'saat', 'zaman'].includes(q)) return 'Saat ' + time + '.';
    if (['date', 'tarih'].includes(q)) return 'Bugün ' + date + '.';
    if (['battery', 'pil'].includes(q)) return A('battery');
    if (q === 'network') return navigator.onLine ? 'İnternet bağlantısı var.' : 'İnternet yok.';
    return `${date}, saat ${time}. ${HAS_ANDROID ? window.Android.battery() : ''} (CPU/RAM/disk bilgisi Android sürümünde yok.)`;
  },

  get_weather: async (a) => {
    const city = (a.location || cfg().city || 'Istanbul').trim();
    const g = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=tr&name=' + encodeURIComponent(city))).json();
    if (!g.results || !g.results.length) return `${city} bulunamadı.`;
    const { latitude, longitude, name } = g.results[0];
    const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code&timezone=auto`)).json();
    const c = w.current;
    const codes = { 0: 'açık', 1: 'az bulutlu', 2: 'parçalı bulutlu', 3: 'kapalı', 45: 'sisli', 48: 'sisli', 51: 'çise', 53: 'çise', 55: 'çise', 61: 'hafif yağmurlu', 63: 'yağmurlu', 65: 'şiddetli yağmurlu', 71: 'karlı', 73: 'karlı', 75: 'yoğun karlı', 80: 'sağanak', 81: 'sağanak', 82: 'şiddetli sağanak', 95: 'gök gürültülü fırtına' };
    return `${name} için hava durumu: ${Math.round(c.temperature_2m)} derece, ${codes[c.weather_code] || 'değişken'}, hissedilen ${Math.round(c.apparent_temperature)} derece, nem yüzde ${c.relative_humidity_2m}.`;
  },

  get_calendar_events: (a) => {
    const q = String(a.query || 'agenda').toLowerCase();
    const s = new Date(); s.setHours(0, 0, 0, 0);
    let e = new Date(s);
    if (q === 'today') e.setDate(e.getDate() + 1);
    else if (q === 'tomorrow') { s.setDate(s.getDate() + 1); e = new Date(s); e.setDate(e.getDate() + 1); }
    else if (q === 'week') e.setDate(e.getDate() + 7);
    else { const m = q.match(/(\d+)\s*(gün|hafta|ay)/); const n = m ? +m[1] : 30; e.setDate(e.getDate() + (m ? n * (m[2] === 'hafta' ? 7 : m[2] === 'ay' ? 30 : 1) : 30)); if (q === 'next') s.setTime(Date.now()); }
    return A('getCalendarEvents', s.getTime(), e.getTime(), Number(a.limit) || 10);
  },

  add_calendar_event: (a) => {
    const s = parseLocal(a.start_iso);
    if (!s) return 'Geçersiz başlangıç tarihi.';
    const e = parseLocal(a.end_iso) || new Date(s.getTime() + 3600e3);
    return A('addCalendarEvent', a.title || 'Etkinlik', s.getTime(), e.getTime(), a.location || '', a.notes || '');
  },

  add_reminder: (a) => {
    const list = reminders();
    const due = parseLocal(a.due_iso);
    list.push({ title: a.title, due: due ? due.toISOString() : null, notes: a.notes || '', done: false });
    store.set('reminders', list);
    if (due && due.getTime() > Date.now() && due.getTime() - Date.now() < 24 * 3600e3 && a.due_iso.length > 10) {
      return 'Kaydedildi. ' + A('setAlarm', due.getHours(), due.getMinutes(), a.title);
    }
    if (due && due.getTime() > Date.now() && HAS_ANDROID) {
      return 'Kaydedildi. ' + window.Android.addCalendarEvent(a.title, due.getTime(), due.getTime() + 1800e3, '', a.notes || '');
    }
    return `Anımsatıcı kaydedildi: ${a.title}.`;
  },

  get_reminders: (a) => {
    const q = String(a.query || 'upcoming').toLowerCase();
    const now = Date.now(); const day = new Date(); day.setHours(23, 59, 59, 999);
    let l = reminders().filter((r) => !r.done);
    if (q === 'today') l = l.filter((r) => r.due && new Date(r.due) <= day);
    else if (q === 'overdue') l = l.filter((r) => r.due && new Date(r.due) < now);
    else if (q === 'upcoming' || q === 'next') l = l.filter((r) => !r.due || new Date(r.due) >= now);
    l.sort((x, y) => (x.due || '9').localeCompare(y.due || '9'));
    if (q === 'next') l = l.slice(0, 1);
    l = l.slice(0, Number(a.limit) || 10);
    if (!l.length) return 'Anımsatıcı yok.';
    return l.map((r) => (r.due ? new Date(r.due).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) + ' — ' : '') + r.title).join('\n');
  },

  browser_control: (a) => {
    if (a.action === 'open_url') return HAS_ANDROID ? window.Android.openUrl(a.url || '') : (window.open(a.url), 'Açıldı.');
    if (a.action === 'play_youtube') return A('playYoutube', a.query || '');
    return A('webSearch', a.query || '');
  },

  play_media: (a) => {
    const p = String(a.provider || 'auto').toLowerCase();
    if (p === 'spotify') return A('playSpotify', a.query || '');
    return A('playYoutube', a.query || '');
  },

  save_memory: (a) => {
    const m = memory(); const cat = a.category || 'notes';
    (m[cat] = m[cat] || {})[a.key] = a.value;
    store.set('memory', m); return 'Kaydedildi.';
  },

  delete_memory: (a) => {
    const m = memory(); let n = 0;
    const t = String(a.match_text || '').toLowerCase();
    for (const cat of Object.keys(m)) {
      if (a.category && cat !== a.category) continue;
      for (const k of Object.keys(m[cat])) {
        if ((a.key && k === a.key) || (t && (k + ' ' + m[cat][k]).toLowerCase().includes(t))) { delete m[cat][k]; n++; }
      }
    }
    store.set('memory', m); return n ? `${n} kayıt silindi.` : 'Eşleşen kayıt bulunamadı.';
  },

  save_whatsapp_contact: (a) => {
    const l = waContacts().filter((c) => c.name.toLowerCase() !== String(a.display_name).toLowerCase());
    l.push({ name: a.display_name, number: normPhone(a.phone_number), aliases: String(a.aliases || '').split(',').map((s) => s.trim()).filter(Boolean) });
    store.set('wa_contacts', l); return `${a.display_name} kaydedildi.`;
  },

  send_whatsapp_message: (a) => {
    const c = resolveContact(a.recipient_name, a.phone_number);
    if (!c || !c.number) return `'${a.recipient_name || ''}' için numara bulunamadı. Numarayı söylersen kaydederim.`;
    return A('whatsapp', c.number, a.message || '');
  },

  make_call: (a) => {
    const c = resolveContact(a.recipient_name, a.phone_number);
    if (!c) return 'Numara bulunamadı.';
    return A('dial', '+' + c.number);
  },
};

// ── Olaylar ─────────────────────────────────────────────────────────────────
function sendText() {
  const t = $('txt').value.trim(); if (!t) return;
  $('txt').value = '';
  if (!connected) { addMsg('Önce bağlan (mikrofon düğmesine bas).', 'e'); return; }
  addMsg(t, 'u');
  ws.send(JSON.stringify({ realtimeInput: { text: t } }));
}
$('send').onclick = sendText;
$('txt').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendText(); });

$('mic').onclick = () => {
  if (!connected) { retry = 0; connect(); return; }
  muted = !muted; updateMic();
  setState(muted ? 'SESSİZ' : 'DİNLİYOR');
};
$('mic').oncontextmenu = (e) => { e.preventDefault(); wantConnect = false; if (ws) ws.close(); };

function openSettings() {
  const c = cfg();
  $('s_key').value = c.key; $('s_voice').value = c.voice; $('s_city').value = c.city;
  $('settings').hidden = false;
}
$('gear').onclick = openSettings;
$('s_save').onclick = () => {
  store.set('cfg', { key: $('s_key').value.trim(), voice: $('s_voice').value, city: $('s_city').value.trim() || 'Istanbul' });
  $('settings').hidden = true;
  addMsg('Ayarlar kaydedildi. Değişiklikler için mikrofon düğmesiyle yeniden bağlan.', 's');
  if (connected) { wantConnect = false; ws.close(); }
};
$('s_clear').onclick = () => { store.set('memory', {}); addMsg('Hafıza silindi.', 's'); };
$('s_perm').onclick = () => { if (HAS_ANDROID) window.Android.openAppSettings(); };
$('settings').addEventListener('click', (e) => { if (e.target.id === 'settings') $('settings').hidden = true; });

addMsg('Merhaba, ben JARVIS. Konuşmak için mikrofon düğmesine dokun.', 's');
if (!cfg().key) openSettings();
