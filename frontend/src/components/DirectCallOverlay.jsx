import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { mediaConstraints } from '../lib/mediaPreferences';
import { Button, Modal } from './ui';

export default function DirectCallOverlay() {
  const { socket } = useAuth();
  const [call, setCall] = useState(null);
  const [error, setError] = useState('');
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const current = useRef(null), pc = useRef(null), stream = useRef(null), ice = useRef([]);
  const local = useRef(null), remote = useRef(null);
  function send(action, data) {
    const c = current.current;
    if (c) socket?.emit('direct:call', { to: c.peer, callId: c.id, action, data });
  }
  function cleanup() {
    pc.current?.close(); pc.current = null;
    stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null;
    ice.current = []; current.current = null; setCall(null); setMic(true); setCam(true);
  }
  async function media(kind) {
    const capture = await navigator.mediaDevices.getUserMedia(mediaConstraints(kind === 'video'));
    stream.current = capture;
    if (local.current) local.current.srcObject = capture;
    return capture;
  }
  function peerConnection() {
    if (pc.current) return pc.current;
    const connection = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    pc.current = connection;
    stream.current?.getTracks().forEach((track) => connection.addTrack(track, stream.current));
    connection.onicecandidate = (e) => { if (e.candidate) send('ice', e.candidate.toJSON()); };
    connection.ontrack = (e) => { if (remote.current) remote.current.srcObject = e.streams[0]; };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'connected') setCall((c) => c && { ...c, status: 'Connected' });
      if (connection.connectionState === 'failed') { send('end'); cleanup(); setError('Call connection failed. Please try again.'); }
    };
    return connection;
  }
  useEffect(() => {
    if (!socket) return;
    async function receive(event) {
      if (event.action === 'invite') {
        if (current.current) return;
        const c = { peer: event.from, id: event.callId, name: event.name, kind: event.data, status: 'Incoming call', incoming: true };
        current.current = c; setCall(c); setError(''); return;
      }
      if (!current.current || current.current.id !== event.callId) return;
      try {
        if (event.action === 'end' || event.action === 'decline') {
          cleanup();
          if (event.action === 'decline') setError(event.data === 'User is offline' ? 'This person is offline.' : 'Call declined.');
          return;
        }
        const connection = peerConnection();
        if (event.action === 'accept') {
          const offer = await connection.createOffer();
          await connection.setLocalDescription(offer); send('offer', offer);
          setCall((c) => c && { ...c, status: 'Connecting…' });
        } else if (event.action === 'offer' || event.action === 'answer') {
          await connection.setRemoteDescription(event.data);
          for (const candidate of ice.current.splice(0)) await connection.addIceCandidate(candidate);
          if (event.action === 'offer') {
            const answer = await connection.createAnswer();
            await connection.setLocalDescription(answer); send('answer', answer);
          }
        } else if (event.action === 'ice') {
          if (connection.remoteDescription) await connection.addIceCandidate(event.data);
          else ice.current.push(event.data);
        }
      } catch { send('end'); cleanup(); setError('Could not connect the call.'); }
    }
    async function start(event) {
      if (current.current) return;
      const { id, name, kind } = event.detail;
      setError('');
      try {
        await media(kind);
        const c = { peer: id, name, kind, id: crypto.randomUUID(), status: 'Calling…', incoming: false };
        current.current = c; setCall(c); send('invite', kind);
      } catch { setError('Microphone or camera is unavailable.'); }
    }
    const disconnected = () => { cleanup(); };
    socket.on('direct:call', receive);
    socket.on('disconnect', disconnected);
    window.addEventListener('vibeclub:direct-call', start);
    return () => { socket.off('direct:call', receive); socket.off('disconnect', disconnected); window.removeEventListener('vibeclub:direct-call', start); cleanup(); };
  }, [socket]);
  useEffect(() => { if (call && local.current && stream.current) local.current.srcObject = stream.current; }, [call]);
  useEffect(() => {
    if (!call || !['Calling…', 'Incoming call'].includes(call.status)) return;
    const timer = setTimeout(() => { send(call.incoming ? 'decline' : 'end'); cleanup(); setError('Call timed out.'); }, 55000);
    return () => clearTimeout(timer);
  }, [call?.id, call?.status]);
  async function accept() {
    try {
      await media(call.kind);
      peerConnection(); send('accept');
      setCall((c) => ({ ...c, incoming: false, status: 'Connecting…' }));
    } catch { send('decline'); cleanup(); setError('Microphone or camera is unavailable.'); }
  }
  return (
    <Modal
      open={Boolean(call || error)}
      onClose={() => setError('')}
      dismissible={!call}
      showCloseButton={!call}
      titleId="direct-call-title"
      size="lg"
    >
      <h2 id="direct-call-title" className="text-lg font-bold tracking-tight text-ink">{call ? call.name : 'Call unavailable'}</h2>
      {error && <p role="alert" className="mt-1.5 text-sm text-danger">{error}</p>}
      {call && (
        <>
          <p className="mt-1 text-sm text-muted">{call.status} · {call.kind}</p>
          {!call.incoming && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <video ref={remote} autoPlay playsInline className="aspect-[3/4] w-full rounded-xl bg-black object-cover" />
              <video ref={local} autoPlay playsInline muted className="aspect-[3/4] w-full rounded-xl bg-black object-cover" />
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {call.incoming ? (
              <Button onClick={accept}>Accept</Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label="Toggle microphone"
                  onClick={() => { stream.current?.getAudioTracks().forEach((t) => { t.enabled = !mic; }); setMic(!mic); }}
                  leftIcon={mic ? <Mic size={18} /> : <MicOff size={18} />}
                />
                {call.kind === 'video' && (
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label="Toggle camera"
                    onClick={() => { stream.current?.getVideoTracks().forEach((t) => { t.enabled = !cam; }); setCam(!cam); }}
                    leftIcon={cam ? <Video size={18} /> : <VideoOff size={18} />}
                  />
                )}
              </>
            )}
            <Button variant="danger" leftIcon={<PhoneOff size={16} />} onClick={() => { send(call.incoming ? 'decline' : 'end'); cleanup(); }}>
              {call.incoming ? 'Decline' : 'End'}
            </Button>
          </div>
        </>
      )}
      {!call && <div className="mt-4 flex justify-end"><Button variant="secondary" onClick={() => setError('')}>Close</Button></div>}
    </Modal>
  );
}
