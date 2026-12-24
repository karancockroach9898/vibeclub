import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import Avatar from '../components/Avatar';
import Skeleton from '../components/Skeleton';
import { getVibeStyle } from '../utils/vibeTheme';

const RTC_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

function VideoTile({ stream, name, vibeTag, muted = false, audioEnabled = true, videoEnabled = true }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream || null;
    }
  }, [stream]);

  return (
    <div className="relative aspect-video overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className={`h-full w-full object-cover ${videoEnabled ? '' : 'opacity-0'}`}
      />
      {!videoEnabled && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-800 text-sm font-medium text-slate-300">
          {name} (Camera off)
        </div>
      )}
      <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded bg-slate-900/75 px-2 py-0.5 text-xs text-white">
        <span>{name}</span>
        {vibeTag && <span className="text-slate-300">#{vibeTag}</span>}
        {!audioEnabled && <span className="rounded bg-red-600/90 px-1 text-[10px]">Muted</span>}
      </div>
    </div>
  );
}

export default function GroupRoomPage() {
  const { id } = useParams();
  const { user, socket, socketConnected } = useAuth();
  const navigate = useNavigate();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');
  const [chatError, setChatError] = useState('');
  const [socketReady, setSocketReady] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState('');

  const [callActive, setCallActive] = useState(false);
  const [callCount, setCallCount] = useState(0);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [hasVideoTrack, setHasVideoTrack] = useState(true);
  const [localStream, setLocalStream] = useState(null);
  const [remotePeers, setRemotePeers] = useState([]);
  const [mediaError, setMediaError] = useState('');

  const [requests, setRequests] = useState([]);
  const [activeTab, setActiveTab] = useState('chat');
  const [joinOpen, setJoinOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);

  const socketRef = useRef(null);
  const chatEndRef = useRef(null);
  const typingTimerRef = useRef(null);
  const lastTypingAtRef = useRef(0);
  const remoteTypingTimersRef = useRef(new Map());
  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map());
  const pendingIceRef = useRef(new Map());
  const callActiveRef = useRef(false);
  const joinedRoomRef = useRef(false);
  const fetchGroupRef = useRef(null);
  const fetchRequestsRef = useRef(null);
  const isCreatorRef = useRef(false);

  const teardownPeer = useCallback((peerSocketId) => {
    const pc = peersRef.current.get(peerSocketId);
    if (pc) {
      pc.ontrack = null;
      pc.onicecandidate = null;
      pc.onconnectionstatechange = null;
      pc.close();
      peersRef.current.delete(peerSocketId);
    }
    pendingIceRef.current.delete(peerSocketId);
    setRemotePeers((prev) => prev.filter((p) => p.socketId !== peerSocketId));
  }, []);

  const cleanupCall = useCallback(
    (emitLeave = true) => {
      for (const peerSocketId of [...peersRef.current.keys()]) {
        teardownPeer(peerSocketId);
      }
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          track.stop();
        }
        localStreamRef.current = null;
      }
      setLocalStream(null);
      setRemotePeers([]);
      setMicOn(true);
      setCamOn(true);
      setHasVideoTrack(true);
      callActiveRef.current = false;
      setCallActive(false);
      if (emitLeave && socketRef.current) {
        socketRef.current.emit('call:leave', { groupId: id });
      }
    },
    [id, teardownPeer]
  );

  const upsertRemotePeer = useCallback((socketId, patch) => {
    setRemotePeers((prev) => {
      const idx = prev.findIndex((p) => p.socketId === socketId);
      if (idx === -1) {
        return [
          ...prev,
          {
            socketId,
            name: patch.name || 'Member',
            vibeTag: patch.vibeTag || '',
            stream: patch.stream || null,
            audioEnabled: patch.audioEnabled ?? true,
            videoEnabled: patch.videoEnabled ?? true,
          },
        ];
      }
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  }, []);

  const flushPendingIce = useCallback(async (peerSocketId, pc) => {
    const queued = pendingIceRef.current.get(peerSocketId);
    if (!queued?.length) return;
    pendingIceRef.current.delete(peerSocketId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore stale ICE candidate
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (peerSocketId, peerInfo) => {
      const existing = peersRef.current.get(peerSocketId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peersRef.current.set(peerSocketId, pc);
      upsertRemotePeer(peerSocketId, {
        name: peerInfo?.name,
        vibeTag: peerInfo?.vibeTag,
        audioEnabled: peerInfo?.audioEnabled ?? true,
        videoEnabled: peerInfo?.videoEnabled ?? true,
      });

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.ontrack = (event) => {
        const stream = event.streams?.[0];
        if (stream) {
          upsertRemotePeer(peerSocketId, { stream });
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit('webrtc:ice', {
            groupId: id,
            to: peerSocketId,
            candidate: event.candidate,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          teardownPeer(peerSocketId);
        }
      };

      return pc;
    },
    [id, teardownPeer, upsertRemotePeer]
  );

  const fetchGroup = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/groups/${id}`);
      setGroup(data.group);
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  const fetchRequests = useCallback(async () => {
    if (!isCreatorRef.current) return;
    try {
      const data = await apiFetch(`/api/groups/${id}/requests?status=pending`);
      setRequests(data.requests || []);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    fetchGroupRef.current = fetchGroup;
  }, [fetchGroup]);

  useEffect(() => {
    fetchRequestsRef.current = fetchRequests;
  }, [fetchRequests]);

  useEffect(() => {
    isCreatorRef.current = Boolean(group?.isCreator);
  }, [group?.isCreator]);

  useEffect(() => {
    fetchGroup(false);
  }, [fetchGroup]);

  useEffect(() => {
    if (group?.isCreator) {
      fetchRequests();
    }
  }, [group?.isCreator, fetchRequests]);

  useEffect(() => {
    socketRef.current = socket;
    if (!socket) {
      setSocketReady(false);
      joinedRoomRef.current = false;
      return undefined;
    }

    const onDisconnect = () => {
      setSocketReady(false);
      joinedRoomRef.current = false;
    };

    const onConnectError = (err) => {
      setSocketReady(false);
      joinedRoomRef.current = false;
      setChatError(err.message || 'Socket connection failed.');
    };

    const onGroupUpdated = (payload) => {
      if (String(payload?.groupId) !== String(id)) return;
      fetchGroupRef.current?.(true);
      if (isCreatorRef.current) {
        fetchRequestsRef.current?.();
      }
    };

    const onChatMessage = (msg) => {
      if (String(msg.groupId) === String(id)) {
        setMessages((prev) => [...prev, msg]);
      }
    };

    const onChatTyping = (payload) => {
      if (String(payload?.groupId) !== String(id) || String(payload.userId) === String(user?._id)) return;
      setTypingUsers((current) => current.some((item) => item.userId === String(payload.userId))
        ? current.map((item) => item.userId === String(payload.userId) ? { ...item, name: payload.name } : item)
        : [...current, { userId: String(payload.userId), name: payload.name }]);
      const previousTimer = remoteTypingTimersRef.current.get(String(payload.userId));
      if (previousTimer) clearTimeout(previousTimer);
      remoteTypingTimersRef.current.set(String(payload.userId), setTimeout(() => {
        setTypingUsers((current) => current.filter((item) => item.userId !== String(payload.userId)));
        remoteTypingTimersRef.current.delete(String(payload.userId));
      }, 3000));
    };

    const onChatStopTyping = (payload) => {
      if (String(payload?.groupId) !== String(id)) return;
      const userId = String(payload.userId);
      const timer = remoteTypingTimersRef.current.get(userId);
      if (timer) clearTimeout(timer);
      remoteTypingTimersRef.current.delete(userId);
      setTypingUsers((current) => current.filter((item) => item.userId !== userId));
    };

    const onCallPresence = (payload) => {
      if (String(payload.groupId) === String(id)) {
        setCallCount(payload.count || 0);
      }
    };

    const onPeerJoined = (payload) => {
      if (String(payload.groupId) !== String(id) || !callActiveRef.current) return;
      upsertRemotePeer(payload.socketId, {
        name: payload.name,
        vibeTag: payload.vibeTag,
        audioEnabled: true,
        videoEnabled: true,
      });
    };

    const onPeerLeft = (payload) => {
      if (String(payload.groupId) !== String(id)) return;
      teardownPeer(payload.socketId);
    };

    const onMediaState = (payload) => {
      if (String(payload.groupId) !== String(id)) return;
      upsertRemotePeer(payload.socketId, {
        audioEnabled: payload.audioEnabled,
        videoEnabled: payload.videoEnabled,
      });
    };

    const onOffer = async ({ groupId, from, peer, sdp }) => {
      if (String(groupId) !== String(id) || !callActiveRef.current) return;
      try {
        const pc = createPeerConnection(from, peer);
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingIce(from, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc:answer', { groupId: id, to: from, sdp: answer });
      } catch {
        setMediaError('Failed to answer incoming peer connection.');
      }
    };

    const onAnswer = async ({ groupId, from, sdp }) => {
      if (String(groupId) !== String(id)) return;
      const pc = peersRef.current.get(from);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingIce(from, pc);
      } catch {
        setMediaError('Failed to complete peer connection.');
      }
    };

    const onIce = async ({ groupId, from, candidate }) => {
      if (String(groupId) !== String(id) || !candidate) return;
      const pc = peersRef.current.get(from);
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // ignore stale ICE candidate
        }
      } else {
        const list = pendingIceRef.current.get(from) || [];
        list.push(candidate);
        pendingIceRef.current.set(from, list);
      }
    };

    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('group:updated', onGroupUpdated);
    socket.on('chat:message', onChatMessage);
    socket.on('chat:typing', onChatTyping);
    socket.on('chat:stop-typing', onChatStopTyping);
    socket.on('call:presence', onCallPresence);
    socket.on('call:peer-joined', onPeerJoined);
    socket.on('call:peer-left', onPeerLeft);
    socket.on('call:media-state', onMediaState);
    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice', onIce);

    return () => {
      cleanupCall(true);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      socket.emit('chat:stop-typing', { groupId: id });
      if (joinedRoomRef.current) {
        socket.emit('room:leave', { groupId: id });
        joinedRoomRef.current = false;
      }
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('group:updated', onGroupUpdated);
      socket.off('chat:message', onChatMessage);
      socket.off('chat:typing', onChatTyping);
      socket.off('chat:stop-typing', onChatStopTyping);
      for (const timer of remoteTypingTimersRef.current.values()) clearTimeout(timer);
      remoteTypingTimersRef.current.clear();
      socket.off('call:presence', onCallPresence);
      socket.off('call:peer-joined', onPeerJoined);
      socket.off('call:peer-left', onPeerLeft);
      socket.off('call:media-state', onMediaState);
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice', onIce);
      setSocketReady(false);
    };
  }, [id, socket, user?._id, cleanupCall, createPeerConnection, flushPendingIce, teardownPeer, upsertRemotePeer]);

  useEffect(() => {
    if (!user || group?.myStatus !== 'accepted') {
      if (joinedRoomRef.current) {
        cleanupCall(false);
        socket?.emit('room:leave', { groupId: id });
        joinedRoomRef.current = false;
      }
      setSocketReady(false);
      setMessages([]);
      return undefined;
    }

    let cancelled = false;
    apiFetch(`/api/groups/${id}/messages`)
      .then((data) => {
        if (!cancelled) setMessages(data.messages || []);
      })
      .catch((err) => {
        if (!cancelled) setChatError(err.message);
      });

    if (socketConnected && socket) {
      socket.emit('room:join', { groupId: id }, (ack) => {
        if (cancelled) return;
        if (ack?.ok) {
          joinedRoomRef.current = true;
          setSocketReady(true);
          setCallCount(ack.callCount || 0);
          setChatError('');
        } else if (ack?.error) {
          setChatError(ack.error);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [id, user, group?.myStatus, socket, socketConnected, cleanupCall]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  function handleSendMessage(e) {
    e.preventDefault();
    const text = chatText.trim();
    if (!text || !socketRef.current) return;
    socketRef.current.emit('chat:stop-typing', { groupId: id });
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    setChatError('');
    socketRef.current.emit('chat:send', { groupId: id, text }, (ack) => {
      if (ack?.ok) {
        setChatText('');
      } else {
        setChatError(ack?.error || 'Could not send message.');
      }
    });
  }

  function handleChatTyping(value) {
    setChatText(value);
    if (!socketRef.current || !socketReady) return;
    if (!value.trim()) {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      socketRef.current.emit('chat:stop-typing', { groupId: id });
      return;
    }
    const now = Date.now();
    if (now - lastTypingAtRef.current > 900) {
      socketRef.current.emit('chat:typing', { groupId: id });
      lastTypingAtRef.current = now;
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socketRef.current?.emit('chat:stop-typing', { groupId: id });
    }, 1400);
  }

  async function copyGroupLink() {
    setShareError('');
    const link = `${window.location.origin}/groups/${id}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.dispatchEvent(new CustomEvent('vibeclub:toast', { detail: { message: 'Group link copied.' } }));
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setShareError('Could not copy the link. Copy it from your browser address bar.');
    }
  }

  async function handleToggleCall() {
    if (!socketRef.current) return;
    if (callActive) {
      cleanupCall(true);
      return;
    }

    setMediaError('');
    try {
      let stream;
      let audioOnlyFallback = false;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        audioOnlyFallback = true;
      }
      const videoAvailable = stream.getVideoTracks().length > 0;
      localStreamRef.current = stream;
      setLocalStream(stream);
      setMicOn(true);
      setCamOn(videoAvailable);
      setHasVideoTrack(videoAvailable);
      if (audioOnlyFallback) {
        setMediaError('Camera unavailable — joined in audio-only mode.');
      }
      callActiveRef.current = true;
      setCallActive(true);

      socketRef.current.emit('call:join', { groupId: id }, async (ack) => {
        if (!ack?.ok) {
          setMediaError(ack?.error || 'Failed to join video call.');
          cleanupCall(false);
          return;
        }
        setCallCount(ack.count || 1);
        if (!videoAvailable) {
          socketRef.current?.emit('call:media-state', {
            groupId: id,
            audioEnabled: true,
            videoEnabled: false,
          });
        }
        for (const peer of ack.peers || []) {
          try {
            const pc = createPeerConnection(peer.socketId, peer);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socketRef.current?.emit('webrtc:offer', {
              groupId: id,
              to: peer.socketId,
              sdp: offer,
            });
          } catch {
            setMediaError('Failed to connect to a peer.');
          }
        }
      });
    } catch {
      setMediaError('Microphone permission denied or unavailable.');
      cleanupCall(false);
    }
  }

  function handleToggleMic() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micOn;
    for (const track of stream.getAudioTracks()) {
      track.enabled = next;
    }
    setMicOn(next);
    socketRef.current?.emit('call:media-state', {
      groupId: id,
      audioEnabled: next,
      videoEnabled: camOn,
    });
  }

  function handleToggleCam() {
    const stream = localStreamRef.current;
    if (!stream || stream.getVideoTracks().length === 0) return;
    const next = !camOn;
    for (const track of stream.getVideoTracks()) {
      track.enabled = next;
    }
    setCamOn(next);
    socketRef.current?.emit('call:media-state', {
      groupId: id,
      audioEnabled: micOn,
      videoEnabled: next,
    });
  }

  async function handleToggleOpen() {
    try {
      const data = await apiFetch(`/api/groups/${id}`, {
        method: 'PATCH',
        body: { isOpen: !group.isOpen },
      });
      setGroup((prev) => ({ ...prev, isOpen: data.group.isOpen }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRequestDecision(membershipId, status) {
    setError('');
    try {
      const data = await apiFetch(`/api/groups/${id}/requests/${membershipId}`, {
        method: 'PATCH',
        body: { status },
      });
      setRequests((prev) => prev.filter((r) => r._id !== membershipId));
      setGroup((prev) => ({ ...prev, memberCount: data.memberCount }));
      if (status === 'accepted') fetchGroup(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRemoveMember(memberUserId) {
    setError('');
    try {
      const data = await apiFetch(`/api/groups/${id}/members/${memberUserId}`, {
        method: 'DELETE',
      });
      if (String(memberUserId) === String(user._id)) {
        navigate('/');
        return;
      }
      setGroup((prev) => ({
        ...prev,
        memberCount: data.memberCount,
        members: (prev.members || []).filter((m) => String(m._id) !== String(memberUserId)),
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return <div className="mx-auto grid max-w-6xl gap-4 px-4 py-10"><Skeleton className="h-40 rounded-3xl" /><Skeleton className="h-[420px] rounded-3xl" /></div>;
  }

  if (!group) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-sm text-red-600">{error || 'Group not found.'}</p>
        <Link to="/" className="mt-3 inline-block text-sm text-indigo-600 hover:underline">
          Back to Explore
        </Link>
      </div>
    );
  }

  const isAccepted = group.myStatus === 'accepted';
  const full = group.memberCount >= group.maxMembers;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-7 md:py-8">
      <div style={{ ...getVibeStyle(group.vibeTag), borderTopColor: 'var(--vibe-color)' }} className="vibe-glow rounded-3xl border border-line border-t-2 bg-surface p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">VIBECLUB ROOM / {String(group._id).slice(-5)}</div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{group.title}</h1>
              <span className="vibe-pill rounded-full border px-3 py-1 font-mono text-[10px]">
                #{group.vibeTag}
              </span>
              <span className="rounded-full bg-accent-soft px-3 py-1 font-mono text-[10px] font-medium text-accent">
                {group.stage}
              </span>
              <span
                className={`rounded px-2 py-0.5 text-xs font-medium ${
                  group.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {group.isOpen ? 'Open' : 'Closed'}
              </span>
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">{group.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
              {group.memberCount}/{group.maxMembers} members · Created by{' '}
              {group.creatorId?.name || 'Unknown'}
              {group.creatorId?.roleBadge && <span className="rounded-full border border-line px-2 py-0.5">{group.creatorId.roleBadge}</span>}
              <div className="flex -space-x-2">
                {(group.members || []).slice(0, 6).map((member) => <Avatar key={member._id} user={member} size="sm" showOnline />)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setInviteOpen((value) => !value)}
                className="rounded-full border border-line bg-canvas px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent"
              >
                Invite / Share
              </button>
              {inviteOpen && (
                <div className="absolute right-0 top-9 z-20 w-56 rounded-xl border border-line bg-surface p-2 shadow-lg">
                  <button onClick={copyGroupLink} className="w-full rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-canvas">
                    {copied ? 'Copied!' : 'Copy Group Link'}
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Join ${group.title} on VibeClub: ${window.location.origin}/groups/${id}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-canvas"
                  >
                    Share on WhatsApp
                  </a>
                  {shareError && <p className="px-3 py-1 text-xs text-red-600">{shareError}</p>}
                </div>
              )}
            </div>
            {isAccepted && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {callCount} in call
              </span>
            )}
            {group.isCreator && (
              <button
                onClick={handleToggleOpen}
                className="rounded-full border border-line bg-canvas px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent"
              >
                {group.isOpen ? 'Close Group' : 'Reopen Group'}
              </button>
            )}
            {user && (
              <button
                onClick={() =>
                  setReportTarget({ type: 'group', id: group._id, label: group.title })
                }
                className="rounded-full border border-line px-3.5 py-2 text-xs text-muted hover:text-red-500"
              >
                Report
              </button>
            )}
          </div>
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>

      {!isAccepted ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-slate-900">Members-only room</h2>
          <p className="mt-1 text-sm text-slate-600">
            Accepting a join request unlocks live chat and video calls for this group.
          </p>
          <div className="mt-4">
            {!user ? (
              <Link
                to="/auth"
                className="inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
              >
                Sign in to request join
              </Link>
            ) : group.myStatus === 'pending' ? (
              <span className="inline-block rounded-md bg-amber-50 px-4 py-2 text-sm font-medium text-amber-700">
                Join request pending creator approval
              </span>
            ) : group.isOpen && !full ? (
              <button
                onClick={() => setJoinOpen(true)}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Request to Join
              </button>
            ) : (
              <span className="inline-block rounded-md bg-slate-100 px-4 py-2 text-sm text-slate-500">
                {full ? 'This group is full' : 'This group is closed'}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="flex flex-col rounded-3xl border border-line bg-surface shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-canvas p-1">
                <button
                  onClick={() => setActiveTab('chat')}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                    activeTab === 'chat' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  Chat
                </button>
                <button
                  onClick={() => setActiveTab('video')}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                    activeTab === 'video' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  Video ({callCount})
                </button>
                {group.isCreator && (
                  <button
                    onClick={() => {
                      setActiveTab('requests');
                      fetchRequests();
                    }}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                      activeTab === 'requests'
                        ? 'bg-accent text-accent-ink'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    Requests ({requests.length})
                  </button>
                )}
              </div>
              <span className="font-mono text-[9px] uppercase tracking-wider text-muted">
                {socketReady ? '● Live' : '◌ Connecting'}
              </span>
            </div>

            {activeTab === 'chat' && (
              <div className="flex h-[calc(100dvh-19rem)] min-h-[390px] flex-col lg:h-[560px]">
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {messages.length === 0 ? (
                    <p className="text-center text-sm text-slate-400">
                      No messages yet. Say hi to the squad!
                    </p>
                  ) : (
                    messages.map((m, index) => {
                      const mine = String(m.senderId?._id || m.senderId) === String(user._id);
                      const previous = messages[index - 1];
                      const sameSender = previous
                        && String(previous.senderId?._id || previous.senderId) === String(m.senderId?._id || m.senderId)
                        && new Date(m.createdAt) - new Date(previous.createdAt) < 5 * 60 * 1000;
                      return (
                        <div
                          key={m._id}
                          className={`group flex flex-col ${mine ? 'items-end' : 'items-start'} ${sameSender ? 'mt-1' : 'mt-4'}`}
                        >
                          {!sameSender && (
                            <div className="mb-1 flex items-center gap-2 text-[11px] text-muted">
                              {!mine && <Avatar user={m.senderId} size="xs" showOnline />}
                              <span className="font-semibold text-ink">
                                {mine ? 'You' : m.senderId?.name || 'Member'}
                              </span>
                              <time className="font-mono text-[9px]">
                                {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </time>
                              {!mine && (
                                <button
                                  onClick={() =>
                                    setReportTarget({
                                      type: 'message',
                                      id: m._id,
                                      label: m.text.slice(0, 80),
                                    })
                                  }
                                  aria-label="Report message"
                                  className="opacity-0 transition hover:text-red-500 group-hover:opacity-100"
                                >
                                  ···
                                </button>
                              )}
                            </div>
                          )}
                          <div
                            className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-5 ${
                              mine ? 'rounded-br-md bg-accent text-accent-ink' : 'rounded-bl-md bg-elevated text-ink'
                            }`}
                          >
                            {m.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {typingUsers.length > 0 && (
                  <div className="flex items-center gap-2 px-4 pb-2 text-xs text-muted">
                    {typingUsers.length === 1
                      ? `${typingUsers[0].name} is typing...`
                      : `${typingUsers.length} people typing...`}
                    <span className="typing-dots"><i /><i /><i /></span>
                  </div>
                )}
                {chatError && (
                  <div className="border-t border-red-100 bg-red-50 px-4 py-1.5 text-xs text-red-600">
                    {chatError}
                  </div>
                )}

                <form
                  onSubmit={handleSendMessage}
                  className="sticky bottom-0 flex gap-2 border-t border-line bg-surface/95 p-3 backdrop-blur"
                >
                  <input
                    type="text"
                    maxLength={2000}
                    value={chatText}
                    onChange={(e) => handleChatTyping(e.target.value)}
                    onBlur={() => {
                      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
                      socketRef.current?.emit('chat:stop-typing', { groupId: id });
                    }}
                    placeholder="Write a message..."
                    className="min-w-0 flex-1 rounded-full border border-line bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!socketReady || !chatText.trim()}
                    className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                  >
                    Send
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'video' && (
              <div className="relative overflow-hidden rounded-b-3xl bg-[#09090B] p-4 text-white sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 backdrop-blur">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-white/70">
                    Built-in WebRTC call · {callCount} in call
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/10 bg-black/40 p-1.5">
                    {callActive && (
                      <>
                        <button
                          onClick={handleToggleMic}
                          className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                            micOn
                              ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              : 'border-red-200 bg-red-50 text-red-700'
                          }`}
                        >
                          {micOn ? 'Mute Mic' : 'Unmute Mic'}
                        </button>
                        <button
                          onClick={handleToggleCam}
                          disabled={!hasVideoTrack}
                          className={`rounded-md border px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
                            camOn
                              ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              : 'border-red-200 bg-red-50 text-red-700'
                          }`}
                        >
                          {!hasVideoTrack ? 'No Camera' : camOn ? 'Camera Off' : 'Camera On'}
                        </button>
                      </>
                    )}
                    <button
                      onClick={handleToggleCall}
                      disabled={!socketReady && !callActive}
                      className={`rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50 ${
                        callActive ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      {callActive ? 'Leave Call' : 'Join Video Call'}
                    </button>
                  </div>
                </div>

                {mediaError && (
                  <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {mediaError}
                  </div>
                )}

                {callActive ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <VideoTile
                      stream={localStream}
                      name={`${user.name} (You)`}
                      vibeTag={user.vibeTag}
                      muted
                      audioEnabled={micOn}
                      videoEnabled={camOn}
                    />
                    {remotePeers.map((peer) => (
                      <VideoTile
                        key={peer.socketId}
                        stream={peer.stream}
                        name={peer.name}
                        vibeTag={peer.vibeTag}
                        audioEnabled={peer.audioEnabled}
                        videoEnabled={peer.videoEnabled}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex h-[320px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      {callCount} {callCount === 1 ? 'person' : 'people'} currently in call
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Click &ldquo;Join Video Call&rdquo; to start peer-to-peer video with mic &amp; camera controls.
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'requests' && group.isCreator && (
              <div className="space-y-3 p-4">
                {requests.length === 0 ? (
                  <p className="text-sm text-slate-500">No pending join requests.</p>
                ) : (
                  requests.map((reqItem) => (
                    <div
                      key={reqItem._id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-medium text-slate-900">
                            <Avatar user={reqItem.userId} size="sm" showOnline />
                            <span>
                            {reqItem.userId?.name || 'User'}
                            {reqItem.userId?.vibeTag && (
                              <span className="ml-2 text-xs font-normal text-indigo-600">
                                #{reqItem.userId.vibeTag}
                              </span>
                            )}
                            </span>
                          </div>
                          {reqItem.userId?.skills?.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {reqItem.userId.skills.map((s) => (
                                <span
                                  key={s}
                                  className="rounded bg-white px-2 py-0.5 text-xs text-slate-600 border border-slate-200"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="mt-2 text-sm text-slate-700">
                            &ldquo;{reqItem.introNote}&rdquo;
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleRequestDecision(reqItem._id, 'accepted')}
                            className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => handleRequestDecision(reqItem._id, 'rejected')}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <aside className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">
              Members ({group.members?.length || group.memberCount})
            </h2>
            <ul className="mt-3 space-y-2.5">
              {(group.members || []).map((m) => (
                <li
                  key={m._id}
                  className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Avatar user={m} size="sm" showOnline />
                    <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">
                      {m.name}
                      {m.isCreator && (
                        <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                          Creator
                        </span>
                      )}
                    </div>
                    {m.vibeTag && <div className="text-xs text-slate-500">#{m.vibeTag}</div>}
                    {m.skills?.length > 0 && (
                      <div className="mt-1 text-xs text-slate-500">
                        {m.skills.join(', ')}
                      </div>
                    )}
                    </div>
                  </div>
                  {!m.isCreator && (group.isCreator || String(m._id) === String(user._id)) && (
                    <button
                      onClick={() => handleRemoveMember(m._id)}
                      className="shrink-0 text-xs text-red-600 hover:underline"
                    >
                      {String(m._id) === String(user._id) ? 'Leave' : 'Remove'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </aside>
        </div>
      )}

      <JoinGroupModal
        group={joinOpen ? group : null}
        onClose={() => setJoinOpen(false)}
        onJoined={() => setGroup((prev) => ({ ...prev, myStatus: 'pending' }))}
      />
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </div>
  );
}
