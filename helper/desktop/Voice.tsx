import * as React from "react";
import { Mic, Square } from "lucide-react";

declare global {
  interface Window { panelTranscribe: (pcm: string) => Promise<string> }
}

// Get permission only on a deliberate click. Audio stays in memory on this PC.
export function Voice({ onWords, disabled }: { onWords: (words: string) => void; disabled: boolean }) {
  const [phase, setPhase] = React.useState<"ready" | "asking" | "listening" | "reading">("ready");
  const [notice, setNotice] = React.useState("");
  const [pending, setPending] = React.useState("");
  const current = React.useRef<AbortController | null>(null);
  const recorder = React.useRef<MediaRecorder | null>(null);
  const receive = React.useRef(onWords);
  React.useLayoutEffect(() => { receive.current = onWords; });
  // A successful send clears its draft. Wait until that transaction settles.
  React.useEffect(() => {
    if (pending && !disabled) {
      receive.current(pending);
      setPending("");
    }
  }, [pending, disabled]);
  React.useEffect(() => () => current.current?.abort(), []);

  async function dictate() {
    if (current.current) {
      if (recorder.current?.state === "recording") recorder.current.stop();
      return;
    }
    const session = new AbortController();
    current.current = session;
    setNotice("");
    setPhase("asking");
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    const release = () => {
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
    };
    session.signal.addEventListener("abort", release);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (session.signal.aborted) return;
      const mic = recorder.current = new MediaRecorder(stream);
      const audio = await new Promise<Blob>((resolve, reject) => {
        const chunks: Blob[] = [];
        mic.ondataavailable = event => chunks.push(event.data);
        mic.onerror = reject;
        mic.onstop = () => resolve(new Blob(chunks, { type: mic.mimeType }));
        mic.start();
        setPhase("listening");
        timer = window.setTimeout(() => { if (mic.state === "recording") mic.stop(); }, 45000);
      });
      release();
      if (session.signal.aborted) return;
      setPhase("reading");
      const decoder = new OfflineAudioContext(1, 1, 16000);
      const decoded = await decoder.decodeAudioData(await audio.arrayBuffer());
      if (session.signal.aborted) return;
      const samples = decoded.getChannelData(0).subarray(0, 45 * 16000);
      const pcm = Int16Array.from(samples, x => Math.round(Math.max(-1, Math.min(1, x)) * 32767));
      const bytes = new Uint8Array(pcm.buffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const words = await window.panelTranscribe(btoa(binary));
      if (session.signal.aborted) return;
      if (words) setPending(words);
      else setNotice("No speech heard. Try again.");
    } catch (error) {
      if (!session.signal.aborted) setNotice(error instanceof DOMException && error.name === "NotAllowedError"
        ? "Microphone access denied." : !stream ? "Microphone unavailable." : "Couldn’t transcribe. Try again.");
    } finally {
      release();
      recorder.current = null;
      current.current = null;
      if (!session.signal.aborted) setPhase("ready");
    }
  }

  const listening = phase === "listening";
  return <>
    <span role="status">{phase === "asking" ? "Waiting for mic…" : listening ? "Listening…" : phase === "reading" ? "Transcribing…" : notice}</span>
    <button type="button" data-neon-voice="" aria-pressed={listening} disabled={!listening && (disabled || phase !== "ready")}
      title="Dictate on this PC for up to 45 seconds. Stop to add words to your draft." onClick={dictate}>
      {listening ? <Square size={14} fill="currentColor" /> : <Mic size={15} />}
      {listening ? "Stop" : "Dictate"}
    </button>
  </>;
}
