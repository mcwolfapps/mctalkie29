
import React, { useState, useEffect, useRef } from 'react';
import { AppState, UserPresence, IntercomConfig, AppTheme, AppStateType } from './types';
import AudioVisualizer from './components/AudioVisualizer';

const BROKER_URL = 'wss://broker.hivemq.com:8000/mqtt';

const THEMES: Record<string, AppTheme[]> = {
  'Héroes': [
    { id: 'ironman', name: 'Iron Man', primary: '#b91c1c', background: '#450a0a', surface: '#7f1d1d', text: '#fbbf24', accent: '#facc15', isDark: true },
    { id: 'spiderman', name: 'Spiderman', primary: '#ef4444', background: '#eff6ff', surface: '#ffffff', text: '#1e3a8a', accent: '#3b82f6', isDark: false },
    { id: 'hulk', name: 'Hulk', primary: '#166534', background: '#2e1065', surface: '#4c1d95', text: '#bef264', accent: '#a3e635', isDark: true },
    { id: 'vision', name: 'Vision', primary: '#0891b2', background: '#fdf2f8', surface: '#ffffff', text: '#be185d', accent: '#f472b6', isDark: false },
    { id: 'panther', name: 'Black Panther', primary: '#111827', background: '#020617', surface: '#1e1b4b', text: '#a78bfa', accent: '#8b5cf6', isDark: true },
    { id: 'lantern', name: 'Green Lantern', primary: '#22c55e', background: '#052e16', surface: '#14532d', text: '#ffffff', accent: '#4ade80', isDark: true },
    { id: 'flash', name: 'The Flash', primary: '#dc2626', background: '#450a0a', surface: '#991b1b', text: '#facc15', accent: '#fbbf24', isDark: true },
  ],
  'Villanos': [
    { id: 'dr-doom', name: 'Dr. Doom', primary: '#6b7280', background: '#064e3b', surface: '#1f2937', text: '#f9fafb', accent: '#10b981', isDark: true },
    { id: 'thanos', name: 'Thanos', primary: '#7e22ce', background: '#1e1b4b', surface: '#4c1d95', text: '#facc15', accent: '#eab308', isDark: true },
    { id: 'joker', name: 'The Joker', primary: '#9333ea', background: '#ffffff', surface: '#f3f4f6', text: '#16a34a', accent: '#9333ea', isDark: false },
  ],
  'Tácticos': [
    { id: 'emerald', name: 'Verde Esmeralda', primary: '#10b981', background: '#f0fdf4', surface: '#ffffff', text: '#064e3b', accent: '#34d399', isDark: false },
    { id: 'deep-forest', name: 'Bosque Profundo', primary: '#15803d', background: '#022c22', surface: '#064e3b', text: '#ecfdf5', accent: '#22c55e', isDark: true },
    { id: 'tactical-olive', name: 'Oliva Táctico', primary: '#65a30d', background: '#1a2e05', surface: '#365314', text: '#f7fee7', accent: '#a3e635', isDark: true },
    { id: 'cyber-green', name: 'Hacker Matrix', primary: '#00ff41', background: '#000000', surface: '#050505', text: '#00ff41', accent: '#ff0000', isDark: true },
  ],
  'Estándar': [
    { id: 'day-light', name: 'Operación Día', primary: '#3b82f6', background: '#ffffff', surface: '#f9fafb', text: '#1e293b', accent: '#60a5fa', isDark: false },
    { id: 'night-oled', name: 'Sigilo Nocturno', primary: '#3b82f6', background: '#000000', surface: '#111827', text: '#f9fafb', accent: '#60a5fa', isDark: true },
    { id: 'nordic', name: 'Nórdico', primary: '#4d7c0f', background: '#fafaf9', surface: '#ffffff', text: '#1c1917', accent: '#a3e635', isDark: false }
  ]
};

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppStateType>(AppState.IDLE);
  const [presence, setPresence] = useState<Record<string, UserPresence>>({});
  const [logs, setLogs] = useState<{msg: any, type: 'info' | 'voice' | 'text', sender?: string}[]>([]);
  const [textMsg, setTextMsg] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [myCoords, setMyCoords] = useState<{lat: number, lng: number} | null>(null);
  
  const [customTheme, setCustomTheme] = useState<AppTheme>({
    id: 'custom', name: 'Mi Diseño', primary: '#3b82f6', background: '#ffffff', surface: '#f3f4f6', text: '#000000', accent: '#60a5fa', isDark: false
  });
  const [currentTheme, setCurrentTheme] = useState<AppTheme>(THEMES['Tácticos'][0]);
  
  const [config, setConfig] = useState<IntercomConfig>({
    roomName: '',
    username: `OPERADOR-${Math.floor(Math.random() * 999)}`,
    voxEnabled: false
  });

  const clientRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const presenceIntervalRef = useRef<any>(null);
  const myId = useRef(Math.random().toString(36).substring(7));
  const audioQueue = useRef<string[]>([]);
  const isPlaying = useRef(false);
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const html5QrCodeRef = useRef<any>(null);

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });
    
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setMyCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      }, () => {}, { enableHighAccuracy: true });
      
      navigator.geolocation.watchPosition(
        (pos) => setMyCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        null,
        { enableHighAccuracy: true }
      );
    }

    const savedThemeId = localStorage.getItem('talkie_theme_v1');
    const savedCustom = localStorage.getItem('talkie_custom_theme_v1');
    
    if (savedCustom) {
      try {
        const parsed = JSON.parse(savedCustom);
        setCustomTheme(parsed);
        if (savedThemeId === 'custom') setCurrentTheme(parsed);
      } catch (e) {}
    }
    
    if (savedThemeId && savedThemeId !== 'custom') {
      const flatThemes = Object.values(THEMES).flat();
      const theme = flatThemes.find(t => t.id === savedThemeId);
      if (theme) setCurrentTheme(theme);
    }

    return () => { 
      cleanupConnection();
      audioContextRef.current?.close(); 
    };
  }, []);

  useEffect(() => {
    if (showQRModal && qrContainerRef.current) {
      qrContainerRef.current.innerHTML = '';
      try {
        // @ts-ignore
        new QRCode(qrContainerRef.current, {
          text: config.roomName,
          width: 256,
          height: 256,
          colorDark: "#000000",
          colorLight: "#ffffff",
          correctLevel: 3
        });
      } catch (e) { console.error("QR Error", e); }
    }
  }, [showQRModal, config.roomName]);

  const initAudio = () => {
    if (!audioContextRef.current) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        audioContextRef.current = new AudioCtx();
        analyserRef.current = audioContextRef.current.createAnalyser();
      }
    }
    if (audioContextRef.current?.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setDeferredPrompt(null);
  };

  const cleanupConnection = () => {
    if (clientRef.current) { clientRef.current.end(); clientRef.current = null; }
    if (presenceIntervalRef.current) { clearInterval(presenceIntervalRef.current); presenceIntervalRef.current = null; }
    if (mediaRecorderRef.current) {
      try { mediaRecorderRef.current.stop(); } catch(e) {}
      mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
      mediaRecorderRef.current = null;
    }
  };

  const disconnect = () => {
    if (window.confirm("¿Abandonar sala?")) {
      cleanupConnection();
      setAppState(AppState.IDLE);
      setPresence({});
      setLogs([]);
      addLog("Radio en standby.");
    }
  };

  const startScanner = async () => {
    setShowScanner(true);
    setTimeout(async () => {
      try {
        // @ts-ignore
        const html5QrCode = new Html5Qrcode("scanner-container");
        html5QrCodeRef.current = html5QrCode;
        await html5QrCode.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText: string) => {
            setConfig(prev => ({ ...prev, roomName: decodedText.toUpperCase() }));
            stopScanner();
          },
          () => {}
        );
      } catch (err) {
        setShowScanner(false);
      }
    }, 500);
  };

  const stopScanner = async () => {
    if (html5QrCodeRef.current) {
      try { await html5QrCodeRef.current.stop(); html5QrCodeRef.current = null; } catch (e) {}
    }
    setShowScanner(false);
  };

  const generateRandomRoom = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < 6; i++) { result += chars.charAt(Math.floor(Math.random() * chars.length)); }
    setConfig(prev => ({ ...prev, roomName: result }));
  };

  const changeTheme = (theme: AppTheme) => {
    setCurrentTheme(theme);
    localStorage.setItem('talkie_theme_v1', theme.id);
  };

  const addLog = (msg: any, type: 'info' | 'voice' | 'text' = 'info', sender?: string) => {
    setLogs(prev => [...prev.slice(-30), { msg, type, sender }]);
  };

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'es-ES';
      utterance.rate = 1.1;
      window.speechSynthesis.speak(utterance);
    }
  };

  const connect = () => {
    if (!config.roomName.trim()) return;
    initAudio();
    setAppState(AppState.CONNECTING);
    addLog(`Sintonizando ${config.roomName}...`);

    try {
      // @ts-ignore
      const client = mqtt.connect(BROKER_URL);
      clientRef.current = client;

      client.on('connect', () => {
        const baseTopic = `talkie-cm/radio/v1/${config.roomName}`;
        client.subscribe(baseTopic);
        client.subscribe(`${baseTopic}/presence`);
        client.subscribe(`${baseTopic}/text`);
        setAppState(AppState.CONNECTED);
        addLog("Conexión establecida.");
        
        presenceIntervalRef.current = setInterval(() => {
          if (clientRef.current?.connected) {
            clientRef.current.publish(`${baseTopic}/presence`, JSON.stringify({
              id: myId.current,
              name: config.username,
              ts: Date.now(),
              coords: myCoords
            }));
          }
        }, 5000);
      });

      client.on('message', (topic: string, message: any) => {
        try {
          const data = JSON.parse(message.toString());
          const baseTopic = `talkie-cm/radio/v1/${config.roomName}`;
          if (topic === baseTopic) { 
            if (data.sender !== myId.current) queueAudio(data.blob); 
          } else if (topic.endsWith('/text')) {
            if (data.sender !== myId.current) {
              addLog(data.text, 'text', data.senderName);
              speakText(`${data.senderName} dice: ${data.text}`);
            }
          } else if (topic.endsWith('/presence')) {
            setPresence(prev => ({ 
              ...prev, 
              [data.id]: { user_id: data.id, username: data.name, is_transmitting: false, last_seen: new Date().toISOString(), coords: data.coords } 
            }));
          }
        } catch(e) {}
      });

      client.on('error', () => { setAppState(AppState.IDLE); });
    } catch(e) { setAppState(AppState.IDLE); }
  };

  const queueAudio = (base64: string) => { audioQueue.current.push(base64); if (!isPlaying.current) playNext(); };

  const playNext = async () => {
    if (audioQueue.current.length === 0) { 
      isPlaying.current = false; 
      if (appState === AppState.RECEIVING) setAppState(AppState.CONNECTED); 
      return; 
    }
    isPlaying.current = true;
    setAppState(AppState.RECEIVING);
    const base64 = audioQueue.current.shift();
    try {
      const resp = await fetch(`data:audio/webm;base64,${base64}`);
      const arrayBuffer = await (await resp.blob()).arrayBuffer();
      if (audioContextRef.current) {
        const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
        const source = audioContextRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContextRef.current.destination);
        source.onended = playNext;
        source.start();
      } else { playNext(); }
    } catch (e) { playNext(); }
  };

  const sendText = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!textMsg.trim() || !clientRef.current) return;
    clientRef.current.publish(`talkie-cm/radio/v1/${config.roomName}/text`, JSON.stringify({ sender: myId.current, senderName: config.username, text: textMsg }));
    addLog(textMsg, 'text', 'Tú');
    setTextMsg('');
  };

  const startTalking = async () => {
    if (appState !== AppState.CONNECTED) return;
    initAudio();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (audioContextRef.current && analyserRef.current) {
        const source = audioContextRef.current.createMediaStreamSource(stream);
        source.connect(analyserRef.current);
      }
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0 && clientRef.current) {
          const reader = new FileReader();
          reader.readAsDataURL(e.data);
          reader.onloadend = () => {
            const base64 = (reader.result as string).split(',')[1];
            clientRef.current.publish(`talkie-cm/radio/v1/${config.roomName}`, JSON.stringify({ sender: myId.current, blob: base64 }));
          };
        }
      };
      recorder.start(300);
      setAppState(AppState.TRANSMITTING);
    } catch (err) { addLog("Error micrófono."); }
  };

  const stopTalking = () => { 
    if (mediaRecorderRef.current) { 
      try { mediaRecorderRef.current.stop(); } catch(e) {}
      mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop()); 
      mediaRecorderRef.current = null; 
    } 
    setAppState(AppState.CONNECTED); 
  };

  const calculateRelativePos = (userLat: number, userLng: number) => {
    if (!myCoords) return null;
    const R = 6371e3; 
    const φ1 = myCoords.lat * Math.PI/180;
    const φ2 = userLat * Math.PI/180;
    const Δφ = (userLat-myCoords.lat) * Math.PI/180;
    const Δλ = (userLng-myCoords.lng) * Math.PI/180;
    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1)*Math.sin(φ2) - Math.sin(φ1)*Math.cos(φ2)*Math.cos(Δλ);
    const bearing = Math.atan2(y, x) * 180/Math.PI;
    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return { distance: R * c, bearing };
  };

  return (
    <div className="flex flex-col h-screen w-full transition-all duration-700 ease-in-out overflow-hidden" style={{ backgroundColor: currentTheme.background, color: currentTheme.text }}>
      
      {/* Modales */}
      {showQRModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-md bg-black/60">
          <div className="bg-white rounded-[3rem] p-8 shadow-2xl flex flex-col items-center gap-6 max-w-sm w-full">
             <h3 className="text-black font-black uppercase tracking-widest text-center">CANAL: {config.roomName}</h3>
             <div ref={qrContainerRef} className="bg-white p-4 rounded-3xl border border-black/10"></div>
             <button onClick={() => setShowQRModal(false)} className="w-full py-4 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-xs active:scale-95 transition-all">Cerrar</button>
          </div>
        </div>
      )}

      {showScanner && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 backdrop-blur-2xl bg-black">
          <div className="relative w-full max-w-sm aspect-square border-4 border-white/20 rounded-[2rem] overflow-hidden" id="scanner-container"></div>
          <button onClick={stopScanner} className="mt-8 px-10 py-4 rounded-2xl bg-red-600 text-white font-black uppercase tracking-widest text-xs active:scale-95 transition-all">Cancelar</button>
        </div>
      )}

      {/* Header */}
      <div className="p-4 shadow-xl flex justify-between items-center z-20 relative" style={{ backgroundColor: currentTheme.primary, color: '#fff' }}>
        <div className="flex items-center gap-4">
          <div className="bg-white/20 p-2.5 rounded-2xl border border-white/20">
             <i className="fa-solid fa-satellite-dish text-xl animate-pulse"></i>
          </div>
          <div>
            <h1 className="text-lg font-black uppercase tracking-tight leading-none">TALKIE-CM</h1>
            <p className="text-[9px] font-bold opacity-80 uppercase tracking-widest mt-1">
              {appState === AppState.IDLE ? 'Offline' : `Canal: ${config.roomName}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {appState !== AppState.IDLE && (
            <button onClick={disconnect} className="w-10 h-10 flex items-center justify-center bg-red-600/20 rounded-xl transition-all">
              <i className="fa-solid fa-power-off text-lg"></i>
            </button>
          )}
          <button onClick={() => setShowSettings(!showSettings)} className="w-10 h-10 flex items-center justify-center rounded-xl transition-all">
            <i className={`fa-solid ${showSettings ? 'fa-xmark' : 'fa-sliders'} text-lg`}></i>
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        <div className={`absolute inset-0 z-30 p-6 flex flex-col space-y-6 overflow-y-auto backdrop-blur-2xl transition-all duration-500 ${showSettings ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 pointer-events-none'}`}
          style={{ backgroundColor: currentTheme.isDark ? 'rgba(0, 0, 0, 0.98)' : 'rgba(255, 255, 255, 0.98)' }}>
          
          <div className="flex justify-between items-center border-b pb-4" style={{ borderColor: `${currentTheme.primary}20` }}>
             <h2 className="text-2xl font-black uppercase tracking-tighter" style={{ color: currentTheme.primary }}>Misión</h2>
             <button onClick={() => setShowSettings(false)} className="text-xl opacity-40 hover:opacity-100"><i className="fa-solid fa-circle-xmark"></i></button>
          </div>

          <div className="space-y-8">
            {deferredPrompt && (
              <button onClick={handleInstallClick} className="w-full p-6 rounded-[2rem] bg-emerald-600 text-white shadow-xl flex items-center justify-between">
                <span className="text-xs font-black uppercase">Instalar App</span>
                <i className="fa-solid fa-download"></i>
              </button>
            )}

            {Object.entries(THEMES).map(([category, items]) => (
              <div key={category} className="space-y-3">
                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] opacity-40 ml-2">{category}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {items.map(t => (
                    <button key={t.id} onClick={() => changeTheme(t)} 
                      className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${currentTheme.id === t.id ? 'shadow-xl' : 'opacity-70'}`}
                      style={{ backgroundColor: t.surface, borderColor: currentTheme.id === t.id ? t.primary : 'transparent', color: t.text }}>
                      <div className="w-8 h-8 rounded-full border" style={{ backgroundColor: t.primary }}></div>
                      <span className="text-[8px] font-black uppercase text-center">{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button onClick={() => setShowSettings(false)} className="w-full py-5 rounded-[2rem] font-black text-white shadow-2xl uppercase text-xs" style={{ backgroundColor: currentTheme.primary }}>Cerrar</button>
        </div>

        <div className="flex-1 flex flex-col p-4 space-y-4 overflow-hidden max-w-4xl mx-auto w-full">
          <div className="flex-1 flex flex-col lg:flex-row gap-4 overflow-hidden">
            <div className="flex-1 rounded-[3rem] shadow-2xl p-6 flex flex-col relative overflow-hidden border" style={{ backgroundColor: currentTheme.surface, borderColor: `${currentTheme.primary}10` }}>
              <div className="flex-1 overflow-y-auto space-y-4 scroll-hide pb-20">
                 {logs.length === 0 && (
                   <div className="h-full flex flex-col items-center justify-center opacity-10">
                      <i className="fa-solid fa-tower-broadcast text-7xl mb-4"></i>
                      <p className="font-black uppercase tracking-[0.4em] text-xs">Sin actividad</p>
                   </div>
                 )}
                 {logs.map((log, i) => (
                   <div key={i} className={`flex ${log.sender === 'Tú' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] p-4 rounded-[2rem] shadow-sm text-sm ${log.type === 'text' ? 'font-medium' : 'text-[10px] font-bold opacity-50'}`} 
                        style={{ 
                          backgroundColor: log.type === 'text' ? (log.sender === 'Tú' ? currentTheme.primary : (currentTheme.isDark ? '#1f2937' : '#f3f4f6')) : 'transparent', 
                          color: log.type === 'text' ? (log.sender === 'Tú' ? '#fff' : currentTheme.text) : currentTheme.text,
                          borderBottomRightRadius: log.sender === 'Tú' ? '4px' : '2rem', 
                          borderBottomLeftRadius: log.sender === 'Tú' ? '2rem' : '4px' 
                        }}>
                        {log.type === 'text' && log.sender !== 'Tú' && <p className="text-[8px] font-black uppercase mb-1 opacity-50">{String(log.sender)}</p>}
                        {String(log.msg)}
                      </div>
                   </div>
                 ))}
              </div>
              <div className="absolute bottom-6 left-6 right-6 h-12 flex items-center justify-center pointer-events-none opacity-30">
                <AudioVisualizer analyser={analyserRef.current} active={appState === AppState.TRANSMITTING || appState === AppState.RECEIVING} color={appState === AppState.TRANSMITTING ? currentTheme.accent : currentTheme.primary} />
              </div>
            </div>

            <div className="w-full lg:w-72 rounded-[3rem] shadow-2xl p-6 flex flex-col items-center justify-center relative overflow-hidden border" style={{ backgroundColor: currentTheme.surface, borderColor: `${currentTheme.primary}10` }}>
                <div className="relative w-48 h-48 rounded-full border-2 overflow-hidden bg-black/5" style={{ borderColor: `${currentTheme.primary}20` }}>
                  <div className="radar-sweep" style={{ background: `conic-gradient(from 0deg, transparent, ${currentTheme.primary}30)` }}></div>
                  {Object.values(presence).map((u: UserPresence) => {
                    if (!u.coords || !myCoords) return null;
                    const r = calculateRelativePos(u.coords.lat, u.coords.lng);
                    if (!r) return null;
                    const d = Math.min(r.distance / 1000, 1) * 90;
                    const a = (r.bearing - 90) * Math.PI / 180;
                    return (
                      <div key={u.user_id} className="absolute w-3 h-3 -ml-1.5 -mt-1.5 z-10" style={{ left: 96 + d * Math.cos(a), top: 96 + d * Math.sin(a) }}>
                        <div className="w-full h-full rounded-full animate-ping absolute" style={{ backgroundColor: currentTheme.primary }}></div>
                        <div className="w-full h-full rounded-full relative shadow-lg" style={{ backgroundColor: currentTheme.primary }}></div>
                      </div>
                    );
                  })}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-blue-500 shadow-xl border-2 border-white z-20"></div>
                </div>
            </div>
          </div>

          <div className="space-y-4">
             {appState === AppState.IDLE ? (
               <div className="rounded-[3rem] p-8 shadow-2xl space-y-6 border" style={{ backgroundColor: currentTheme.surface, borderColor: `${currentTheme.primary}10` }}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black opacity-30 uppercase ml-4">CANAL</label>
                      <div className="flex gap-2">
                        <input type="text" value={config.roomName} onChange={e => setConfig({...config, roomName: e.target.value.toUpperCase()})} className="flex-1 rounded-2xl p-4 text-sm outline-none font-black border-2" style={{ backgroundColor: currentTheme.background, borderColor: `${currentTheme.primary}10`, color: currentTheme.text }} />
                        <button onClick={generateRandomRoom} className="w-12 h-12 flex items-center justify-center rounded-2xl border-2" style={{ borderColor: `${currentTheme.primary}20` }}><i className="fa-solid fa-dice-d20" style={{ color: currentTheme.primary }}></i></button>
                        <button onClick={startScanner} className="w-12 h-12 flex items-center justify-center rounded-2xl border-2" style={{ borderColor: `${currentTheme.primary}20` }}><i className="fa-solid fa-qrcode" style={{ color: currentTheme.primary }}></i></button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black opacity-30 uppercase ml-4">OPERADOR</label>
                      <input type="text" value={config.username} onChange={e => setConfig({...config, username: e.target.value.toUpperCase()})} className="w-full rounded-2xl p-4 text-sm outline-none font-black border-2" style={{ backgroundColor: currentTheme.background, borderColor: `${currentTheme.primary}10`, color: currentTheme.text }} />
                    </div>
                  </div>
                  <button onClick={connect} className="w-full py-5 text-white rounded-2xl font-black shadow-xl uppercase text-xs" style={{ backgroundColor: currentTheme.primary }}>Sintonizar Radio</button>
               </div>
             ) : (
               <div className="flex flex-col gap-4">
                 <form onSubmit={sendText} className="flex gap-3 px-2">
                    <input type="text" value={textMsg} onChange={e => setTextMsg(e.target.value)} placeholder="Dictar..." className="flex-1 rounded-2xl px-6 py-4 text-sm shadow-xl outline-none border-2 transition-all" style={{ backgroundColor: currentTheme.surface, color: currentTheme.text, borderColor: `${currentTheme.primary}10` }} />
                    <button type="submit" className="text-white w-14 h-14 flex items-center justify-center rounded-2xl shadow-xl active:scale-90 transition-all" style={{ backgroundColor: currentTheme.primary }}><i className="fa-solid fa-paper-plane"></i></button>
                 </form>
                 <div className="flex justify-center items-center py-4">
                   <button onMouseDown={startTalking} onMouseUp={stopTalking} onTouchStart={startTalking} onTouchEnd={stopTalking} className={`ptt-button w-36 h-36 rounded-full shadow-2xl flex flex-col items-center justify-center border-[10px] transition-all relative overflow-hidden ${appState === AppState.TRANSMITTING ? 'transmitting' : ''}`} style={{ backgroundColor: appState === AppState.TRANSMITTING ? currentTheme.accent : currentTheme.surface, borderColor: appState === AppState.TRANSMITTING ? '#fff' : `${currentTheme.primary}10`, color: appState === AppState.TRANSMITTING ? '#000' : currentTheme.primary }}>
                     <i className={`fa-solid ${appState === AppState.TRANSMITTING ? 'fa-microphone-lines' : 'fa-microphone'} text-5xl mb-1 z-10`}></i>
                     <span className="text-[9px] font-black uppercase tracking-widest z-10">{appState === AppState.TRANSMITTING ? 'HABLANDO' : 'PTT'}</span>
                   </button>
                 </div>
               </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
