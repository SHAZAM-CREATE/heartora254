export type CallKind = "audio" | "video";
export type CallStatus = "ringing" | "active" | "ended" | "declined" | "missed";

export type CallRecord = {
  id: string;
  caller_id: string;
  receiver_id: string;
  kind: CallKind;
  status: CallStatus;
  unlock_id: string | null;
  created_at: string;
  answered_at: string | null;
  ended_at: string | null;
};

export type CallSignal = {
  id: string;
  call_id: string;
  sender_id: string;
  recipient_id: string;
  signal_type: "offer" | "answer" | "ice";
  payload: RTCSessionDescriptionInit | RTCIceCandidateInit;
  created_at: string;
};

export function callPaymentKind(kind: CallKind) {
  return kind === "video" ? ("video_call_unlock" as const) : ("audio_call_unlock" as const);
}

export function callMediaConstraints(kind: CallKind): MediaStreamConstraints {
  return {
    audio: { echoCancellation: true, noiseSuppression: true },
    video: kind === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
  };
}

export function mediaPermissionMessage(error: unknown, kind: CallKind) {
  const device = kind === "video" ? "camera and microphone" : "microphone";
  if (
    error instanceof DOMException &&
    (error.name === "NotAllowedError" || error.name === "SecurityError")
  ) {
    return `Allow ${device} access in your browser to join this call.`;
  }
  if (
    error instanceof DOMException &&
    (error.name === "NotFoundError" || error.name === "OverconstrainedError")
  ) {
    return `No working ${device} was found on this device.`;
  }
  if (error instanceof DOMException && error.name === "NotReadableError") {
    return `Your ${device} is busy in another app. Close it there and try again.`;
  }
  return `Could not open your ${device}. Check your browser permissions and try again.`;
}
