import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import {
  callMediaConstraints,
  mediaPermissionMessage,
  type CallKind,
  type CallRecord,
  type CallSignal,
} from "@/lib/call-types";
import { supabase } from "@/lib/supabase";

const FINAL_STATUSES = new Set(["ended", "declined", "missed"]);
const RING_TIMEOUT_MS = 60_000;

type CallContextValue = {
  startCall: (peerId: string, peerName: string, kind: CallKind) => Promise<void>;
  busy: boolean;
};

const CallContext = createContext<CallContextValue | null>(null);

export function useCalls() {
  const value = useContext(CallContext);
  if (!value) throw new Error("useCalls must be used inside CallProvider");
  return value;
}

export function CallProvider({ myId, children }: { myId: string; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [call, setCall] = useState<CallRecord | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [peerNameHint, setPeerNameHint] = useState("Member");
  const [connectionState, setConnectionState] = useState("new");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [starting, setStarting] = useState(false);
  const callRef = useRef<CallRecord | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingSignals = useRef<CallSignal[]>([]);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const handledSignals = useRef(new Set<string>());
  const signalQueue = useRef<Promise<void>>(Promise.resolve());
  const ringTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const signalHandler = useRef<(signal: CallSignal) => void>(() => {});

  const updateCall = useCallback((next: CallRecord | null) => {
    callRef.current = next;
    setCall(next);
  }, []);

  const closeDevices = useCallback(() => {
    if (ringTimeout.current) clearTimeout(ringTimeout.current);
    ringTimeout.current = null;
    const peer = peerRef.current;
    if (peer) {
      peer.onicecandidate = null;
      peer.ontrack = null;
      peer.onconnectionstatechange = null;
      peer.close();
    }
    peerRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setConnectionState("new");
    setMuted(false);
    setCameraOff(false);
    pendingSignals.current = [];
    pendingIce.current = [];
  }, []);

  const finish = useCallback(
    async (status: "ended" | "declined" | "missed") => {
      const current = callRef.current;
      if (!current) return;
      updateCall(null);
      closeDevices();
      const { error } = await supabase.rpc("finish_call", {
        _call_id: current.id,
        _status: status,
      });
      if (error) console.error("Could not update call status", error.message);
      void queryClient.invalidateQueries({ queryKey: ["call-access"] });
    },
    [closeDevices, queryClient, updateCall],
  );

  const sendSignal = useCallback(
    async (
      current: CallRecord,
      signalType: CallSignal["signal_type"],
      payload: CallSignal["payload"],
    ) => {
      const recipientId = current.caller_id === myId ? current.receiver_id : current.caller_id;
      const { error } = await supabase.from("call_signals").insert({
        call_id: current.id,
        sender_id: myId,
        recipient_id: recipientId,
        signal_type: signalType,
        payload,
      });
      if (error) throw new Error(error.message);
    },
    [myId],
  );

  const flushIce = useCallback(async () => {
    const peer = peerRef.current;
    if (!peer?.remoteDescription) return;
    const waiting = pendingIce.current.splice(0);
    for (const candidate of waiting) await peer.addIceCandidate(candidate);
  }, []);

  const handleSignal = useCallback(
    async (signal: CallSignal) => {
      const current = callRef.current;
      if (!current || signal.call_id !== current.id || signal.sender_id === myId) return;
      if (handledSignals.current.has(signal.id)) return;
      const peer = peerRef.current;
      if (!peer) {
        pendingSignals.current.push(signal);
        return;
      }
      handledSignals.current.add(signal.id);
      if (signal.signal_type === "ice") {
        const candidate = signal.payload as RTCIceCandidateInit;
        if (peer.remoteDescription) await peer.addIceCandidate(candidate);
        else pendingIce.current.push(candidate);
        return;
      }
      const description = signal.payload as RTCSessionDescriptionInit;
      await peer.setRemoteDescription(description);
      await flushIce();
      if (signal.signal_type === "offer") {
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        await sendSignal(current, "answer", {
          type: answer.type,
          sdp: answer.sdp ?? "",
        });
      }
    },
    [flushIce, myId, sendSignal],
  );

  const queueSignal = useCallback(
    (signal: CallSignal) => {
      signalQueue.current = signalQueue.current
        .then(() => handleSignal(signal))
        .catch((error: unknown) => {
          console.error("Call connection signal failed", error);
          toast.error("The call connection failed. Please hang up and try again.");
        });
      return signalQueue.current;
    },
    [handleSignal],
  );
  signalHandler.current = queueSignal;

  const setupPeer = useCallback(
    (current: CallRecord, stream: MediaStream) => {
      const peer = new RTCPeerConnection({
        iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }],
      });
      peerRef.current = peer;
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));
      peer.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(current, "ice", event.candidate.toJSON()).catch((error: unknown) => {
            console.error("Could not send call connection candidate", error);
          });
        }
      };
      peer.ontrack = (event) => {
        const incoming = event.streams[0];
        if (incoming) setRemoteStream(incoming);
        else {
          const combined = new MediaStream();
          combined.addTrack(event.track);
          setRemoteStream(combined);
        }
      };
      peer.onconnectionstatechange = () => {
        setConnectionState(peer.connectionState);
        if (peer.connectionState === "failed") {
          toast.error("The call could not connect. Check both internet connections and try again.");
        }
      };
      return peer;
    },
    [sendSignal],
  );

  const openMedia = useCallback(async (kind: CallKind) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "Calls need a secure HTTPS connection and a browser with camera and microphone support.",
      );
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia(callMediaConstraints(kind));
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch (error) {
      throw new Error(mediaPermissionMessage(error, kind));
    }
  }, []);

  const drainSignals = useCallback(
    async (callId: string) => {
      const { data, error } = await supabase
        .from("call_signals")
        .select("id,call_id,sender_id,recipient_id,signal_type,payload,created_at")
        .eq("call_id", callId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      const stored = (data ?? []) as CallSignal[];
      const pending = pendingSignals.current.splice(0);
      for (const signal of [...stored, ...pending]) await queueSignal(signal);
    },
    [queueSignal],
  );

  const startCall = useCallback(
    async (peerId: string, peerName: string, kind: CallKind) => {
      if (callRef.current || starting) {
        toast.error("Finish your current call before starting another one.");
        return;
      }
      setStarting(true);
      let created: CallRecord | null = null;
      try {
        const stream = await openMedia(kind);
        const { data, error } = await supabase.rpc("start_call", {
          _receiver_id: peerId,
          _kind: kind,
        });
        if (error) throw new Error(error.message);
        created = data as CallRecord;
        const callId = created.id;
        setPeerNameHint(peerName || "Member");
        updateCall(created);
        const peer = setupPeer(created, stream);
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        await sendSignal(created, "offer", { type: offer.type, sdp: offer.sdp ?? "" });
        await drainSignals(callId);
        ringTimeout.current = setTimeout(() => {
          if (callRef.current?.id === callId && callRef.current.status === "ringing") {
            void finish("missed");
          }
        }, RING_TIMEOUT_MS);
      } catch (error) {
        if (created) {
          await supabase.rpc("finish_call", { _call_id: created.id, _status: "ended" });
        }
        updateCall(null);
        closeDevices();
        toast.error(error instanceof Error ? error.message : "Could not start the call.");
      } finally {
        setStarting(false);
      }
    },
    [closeDevices, drainSignals, finish, openMedia, sendSignal, setupPeer, starting, updateCall],
  );

  const accept = useCallback(async () => {
    const current = callRef.current;
    if (!current || current.receiver_id !== myId || current.status !== "ringing") return;
    setStarting(true);
    try {
      // Permission is obtained before answering so declining camera/mic access never spends a credit.
      const stream = await openMedia(current.kind);
      const { data, error } = await supabase.rpc("accept_call", { _call_id: current.id });
      if (error) throw new Error(error.message);
      const answered = data as CallRecord;
      updateCall(answered);
      setupPeer(answered, stream);
      await drainSignals(answered.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not answer the call.");
      await finish("ended");
    } finally {
      setStarting(false);
    }
  }, [drainSignals, finish, myId, openMedia, setupPeer, updateCall]);

  useEffect(() => {
    const channel = supabase
      .channel(`member-calls-${myId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "calls" }, (payload) => {
        const next = payload.new as CallRecord;
        if (!next.id || (next.caller_id !== myId && next.receiver_id !== myId)) return;
        const current = callRef.current;
        if (!current) {
          if (
            payload.eventType === "INSERT" &&
            next.receiver_id === myId &&
            next.status === "ringing"
          ) {
            setPeerNameHint("Member");
            updateCall(next);
          }
          return;
        }
        if (next.id !== current.id) {
          if (payload.eventType === "INSERT" && next.receiver_id === myId) {
            void supabase.rpc("finish_call", { _call_id: next.id, _status: "missed" });
          }
          return;
        }
        if (FINAL_STATUSES.has(next.status)) {
          if (next.status === "declined")
            toast.message("The call was declined. Your call credit is still available.");
          if (next.status === "missed")
            toast.message("The call was not answered. Your call credit is still available.");
          updateCall(null);
          closeDevices();
          void queryClient.invalidateQueries({ queryKey: ["call-access"] });
          return;
        }
        updateCall(next);
        if (next.status === "active" && ringTimeout.current) {
          clearTimeout(ringTimeout.current);
          ringTimeout.current = null;
        }
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "call_signals" },
        (payload) => {
          signalHandler.current(payload.new as CallSignal);
        },
      )
      .subscribe();
    // Recover a recent invitation after a reconnect; old invitations are ignored.
    void supabase
      .from("calls")
      .select("id,caller_id,receiver_id,kind,status,unlock_id,created_at,answered_at,ended_at")
      .eq("receiver_id", myId)
      .eq("status", "ringing")
      .gt("created_at", new Date(Date.now() - RING_TIMEOUT_MS).toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data, error }) => {
        if (error) {
          console.error("Could not check incoming calls", error.message);
          return;
        }
        const incoming = data?.[0] as CallRecord | undefined;
        if (incoming && !callRef.current) {
          setPeerNameHint("Member");
          updateCall(incoming);
        }
      });
    return () => {
      void supabase.removeChannel(channel);
      closeDevices();
      callRef.current = null;
    };
  }, [closeDevices, myId, queryClient, updateCall]);

  const peerId = call ? (call.caller_id === myId ? call.receiver_id : call.caller_id) : "";
  const peer = useQuery({
    queryKey: ["call-peer", peerId],
    enabled: Boolean(peerId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("name,avatar_url")
        .eq("id", peerId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data as { name: string; avatar_url: string | null } | null;
    },
  });
  const peerName = peer.data?.name || peerNameHint;

  function toggleMute() {
    const next = !muted;
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  }

  function toggleCamera() {
    const next = !cameraOff;
    localStreamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !next;
    });
    setCameraOff(next);
  }

  return (
    <CallContext.Provider value={{ startCall, busy: starting || Boolean(call) }}>
      {children}
      {call ? (
        <CallOverlay
          call={call}
          myId={myId}
          peerName={peerName}
          peerAvatar={peer.data?.avatar_url ?? null}
          localStream={localStream}
          remoteStream={remoteStream}
          connectionState={connectionState}
          busy={starting}
          muted={muted}
          cameraOff={cameraOff}
          onAccept={() => void accept()}
          onDecline={() => void finish("declined")}
          onEnd={() => void finish("ended")}
          onMute={toggleMute}
          onCamera={toggleCamera}
        />
      ) : null}
    </CallContext.Provider>
  );
}

type OverlayProps = {
  call: CallRecord;
  myId: string;
  peerName: string;
  peerAvatar: string | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  connectionState: string;
  busy: boolean;
  muted: boolean;
  cameraOff: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onEnd: () => void;
  onMute: () => void;
  onCamera: () => void;
};

function CallOverlay(props: OverlayProps) {
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const remoteAudio = useRef<HTMLAudioElement>(null);
  const incoming = props.call.receiver_id === props.myId && props.call.status === "ringing";
  const isVideo = props.call.kind === "video";

  useEffect(() => {
    if (localVideo.current) localVideo.current.srcObject = props.localStream;
  }, [props.localStream]);
  useEffect(() => {
    if (remoteVideo.current) remoteVideo.current.srcObject = props.remoteStream;
    if (remoteAudio.current) remoteAudio.current.srcObject = props.remoteStream;
  }, [props.remoteStream]);

  const status = incoming
    ? `Incoming ${isVideo ? "video" : "voice"} call`
    : props.call.status === "ringing"
      ? "Ringing…"
      : props.connectionState === "connected"
        ? "Connected"
        : "Connecting…";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${isVideo ? "Video" : "Voice"} call with ${props.peerName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-wine/95 p-4 text-wine-foreground"
    >
      <audio ref={remoteAudio} autoPlay className="hidden" />
      {incoming ? (
        <div className="w-full max-w-sm rounded-3xl bg-card p-8 text-center text-card-foreground shadow-elegant">
          <Avatar
            url={props.peerAvatar}
            name={props.peerName}
            className="mx-auto size-24 rounded-full text-3xl"
          />
          <h2 className="mt-5 text-3xl font-semibold">{props.peerName}</h2>
          <p className="mt-2 text-muted-foreground">{status}</p>
          <div className="mt-8 flex justify-center gap-4">
            <Button variant="destructive" size="lg" disabled={props.busy} onClick={props.onDecline}>
              <PhoneOff aria-hidden="true" /> Decline
            </Button>
            <Button size="lg" disabled={props.busy} onClick={props.onAccept}>
              {isVideo ? <Video aria-hidden="true" /> : <Phone aria-hidden="true" />}
              {props.busy ? "Opening…" : "Accept"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex h-full w-full max-w-5xl flex-col items-center justify-center gap-5">
          <div className="text-center">
            <h2 className="text-2xl font-semibold">{props.peerName}</h2>
            <p className="mt-1 text-sm text-wine-foreground/80" role="status">
              {status}
            </p>
          </div>
          {isVideo ? (
            <div className="relative min-h-0 w-full flex-1 overflow-hidden rounded-3xl bg-wine shadow-elegant">
              {props.remoteStream ? (
                <video
                  ref={remoteVideo}
                  autoPlay
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-72 items-center justify-center">
                  <Avatar
                    url={props.peerAvatar}
                    name={props.peerName}
                    className="size-28 rounded-full text-4xl"
                  />
                </div>
              )}
              <video
                ref={localVideo}
                autoPlay
                playsInline
                muted
                aria-label="Your camera preview"
                className="absolute right-4 bottom-4 h-32 w-24 rounded-2xl border border-wine-foreground/30 bg-wine object-cover sm:h-40 sm:w-32"
              />
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center">
              <Avatar
                url={props.peerAvatar}
                name={props.peerName}
                className="size-36 rounded-full text-5xl"
              />
            </div>
          )}
          <div className="flex items-center gap-3 pb-2">
            <Button
              variant="secondary"
              size="icon"
              onClick={props.onMute}
              aria-label={props.muted ? "Unmute microphone" : "Mute microphone"}
            >
              {props.muted ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
            </Button>
            {isVideo ? (
              <Button
                variant="secondary"
                size="icon"
                onClick={props.onCamera}
                aria-label={props.cameraOff ? "Turn camera on" : "Turn camera off"}
              >
                {props.cameraOff ? <VideoOff aria-hidden="true" /> : <Video aria-hidden="true" />}
              </Button>
            ) : null}
            <Button variant="destructive" size="lg" onClick={props.onEnd}>
              <PhoneOff aria-hidden="true" /> End call
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
