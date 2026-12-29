import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, Check, Copy, Flag, MessageCircle, Mic, MicOff, MonitorUp, Maximize2, Palette, PhoneOff, Radio, Send, Share2, Smile, Users, Video, VideoOff, X } from 'lucide-react';
import { StickerArt, STICKERS } from '../components/Stickers';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import { Skeleton } from '../components/ui';
import { useToast } from '../components/Toast';
import GroupArtwork from '../components/GroupArtwork';
import RoomAppearance from '../components/RoomAppearance';
import { roomArtUrl } from '../lib/roomAppearance';
import { mediaConstraints } from '../lib/mediaPreferences';

const RTC_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

function getVideoSender(peerConnection) {
  return peerConnection.getSenders().find((sender) => sender.track?.kind === 'video')
    || peerConnection.getTransceivers().find((transceiver) => transceiver.receiver.track?.kind === 'video')?.sender;
}

function VideoTile({ stream, name, vibeTag, muted = false, audioEnabled = true, videoEnabled = true }) {
  const videoRef = useRef(null);
  const tileRef = useRef(null);
  const initials = String(name || 'Member').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const showVideo = videoEnabled && Boolean(stream);
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream || null;
  }, [stream]);
  return (
    <div ref={tileRef} className="video-portrait">
      {!showVideo && <div className="video-placeholder"><span>{initials}</span></div>}
      <video ref={videoRef} autoPlay playsInline muted={muted} className={showVideo ? 'video-portrait-feed' : 'video-portrait-feed invisible'} />
      <div className="video-caption">
        <div className="min-w-0"><p className="truncate font-semibold">{name}</p><p className="truncate text-xs text-white/70">{vibeTag ? '#' + vibeTag : 'In the room'}</p></div>
        {!audioEnabled && <MicOff size={16} />}
      </div>
      <button type="button" className="video-expand" aria-label={'Expand video of ' + name} onClick={() => {
        if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
        else tileRef.current?.requestFullscreen?.().catch(() => {});
      }}><Maximize2 size={16} /></button>
    </div>
  );
}

function MemberRoster({ group, user, onRemove }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">Room members</h2>
        <span className="font-mono text-xs text-muted">{String(group.members?.length || group.memberCount).padStart(2, '0')}/{String(group.maxMembers).padStart(2, '0')}</span>
      </div>
      <ul className="mt-4 space-y-3">
        {(group.members || []).map((member) => (
          <li key={member._id} className="flex items-start justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
            <div className="flex min-w-0 items-start gap-3">
              <Avatar user={member} size="sm" showOnline />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  {member.name}
                  {member.isCreator && <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">Host</span>}
                </p>
                {member.roleBadge && <p className="mt-0.5 truncate text-xs text-muted">{member.roleBadge}</p>}
                {member.skills?.length > 0 && <p className="mt-1 truncate text-xs text-muted">{member.skills.join(', ')}</p>}
              </div>
            </div>
            {!member.isCreator && (group.isCreator || String(member._id) === String(user?._id)) && (
              <button onClick={() => onRemove(member._id)} className="shrink-0 rounded-full px-3 py-1.5 text-xs font-medium text-muted hover:bg-canvas hover:text-ink">
                {String(member._id) === String(user?._id) ? 'Leave' : 'Remove'}
              </button>
            )}
          </li>
        ))}
        {!group.members?.length && <li className="text-sm text-muted">Member details are unavailable.</li>}
      </ul>
    </section>
  );
}

