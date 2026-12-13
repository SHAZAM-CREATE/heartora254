import { describe, expect, it } from "vitest";
import { callMediaConstraints, callPaymentKind, mediaPermissionMessage } from "@/lib/call-types";

describe("call setup", () => {
  it("uses a separate payment for each audio call", () => {
    expect(callPaymentKind("audio")).toBe("audio_call_unlock");
  });

  it("uses a separate payment for each video call", () => {
    expect(callPaymentKind("video")).toBe("video_call_unlock");
  });

  it("requests no camera for voice calls and both devices for video calls", () => {
    expect(callMediaConstraints("audio").video).toBe(false);
    expect(callMediaConstraints("video").video).not.toBe(false);
    expect(callMediaConstraints("audio").audio).toEqual({
      echoCancellation: true,
      noiseSuppression: true,
    });
  });

  it("explains denied device permission without exposing technical details", () => {
    expect(mediaPermissionMessage(new DOMException("Denied", "NotAllowedError"), "video")).toBe(
      "Allow camera and microphone access in your browser to join this call.",
    );
  });
});
