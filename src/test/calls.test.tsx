import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CallProvider, useCalls } from "@/components/CallProvider";
import type { CallRecord, CallSignal } from "@/lib/call-types";
import { supabase } from "@/lib/supabase";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: vi.fn(),
    from: vi.fn(),
    channel: vi.fn(),
    removeChannel: vi.fn(),
  },
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), message: vi.fn() } }));

const callerId = "00000000-0000-0000-0000-0000000000c1";
const receiverId = "00000000-0000-0000-0000-0000000000b1";
const callId = "00000000-0000-0000-0000-000000000001";
const handlers = new Map<string, (payload: unknown) => void>();
const insertedSignals: Record<string, unknown>[] = [];
let storedSignals: CallSignal[] = [];

const baseCall: CallRecord = {
  id: callId,
  caller_id: callerId,
  receiver_id: receiverId,
  kind: "video",
  status: "ringing",
  unlock_id: "00000000-0000-0000-0000-0000000000d3",
  created_at: new Date().toISOString(),
  answered_at: null,
  ended_at: null,
};

class FakePeerConnection {
  localDescription: RTCSessionDescriptionInit | null = null;
  remoteDescription: RTCSessionDescriptionInit | null = null;
  connectionState = "new";
  onicecandidate = null;
  ontrack = null;
  onconnectionstatechange = null;
  addTrack = vi.fn();
  addIceCandidate = vi.fn(async () => {});
  createOffer = vi.fn(async () => ({ type: "offer" as const, sdp: "test-offer" }));
  createAnswer = vi.fn(async () => ({ type: "answer" as const, sdp: "test-answer" }));
  setLocalDescription = vi.fn(async (description: RTCSessionDescriptionInit) => {
    this.localDescription = description;
  });
  setRemoteDescription = vi.fn(async (description: RTCSessionDescriptionInit) => {
    this.remoteDescription = description;
  });
  close = vi.fn();
}

function fakeStream() {
  return {
    getTracks: () => [{ stop: vi.fn() }],
    getAudioTracks: () => [],
    getVideoTracks: () => [],
  } as unknown as MediaStream;
}

function resolved(result: unknown) {
  return Promise.resolve(result);
}

function setupDatabaseMock() {
  vi.mocked(supabase.rpc).mockImplementation((async (name: string, args: unknown) => {
    if (name === "start_call") return { data: baseCall, error: null };
    if (name === "accept_call") {
      return {
        data: { ...baseCall, status: "active", answered_at: new Date().toISOString() },
        error: null,
      };
    }
    if (name === "finish_call") return { data: null, error: null };
    throw new Error(`Unexpected RPC ${name}: ${JSON.stringify(args)}`);
  }) as never);
  vi.mocked(supabase.from).mockImplementation((table) => {
    if (table === "call_signals") {
      return {
        insert: (signal: Record<string, unknown>) => {
          insertedSignals.push(signal);
          return resolved({ error: null });
        },
        select: () => ({
          eq: () => ({ order: () => resolved({ data: storedSignals, error: null }) }),
        }),
      } as never;
    }
    if (table === "calls") {
      const chain = {
        select: () => chain,
        eq: () => chain,
        gt: () => chain,
        order: () => chain,
        limit: () => chain,
        then: (resolve: (value: unknown) => unknown) =>
          resolved({ data: [], error: null }).then(resolve),
      };
      return chain as never;
    }
    if (table === "profiles") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => resolved({ data: { name: "Amina", avatar_url: null }, error: null }),
          }),
        }),
      } as never;
    }
    throw new Error(`Unexpected table ${table}`);
  });
  vi.mocked(supabase.channel).mockImplementation(() => {
    const channel = {
      on: (_event: string, filter: { table: string }, callback: (payload: unknown) => void) => {
        handlers.set(filter.table, callback);
        return channel;
      },
      subscribe: () => channel,
    };
    return channel as never;
  });
}

function Harness({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

function StartButton() {
  const calls = useCalls();
  return (
    <button onClick={() => void calls.startCall(receiverId, "Amina", "video")}>Start video</button>
  );
}

beforeEach(() => {
  handlers.clear();
  insertedSignals.length = 0;
  storedSignals = [];
  vi.clearAllMocks();
  setupDatabaseMock();
  vi.stubGlobal("RTCPeerConnection", FakePeerConnection);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn(async () => fakeStream()) },
  });
});

describe("in-app call flow", () => {
  it("starts a paid video call, sends an offer and hangs up", async () => {
    render(
      <Harness>
        <CallProvider myId={callerId}>
          <StartButton />
        </CallProvider>
      </Harness>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start video" }));

    expect(
      await screen.findByRole("dialog", { name: "Video call with Amina" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Ringing");
    await waitFor(() =>
      expect(supabase.rpc).toHaveBeenCalledWith("start_call", {
        _receiver_id: receiverId,
        _kind: "video",
      }),
    );
    await waitFor(() =>
      expect(insertedSignals.some((signal) => signal["signal_type"] === "offer")).toBe(true),
    );

    fireEvent.click(screen.getByRole("button", { name: "End call" }));
    await waitFor(() =>
      expect(supabase.rpc).toHaveBeenCalledWith("finish_call", {
        _call_id: callId,
        _status: "ended",
      }),
    );
  });

  it("shows an incoming call and sends an answer when the receiver accepts", async () => {
    storedSignals = [
      {
        id: "00000000-0000-0000-0000-0000000000e1",
        call_id: callId,
        sender_id: callerId,
        recipient_id: receiverId,
        signal_type: "offer",
        payload: { type: "offer", sdp: "test-offer" },
        created_at: new Date().toISOString(),
      },
    ];
    render(
      <Harness>
        <CallProvider myId={receiverId}>
          <div>Browse</div>
        </CallProvider>
      </Harness>,
    );

    const onCall = handlers.get("calls");
    expect(onCall).toBeDefined();
    act(() => onCall!({ eventType: "INSERT", new: baseCall }));
    expect(await screen.findByText("Incoming video call")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));

    await waitFor(() =>
      expect(supabase.rpc).toHaveBeenCalledWith("accept_call", { _call_id: callId }),
    );
    await waitFor(() =>
      expect(
        insertedSignals.some(
          (signal) => signal["signal_type"] === "answer" && signal["recipient_id"] === callerId,
        ),
      ).toBe(true),
    );
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  });
});
