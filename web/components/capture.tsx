"use client";

import { Circle, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

export type Mode = "photo" | "video";

/** Live camera that hands back a photo or recording as a File */
export function Capture({ mode, onDone }: { mode: Mode; onDone: (file: File | null) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let gone = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: mode === "video" })
      .then((granted) => {
        if (gone) return granted.getTracks().forEach((t) => t.stop());
        stream = granted;
        video.current!.srcObject = granted;
        setReady(true);
      })
      .catch(() => {
        toast.error("Camera unavailable. Check permissions.");
        onDone(null);
      });
    return () => {
      gone = true;
      if (recorder.current) recorder.current.onstop = null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [mode, onDone]);

  const stamp = () => new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);

  function takePhoto() {
    const source = video.current!;
    const canvas = document.createElement("canvas");
    canvas.width = source.videoWidth;
    canvas.height = source.videoHeight;
    canvas.getContext("2d")!.drawImage(source, 0, 0);
    canvas.toBlob((blob) => blob && onDone(new File([blob], `photo-${stamp()}.png`, { type: "image/png" })), "image/png");
  }

  function toggleRecording() {
    if (recording) return recorder.current!.stop();

    const chunks: Blob[] = [];
    const next = new MediaRecorder(video.current!.srcObject as MediaStream);
    next.ondataavailable = (e) => chunks.push(e.data);
    next.onstop = () => {
      const type = next.mimeType.split(";")[0] || "video/webm";
      onDone(new File(chunks, `video-${stamp()}.${type.split("/")[1]}`, { type }));
    };
    next.start();
    recorder.current = next;
    setRecording(true);
  }

  return (
    <div className="space-y-2">
      <video ref={video} autoPlay muted playsInline className="aspect-video w-full rounded-lg bg-night" />
      <div className="flex gap-2">
        <button type="button" disabled={!ready} className="btn btn-primary flex-1" onClick={mode === "photo" ? takePhoto : toggleRecording}>
          {recording ? <Square size={14} /> : <Circle size={14} />}
          {mode === "photo" ? "Capture photo" : recording ? "Stop recording" : "Start recording"}
        </button>
        <button type="button" className="btn" onClick={() => onDone(null)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
