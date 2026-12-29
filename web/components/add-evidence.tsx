"use client";

import { Camera, FileUp, LocateFixed, Video } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Capture, type Mode } from "@/components/capture";
import { Drawer, Field } from "@/components/ui";
import { addEvidence } from "@/lib/evidence";
import { errorText, size } from "@/lib/format";
import { log } from "@/lib/store";

const localNow = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function AddEvidence({ caseId, user, onClose, onAdded }: {
  caseId: string;
  user: string;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [capture, setCapture] = useState<Mode | null>(null);
  const [location, setLocation] = useState({ latitude: "", longitude: "" });
  const [collectedAt, setCollectedAt] = useState(localNow);
  const [step, setStep] = useState("");

  function locate() {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setLocation({ latitude: coords.latitude.toFixed(6), longitude: coords.longitude.toFixed(6) }),
      () => toast.error("Couldn't get your location"),
    );
  }

  const captured = useCallback((shot: File | null) => {
    setCapture(null);
    if (!shot) return;
    setFile(shot);
    setCollectedAt(localNow());
    locate();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return toast.error("Choose or capture a file first");
    const form = new FormData(event.currentTarget);
    try {
      await addEvidence(
        {
          file,
          caseId,
          collectedBy: user,
          description: String(form.get("description")).trim(),
          collectedAt: new Date(collectedAt),
          location: { latitude: Number(location.latitude), longitude: Number(location.longitude) },
          password: String(form.get("password")),
        },
        setStep,
      );
      log({ user, action: "added", target: file.name, caseId, ok: true });
      toast.success("Recorded on the ledger");
      onAdded();
    } catch (error) {
      log({ user, action: "added", target: file.name, caseId, ok: false, detail: errorText(error) });
      toast.error(errorText(error));
      setStep("");
    }
  }

  const coordinate = (axis: "latitude" | "longitude", limit: number) => (
    <Field label={axis === "latitude" ? "Latitude" : "Longitude"}>
      <input
        type="number"
        step="any"
        min={-limit}
        max={limit}
        className="input"
        value={location[axis]}
        onChange={(e) => setLocation({ ...location, [axis]: e.target.value })}
      />
    </Field>
  );

  return (
    <Drawer title="Add evidence" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {capture ? (
          <Capture mode={capture} onDone={captured} />
        ) : (
          <>
            <label
              className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-ink/25 bg-paper/50 px-4 py-7 text-center hover:border-brand"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                setFile(e.dataTransfer.files[0] ?? null);
              }}
            >
              <FileUp className="mb-2 text-brand" size={22} />
              <span className="text-sm font-medium break-all">{file ? file.name : "Drop a file or browse"}</span>
              <span className="text-xs text-muted">{file ? size(file.size) : "Any file type"}</span>
              <input type="file" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn" onClick={() => setCapture("photo")}>
                <Camera size={15} /> Take photo
              </button>
              <button type="button" className="btn" onClick={() => setCapture("video")}>
                <Video size={15} /> Record video
              </button>
            </div>
          </>
        )}

        <Field label="Description">
          <textarea name="description" rows={2} className="input" placeholder="What is this and where was it found?" />
        </Field>
        <Field label="Collected at">
          <input type="datetime-local" required className="input" value={collectedAt} onChange={(e) => setCollectedAt(e.target.value)} />
        </Field>
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          {coordinate("latitude", 90)}
          {coordinate("longitude", 180)}
          <button type="button" className="btn py-2.5" onClick={locate} aria-label="Use my location" title="Use my location">
            <LocateFixed size={16} />
          </button>
        </div>
        <Field label="Encryption password (optional)">
          <input name="password" type="password" autoComplete="new-password" className="input" placeholder="Leave empty to store unencrypted" />
          <span className="mt-1 block text-xs text-muted">Not recoverable. Without it the file can&apos;t be opened.</span>
        </Field>

        <button className="btn btn-primary w-full" disabled={Boolean(step) || Boolean(capture)}>
          {step ? `${step}…` : "Add to case"}
        </button>
      </form>
    </Drawer>
  );
}
