import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell, Bookmark, ChevronRight, LogOut, MessageCircle, Mic, MonitorSmartphone, Newspaper, Palette, Sun, UserRound, Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme, ACCENTS } from '../context/ThemeContext';
import { useToast } from '../components/Toast';
import { Field, Select } from '../components/ui';
import { DEFAULT_SOURCES, loadSourcePrefs, saveSourcePrefs } from '../lib/newsSources';

function RowBadge({ icon: Icon, tone }) {
  return <span className={`settings-badge ${tone}`}><Icon size={17} strokeWidth={1.9} /></span>;
}
function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-line'}`}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-6' : 'left-1'}`} />
    </button>
  );
}

const THEME_OPTIONS = [
  { id: 'light', name: 'Soft Daylight', desc: 'Calm #F6F7FB canvas', swatch: '#F6F7FB', iconBg: 'bg-white border border-line' },
  { id: 'warm', name: 'Warm Eye-Care', desc: 'Soft cream #FAF7F2', swatch: '#FAF7F2', iconBg: 'bg-[#FFE9C9]' },
  { id: 'dark', name: 'Clean Midnight', desc: 'Easy-on-eyes dark', swatch: '#1B1E24', iconBg: 'bg-[#23262E] text-white' },
];

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, setTheme, accentKey, setAccent } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState(loadSourcePrefs);
  const [devices, setDevices] = useState([]);
  const [deviceError, setDeviceError] = useState('');
  const [mic, setMic] = useState(() => localStorage.getItem('vibeclub_mic_device') || '');
  const [cam, setCam] = useState(() => localStorage.getItem('vibeclub_camera_device') || '');

  function toggleSource(id, value) {
    const next = { ...prefs, [id]: value };
    setPrefs(next); saveSourcePrefs(next);
    toast('News sources updated.', 'success');
  }
  async function discoverDevices() {
    try { setDevices(await navigator.mediaDevices.enumerateDevices()); setDeviceError(''); }
    catch { setDeviceError('Device list unavailable in this browser.'); }
  }
  function chooseDevice(kind, value) {
    if (kind === 'audioinput') { setMic(value); localStorage.setItem('vibeclub_mic_device', value); }
    else { setCam(value); localStorage.setItem('vibeclub_camera_device', value); }
  }

  return (
    <div className="mx-auto w-full max-w-[640px] px-4 py-5 md:py-6">
      {/* Account */}
      <h2 className="px-1 text-[13px] font-bold uppercase tracking-wider text-subtle">Account</h2>
      <div className="settings-group mt-2">
        {user ? (
          <>
            <Link to="/profile" className="settings-row">
              <RowBadge icon={UserRound} tone="settings-badge-sky" />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{user.name}</span><span className="block truncate text-xs text-muted">{user.email || user.roleBadge || 'Builder profile'}</span></span>
              <ChevronRight size={17} className="shrink-0 text-subtle" />
            </Link>
            <Link to="/people" className="settings-row">
              <RowBadge icon={MessageCircle} tone="settings-badge-mint" />
              <span className="flex-1">People & messages</span><ChevronRight size={17} className="text-subtle" />
            </Link>
            <Link to="/notifications" className="settings-row">
              <RowBadge icon={Bell} tone="settings-badge-coral" />
              <span className="flex-1">Notifications</span><ChevronRight size={17} className="text-subtle" />
            </Link>
            <button type="button" onClick={() => { logout(); navigate('/auth'); }} className="settings-row">
              <RowBadge icon={LogOut} tone="settings-badge-gray" />
              <span className="flex-1 text-danger">Sign out</span>
            </button>
          </>
        ) : (
          <Link to="/auth" className="settings-row">
            <RowBadge icon={UserRound} tone="settings-badge-sky" />
            <span className="flex-1">Sign in to sync everything</span><ChevronRight size={17} className="text-subtle" />
          </Link>
        )}
      </div>

      {/* Theme Studio */}
      <h2 className="mt-6 px-1 text-[13px] font-bold uppercase tracking-wider text-subtle">Theme Studio</h2>
      <div className="settings-group mt-2 p-4">
        <div className="flex items-center gap-3">
          <RowBadge icon={Sun} tone="settings-badge-lavender" />
          <div className="flex-1">
            <p className="font-semibold text-ink">Appearance</p>
            <p className="text-xs text-muted">Eye-care first — pick a canvas that feels good.</p>
          </div>
          <button type="button" onClick={() => setTheme('system')} aria-pressed={theme === 'system'}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-[0.98] ${theme === 'system' ? 'bg-accent text-white' : 'bg-canvas text-muted hover:text-ink'}`}>
            Auto
          </button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Theme">
          {THEME_OPTIONS.map((opt) => {
            const active = theme === opt.id;
            return (
              <button key={opt.id} type="button" role="radio" aria-checked={active} onClick={() => { setTheme(opt.id); toast(`${opt.name} on.`, 'success'); }}
                className={`rounded-2xl border p-3 text-left transition-all active:scale-[0.98] ${active ? 'border-accent ring-2 ring-accent/25' : 'border-line hover:border-accent/50'}`}>
                <span className={`block h-12 rounded-xl ${opt.iconBg}`} style={{ background: opt.swatch }} aria-hidden="true" />
                <span className="mt-2 block text-[13px] font-bold text-ink">{opt.name}</span>
                <span className="block text-[11px] text-muted">{opt.desc}</span>
                {active && <span className="mt-1 block text-[11px] font-bold text-accent">Selected</span>}
              </button>
            );
          })}
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <div className="flex items-center gap-3">
            <RowBadge icon={Palette} tone="settings-badge-coral" />
            <div className="flex-1">
              <p className="font-semibold text-ink">Accent color</p>
              <p className="text-xs text-muted">Buttons, badges and highlights everywhere.</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Accent color">
            {Object.entries(ACCENTS).map(([key, a]) => {
              const active = accentKey === key;
              return (
                <button key={key} type="button" role="radio" aria-checked={active} onClick={() => { setAccent(key); toast(`${a.name} accent on.`, 'success'); }}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[13px] font-bold transition-all active:scale-[0.98] ${active ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:text-ink'}`}>
                  <span className="h-4 w-4 rounded-full" style={{ background: a.color }} aria-hidden="true" />
                  {a.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* News sources */}
      <h2 className="mt-6 px-1 text-[13px] font-bold uppercase tracking-wider text-subtle">News & Digest</h2>
      <div className="settings-group mt-2">
        <div className="settings-row !cursor-default">
          <RowBadge icon={Newspaper} tone="settings-badge-cyan" />
          <span className="flex-1"><span className="block font-semibold">News sources</span><span className="block text-xs text-muted">Which feeds power your 60-word shorts.</span></span>
        </div>
        <div className="px-4 pb-2">
          {DEFAULT_SOURCES.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 border-t border-[#F1F2F6] py-2.5 first:border-t-0 dark:border-line">
              <span className="text-sm font-medium text-ink">{s.name}</span>
              <Toggle checked={prefs[s.id] !== false} onChange={(v) => toggleSource(s.id, v)} label={`Toggle ${s.name}`} />
            </div>
          ))}
        </div>
        <Link to="/news?add=source" className="settings-row border-t border-line">
          <RowBadge icon={Bookmark} tone="settings-badge-lavender" />
          <span className="flex-1">Add your own RSS feed or topic</span><ChevronRight size={17} className="text-subtle" />
        </Link>
      </div>

      {/* Devices */}
      <h2 className="mt-6 px-1 text-[13px] font-bold uppercase tracking-wider text-subtle">Calls & Media</h2>
      <div className="settings-group mt-2 p-4">
        <div className="flex items-center gap-3">
          <RowBadge icon={MonitorSmartphone} tone="settings-badge-mint" />
          <p className="flex-1 font-semibold text-ink">Audio and camera</p>
          <button type="button" onClick={discoverDevices} className="text-sm font-bold text-accent">List devices</button>
        </div>
        {deviceError && <p role="alert" className="mt-2 text-xs text-danger">{deviceError}</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Microphone" htmlFor="device-mic">
            {({ id }) => (
              <Select id={id} value={mic} onChange={(e) => chooseDevice('audioinput', e.target.value)}>
                <option value="">System default</option>
                {devices.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default').map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Camera" htmlFor="device-cam">
            {({ id }) => (
              <Select id={id} value={cam} onChange={(e) => chooseDevice('videoinput', e.target.value)}>
                <option value="">System default</option>
                {devices.filter((d) => d.kind === 'videoinput' && d.deviceId !== 'default').map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
              </Select>
            )}
          </Field>
        </div>
        <p className="mt-3 flex items-center gap-2 text-xs text-muted"><Mic size={14} /> Join a room and tap the call button — your picks apply automatically. <Video size={14} /></p>
      </div>

      <p className="mt-5 px-1 text-center text-[11px] text-subtle">VibeClub · Feed, Rooms, Startup Lab, News & Settings — five tabs, no clutter.</p>
    </div>
  );
}