export default function GroupRoomPage() {
  const { id } = useParams();
  const { user, setUser, socket, socketConnected } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();

  const [group, setGroup] = useState(null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');
  const [showStickerTray, setShowStickerTray] = useState(false);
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
  const [screenSharing, setScreenSharing] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [remotePeers, setRemotePeers] = useState([]);
  const [mediaError, setMediaError] = useState('');

  const [requests, setRequests] = useState([]);
  const [activeTab, setActiveTab] = useState('stage');
  const [joinOpen, setJoinOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const isSaved = Boolean(user?.savedGroups?.some((savedId) => String(savedId?._id || savedId) === String(id)));

  const socketRef = useRef(null);
  const chatEndRef = useRef(null);
  const typingTimerRef = useRef(null);
  const lastTypingAtRef = useRef(0);
  const remoteTypingTimersRef = useRef(new Map());
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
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
      if (screenStreamRef.current) {
        for (const track of screenStreamRef.current.getTracks()) {
          track.stop();
        }
        screenStreamRef.current = null;
      }
      setLocalStream(null);
      setRemotePeers([]);
      setMicOn(true);
      setCamOn(true);
      setHasVideoTrack(true);
      setScreenSharing(false);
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
        const sharedVideoTrack = screenStreamRef.current?.getVideoTracks()[0];
        for (const track of localStreamRef.current.getTracks()) {
          if (track.kind === 'video' && sharedVideoTrack) continue;
          pc.addTrack(track, localStreamRef.current);
        }
        if (sharedVideoTrack) pc.addTrack(sharedVideoTrack, localStreamRef.current);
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
        stream = await navigator.mediaDevices.getUserMedia(mediaConstraints(true));
      } catch {
        stream = await navigator.mediaDevices.getUserMedia(mediaConstraints(false));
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
      videoEnabled: screenSharing || camOn,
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
      videoEnabled: screenSharing || next,
    });
  }

  async function stopScreenShare() {
    const stream = screenStreamRef.current;
    if (!stream) return;
    screenStreamRef.current = null;
    const cameraTrack = localStreamRef.current?.getVideoTracks()[0] || null;
    try {
      for (const peerConnection of peersRef.current.values()) {
        const sender = getVideoSender(peerConnection);
        if (sender) await sender.replaceTrack(cameraTrack);
      }
    } catch (err) {
      setMediaError(err.message || 'Could not restore the camera video track.');
    } finally {
      stream.getTracks().forEach((track) => track.stop());
      setLocalStream(localStreamRef.current);
      setScreenSharing(false);
      socketRef.current?.emit('call:media-state', {
        groupId: id,
        audioEnabled: micOn,
        videoEnabled: Boolean(cameraTrack && camOn),
      });
    }
  }

  async function handleToggleScreenShare() {
    if (!callActive) return;
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError('Screen sharing is not available in this browser.');
      return;
    }
    setMediaError('');
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = stream.getVideoTracks()[0];
      if (!track) {
        stream.getTracks().forEach((mediaTrack) => mediaTrack.stop());
        setMediaError('No screen was selected to share.');
        return;
      }
      screenStreamRef.current = stream;
      for (const [peerSocketId, peerConnection] of peersRef.current.entries()) {
        const sender = getVideoSender(peerConnection);
        if (sender) {
          await sender.replaceTrack(track);
        } else {
          peerConnection.addTrack(track, localStreamRef.current);
          const offer = await peerConnection.createOffer();
          await peerConnection.setLocalDescription(offer);
          socketRef.current?.emit('webrtc:offer', {
            groupId: id,
            to: peerSocketId,
            sdp: offer,
          });
        }
      }
      setLocalStream(new MediaStream([
        ...(localStreamRef.current?.getAudioTracks() || []),
        track,
      ]));
      setScreenSharing(true);
      track.onended = () => { void stopScreenShare(); };
      socketRef.current?.emit('call:media-state', {
        groupId: id,
        audioEnabled: micOn,
        videoEnabled: true,
      });
    } catch (err) {
      await stopScreenShare();
      setMediaError(err.name === 'NotAllowedError' ? 'Screen sharing was canceled.' : err.message || 'Could not start screen sharing.');
    }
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

  async function handleToggleSaved() {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const data = await apiFetch(`/api/users/me/save-group/${id}`, { method: 'POST' });
      setUser((current) => ({ ...current, ...data }));
      showToast(isSaved ? 'Group removed from saved.' : 'Group saved.');
    } catch (err) {
      setError(err.message || 'Could not update saved groups.');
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
        navigate('/explore');
        return true;
      }
      setGroup((prev) => ({
        ...prev,
        memberCount: data.memberCount,
        members: (prev.members || []).filter((m) => String(m._id) !== String(memberUserId)),
      }));
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  function requestRemoveMember(memberUserId) {
    const member = group?.members?.find((item) => String(item._id) === String(memberUserId));
    setRemoveTarget({
      id: memberUserId,
      name: member?.name || 'this member',
      isSelf: String(memberUserId) === String(user?._id),
    });
  }

  async function confirmRemoveMember() {
    if (!removeTarget) return;
    setRemoveBusy(true);
    const succeeded = await handleRemoveMember(removeTarget.id);
    if (succeeded && !removeTarget.isSelf) showToast('Member removed from the room.');
    setRemoveTarget(null);
    setRemoveBusy(false);
  }

  if (loading) {
    return <div className="mx-auto grid max-w-6xl gap-4 px-4 py-10"><Skeleton className="h-40 rounded-3xl" /><Skeleton className="h-[420px] rounded-3xl" /></div>;
  }

  if (!group) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-sm text-danger">{error || 'Group not found.'}</p>
        <Link to="/explore" className="mt-3 inline-block text-sm text-accent hover:underline">
          Back to Explore
        </Link>
      </div>
    );
  }

  const isAccepted = group.myStatus === 'accepted';
  const memberCount = Number(group.memberCount) || 0;
  const full = memberCount >= group.maxMembers;
  const roomAvatar = { name: group.title, avatarColor: '#5146E5' };

  return (
    <div className="mx-auto max-w-[1160px] px-3 py-4 sm:px-6 md:py-8">
      <div className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-card">
        <div className="relative">
          <GroupArtwork group={group} className="h-36 sm:h-52" />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 sm:p-4">
            <Link to="/explore" aria-label="Back to Explore" title="Back to Explore" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-ink transition-colors hover:bg-[#F8F9FA]"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
            <span className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-ink">
              {group.vibeTag || 'Builder room'}
            </span>
          </div>
          <span className="absolute bottom-4 left-4 text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--art-ink)', opacity: 0.78 }}>{group.stage || 'Building'}</span>
        </div>
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap items-start gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                {roomArtUrl(group, 'logo') && <img src={roomArtUrl(group, 'logo')} alt="Room logo" className="h-11 w-11 rounded-xl object-cover" />}
                <h1 className="break-words text-[26px] font-bold leading-tight tracking-[-0.045em] text-ink sm:text-3xl">{group.title}</h1>
                <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-semibold ${group.isOpen && !full ? 'bg-success/12 text-success' : 'bg-canvas text-muted'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${group.isOpen && !full ? 'bg-active' : 'bg-subtle'}`} />{full ? 'Full' : group.isOpen ? 'Open' : 'Closed'}
                </span>
              </div>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{group.description}</p>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1">
            {group.isCreator && <Link to={'/rooms/' + id + '/edit'} className="upload-control">Edit room</Link>}
            {group.isCreator && <button type="button" onClick={() => setAppearanceOpen(true)} title="Customize room" aria-label="Customize room" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-canvas hover:text-accent"><Palette size={18} /></button>}
            {user && (
              <button type="button" onClick={handleToggleSaved} aria-label={isSaved ? 'Remove group from saved' : 'Save group'} title={isSaved ? 'Remove from saved' : 'Save group'} aria-pressed={isSaved} className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-canvas ${isSaved ? 'text-accent' : 'text-muted hover:text-ink'}`}>
                <Bookmark size={17} fill={isSaved ? 'currentColor' : 'none'} strokeWidth={1.75} />
              </button>
            )}
            <div className="relative">
              <button type="button" aria-label="Share or invite" title="Share or invite" aria-expanded={inviteOpen} onClick={() => setInviteOpen((value) => !value)} className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-canvas hover:text-accent"><Share2 size={18} strokeWidth={1.75} /></button>
              {inviteOpen && (
                <div className="absolute right-0 top-11 z-20 w-56 rounded-2xl border border-line bg-surface p-2 shadow-popover">
                  <button onClick={copyGroupLink} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-ink hover:bg-canvas">{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? 'Copied!' : 'Copy Group Link'}</button>
                  <a href={`https://wa.me/?text=${encodeURIComponent(`Join ${group.title} on VibeClub: ${window.location.origin}/groups/${id}`)}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-ink hover:bg-canvas"><Share2 size={17} />Share on WhatsApp</a>
                  {shareError && <p className="px-3 py-1 text-xs text-danger">{shareError}</p>}
                </div>
              )}
            </div>
            {group.isCreator && <button onClick={handleToggleOpen} className="rounded-xl border border-line px-3 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas">{group.isOpen ? 'Close room' : 'Reopen room'}</button>}
            {user && <button onClick={() => setReportTarget({ type: 'group', id: group._id, label: group.title })} aria-label="Report group" title="Report group" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-canvas hover:text-danger"><Flag size={16} strokeWidth={1.75} /></button>}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar user={group.creatorId} size="sm" showOnline />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink">{group.creatorId?.name || 'Community host'}</p>
                <p className="mt-0.5 truncate text-[10px] text-muted">{group.creatorId?.roleBadge || 'Builder'} · room host</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-medium text-ink">{String(memberCount).padStart(2, '0')} / {String(group.maxMembers).padStart(2, '0')} members</span>
              <div className="flex -space-x-2">
                {(group.members || []).slice(0, 5).map((member) => <Avatar key={member._id} user={member} size="sm" showOnline />)}
                {memberCount > 5 && <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-canvas text-[10px] font-bold text-muted">+{memberCount - 5}</span>}
              </div>
            </div>
          </div>
        </div>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </div>

      {!isAccepted ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface px-6 py-10 text-center shadow-card sm:px-8">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent"><Users size={19} strokeWidth={1.75} /></div>
          <h2 className="mt-4 text-base font-semibold text-ink">Join the room to take part</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted">
            Accepting a join request unlocks live chat and video calls for this group.
          </p>
          <div className="mt-4">
            {!user ? (
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
              >
                Sign in to continue
              </Link>
            ) : group.myStatus === 'pending' ? (
              <span className="inline-block rounded-xl bg-warning/12 px-4 py-2.5 text-sm font-medium text-warning">
                Join request pending creator approval
              </span>
            ) : group.isOpen && !full ? (
              <button
                onClick={() => setJoinOpen(true)}
                className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
              >
                Request to Join
              </button>
            ) : (
              <span className="inline-block rounded-xl bg-canvas px-4 py-2.5 text-sm text-muted">
                {full ? 'This group is full' : 'This group is closed'}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card ${['members', 'stage'].includes(activeTab) ? 'lg:col-span-3' : 'lg:col-span-2'}`}>
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-canvas p-1">
                <button
                  onClick={() => setActiveTab('chat')}
                  className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold ${
                    activeTab === 'chat' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5"><MessageCircle size={15} />Chat</span>
                </button>
                <button
                  onClick={() => setActiveTab('stage')}
                  className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold ${
                    activeTab === 'stage' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5"><Radio size={15} />Stage ({callCount})</span>
                </button>
                <button
                  onClick={() => setActiveTab('members')}
                  className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold ${
                    activeTab === 'members' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5"><Users size={15} />Members</span>
                </button>
                {group.isCreator && (
                  <button
                    onClick={() => {
                      setActiveTab('requests');
                      fetchRequests();
                    }}
                    className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold ${
                      activeTab === 'requests'
                        ? 'bg-accent text-accent-ink'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                  <span className="inline-flex items-center gap-1.5"><Check size={15} />Requests ({requests.length})</span>
                  </button>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-muted">
                <span className={`h-2 w-2 rounded-full ${socketReady ? 'bg-active' : 'bg-warning'}`} />{socketReady ? 'Live' : 'Connecting'}
              </span>
            </div>

            {activeTab === 'chat' && (
              <div className="flex h-[calc(100dvh-19rem)] min-h-[390px] flex-col lg:h-[560px]">
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {messages.length === 0 ? (
                    <p className="text-center text-sm text-muted">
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
                                  className="opacity-0 transition hover:text-danger group-hover:opacity-100"
                                >
                                  <Flag size={14} />
                                </button>
                              )}
                            </div>
                          )}
                          <div
                            className={`max-w-[88%] break-words rounded-2xl px-4 py-2.5 text-sm leading-5 ${
                              mine ? 'chat-bubble-mine rounded-br-md' : 'chat-bubble-other rounded-bl-md'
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
                  <div className="border-t border-danger/30 bg-danger-soft px-4 py-1.5 text-xs text-danger">
                    {chatError}
                  </div>
                )}

                {showStickerTray && (
                  <div className="flex gap-2 overflow-x-auto border-t border-line bg-surface px-3 pb-1 pt-3 no-scrollbar" aria-label="Sticker tray">
                    {STICKERS.slice(0, 12).map((s) => (
                      <button
                        key={s.id} type="button"
                        onClick={() => setChatText((c) => `${c}${c && !c.endsWith(' ') ? ' ' : ''}${s.emoji} ${s.label}`.slice(0, 2000))}
                        className="flex shrink-0 flex-col items-center gap-1 rounded-2xl border-2 border-line bg-surface p-2 transition-all hover:-translate-y-0.5 hover:border-accent active:scale-95"
                        aria-label={`Add sticker ${s.label}`}
                      >
                        <StickerArt sticker={s} size={32} />
                        <span className="whitespace-nowrap font-display text-[10px] font-medium text-ink">{s.label}</span>
                      </button>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={handleSendMessage}
                  className="sticky bottom-0 flex gap-2 border-t border-line bg-surface p-3"
                >
                  <button
                    type="button" onClick={() => setShowStickerTray((v) => !v)} aria-pressed={showStickerTray}
                    aria-label="Toggle sticker tray" title="Stickers"
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-all hover:-translate-y-0.5 active:scale-95 ${showStickerTray ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:text-ink'}`}
                  >
                    <Smile size={19} />
                  </button>
                  <textarea
                    rows={1}
                    maxLength={2000}
                    value={chatText}
                    onChange={(event) => {
                      handleChatTyping(event.target.value);
                      event.currentTarget.style.height = 'auto';
                      event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 120)}px`;
                    }}
                    onBlur={() => {
                      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
                      socketRef.current?.emit('chat:stop-typing', { groupId: id });
                    }}
                    placeholder="Message the room"
                    className="min-h-11 min-w-0 flex-1 resize-none rounded-2xl border border-line bg-canvas px-4 py-3 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!socketReady || !chatText.trim()}
                    className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                  >
                    <span className="inline-flex items-center gap-1.5"><Send size={15} />Send</span>
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'stage' && (
              <div className="relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-b-2xl bg-[#09090B] p-4 text-white sm:p-7">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold">The voice room</p>
                    <p className="mt-1 text-xs text-white/55">A little face time goes a long way.</p>
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/75"><span className="pulse-dot h-2 w-2 rounded-full bg-active" />{callCount} in the room</span>
                </div>
                {mediaError && <p className="mb-4 rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-200">{mediaError}</p>}
                {callActive ? (
                  <div className="video-grid">
                    <VideoTile stream={localStream} name={`${user.name} (You)`} vibeTag={user.vibeTag} muted audioEnabled={micOn} videoEnabled={screenSharing || camOn} />
                    {remotePeers.map((peer) => <VideoTile key={peer.socketId} stream={peer.stream} name={peer.name} vibeTag={peer.vibeTag} audioEnabled={peer.audioEnabled} videoEnabled={peer.videoEnabled} />)}
                  </div>
                ) : (
                  <div className="flex min-h-[280px] flex-col items-center justify-center text-center">
                    <Avatar user={roomAvatar} size="xl" showRing />
                    <p className="mt-4 text-sm font-semibold text-white">{callCount ? `${callCount} ${callCount === 1 ? 'person is' : 'people are'} already here` : 'Come say hello'}</p>
                    <p className="mt-1 max-w-xs text-xs leading-5 text-white/55">Join the live room for a friendly conversation with your group.</p>
                  </div>
                )}
                <div className="mx-auto mt-6 flex w-fit items-center justify-center gap-2 rounded-full bg-[#23262E] p-2">
                  {callActive && (
                    <>
                      <button onClick={handleToggleMic} aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'} className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${micOn ? 'bg-white/10 hover:bg-white/20' : 'bg-danger-strong text-white'}`}>{micOn ? <Mic size={19} /> : <MicOff size={19} />}</button>
                      <button onClick={handleToggleCam} disabled={!hasVideoTrack} aria-label={camOn ? 'Turn camera off' : 'Turn camera on'} className={`inline-flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-40 ${camOn ? 'bg-white/10 hover:bg-white/20' : 'bg-danger-strong text-white'}`}>{camOn ? <Video size={19} /> : <VideoOff size={19} />}</button>
                      <button onClick={handleToggleScreenShare} aria-label={screenSharing ? 'Stop sharing screen' : 'Share screen'} title={screenSharing ? 'Stop sharing screen' : 'Share screen'} aria-pressed={screenSharing} className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${screenSharing ? 'bg-white text-[#09090B]' : 'bg-white/10 hover:bg-white/20'}`}><MonitorUp size={18} strokeWidth={1.75} /></button>
                    </>
                  )}
                  <button onClick={handleToggleCall} disabled={!socketReady && !callActive} className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white disabled:opacity-50 ${callActive ? 'bg-rose-500 hover:bg-rose-600' : 'bg-accent hover:bg-accent-hover'}`}>
                    {callActive ? <><PhoneOff size={17} />Leave Call</> : <><Video size={17} />Join Call</>}
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'requests' && group.isCreator && (
              <div className="space-y-3 p-4">
                {requests.length === 0 ? (
                  <p className="text-sm text-muted">No pending join requests.</p>
                ) : (
                  requests.map((reqItem) => (
                    <div key={reqItem._id} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-medium text-ink">
                            <Avatar user={reqItem.userId} size="sm" showOnline />
                            <span>{reqItem.userId?.name || 'User'}</span>
                          </div>
                          <span className="ml-10 mt-1 inline-block border-b-2 border-accent pb-0.5 text-[10px] font-semibold text-muted">{reqItem.userId?.roleBadge || 'Builder'} ⇄ {reqItem.userId?.vibeTag || 'Open to build'}</span>
                          {reqItem.userId?.skills?.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {reqItem.userId.skills.map((s) => (
                                <span
                                  key={s}
                                  className="rounded-full border border-line bg-canvas px-2.5 py-1 text-[10px] text-muted"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="mt-3 text-sm italic text-muted">
                            &ldquo;{reqItem.introNote}&rdquo;
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleRequestDecision(reqItem._id, 'accepted')}
                            className="rounded-full bg-success px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                          >
                            <span className="inline-flex items-center gap-1"><Check size={14} />Accept</span>
                          </button>
                          <button
                            onClick={() => handleRequestDecision(reqItem._id, 'rejected')}
                            className="rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-muted hover:bg-canvas"
                          >
                            <span className="inline-flex items-center gap-1"><X size={14} />Reject</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
            {activeTab === 'members' && (
              <div className="p-4 sm:p-6">
                <MemberRoster group={group} user={user} onRemove={requestRemoveMember} />
              </div>
            )}
          </div>

          {!['members', 'stage'].includes(activeTab) && <MemberRoster group={group} user={user} onRemove={requestRemoveMember} />}
        </div>
      )}

      <JoinGroupModal
        group={joinOpen ? group : null}
        onClose={() => setJoinOpen(false)}
        onJoined={() => setGroup((prev) => ({ ...prev, myStatus: 'pending' }))}
      />
      {appearanceOpen && <RoomAppearance group={group} onClose={() => setAppearanceOpen(false)} onSaved={(appearance) => { setGroup((current) => ({ ...current, ...appearance })); showToast('Room appearance saved.'); }} />}
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={removeTarget?.isSelf ? 'Leave this room?' : 'Remove this member?'}
        description={removeTarget?.isSelf
          ? 'You will lose access to this room’s chat and live stage.'
          : `${removeTarget?.name} will lose access to this room.`}
        confirmLabel={removeTarget?.isSelf ? 'Leave room' : 'Remove member'}
        destructive
        busy={removeBusy}
        onConfirm={confirmRemoveMember}
        onClose={() => setRemoveTarget(null)}
      />
    </div>
  );
}
