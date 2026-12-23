import { spawn } from "node:child_process";

// Use the installed Windows recognizer offline. Only raw mono PCM travels on
// stdin. No user input is interpolated into a command, and no audio is saved.
const recognize = `
  $ErrorActionPreference = 'Stop'
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  Add-Type -AssemblyName System.Speech
  $audio = [IO.MemoryStream]::new()
  [Console]::OpenStandardInput().CopyTo($audio)
  $audio.Position = 0
  $engine = [System.Speech.Recognition.SpeechRecognitionEngine]::new()
  try {
    $engine.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
    $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
    $engine.SetInputToAudioStream($audio, $format)
    Register-ObjectEvent -InputObject $engine -EventName SpeechRecognized -SourceIdentifier Words
    Register-ObjectEvent -InputObject $engine -EventName RecognizeCompleted -SourceIdentifier Done
    $engine.RecognizeAsync([System.Speech.Recognition.RecognizeMode]::Multiple)
    $done = Wait-Event -SourceIdentifier Done -Timeout 25
    if (!$done -or $done.SourceEventArgs.Error) { throw 'Speech recognition did not complete' }
    foreach ($phrase in Get-Event -SourceIdentifier Words -ErrorAction SilentlyContinue) {
      [Console]::WriteLine($phrase.SourceEventArgs.Result.Text)
    }
  } finally { $engine.Dispose(); $audio.Dispose() }
`;

export function transcribe(encoded) {
  if (typeof encoded !== "string" || encoded.length > 1920000) throw new Error("Invalid audio");
  const pcm = Buffer.from(encoded, "base64");
  if (!pcm.length || pcm.length % 2) throw new Error("Invalid audio");
  return new Promise((resolve, reject) => {
    const proc = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", recognize], {
      windowsHide: true, timeout: 30000, stdio: ["pipe", "pipe", "ignore"],
    });
    let text = "";
    proc.stdout.setEncoding("utf8").on("data", chunk => { text += chunk; });
    proc.on("error", reject);
    proc.stdin.on("error", reject);
    proc.on("close", code => code === 0 ? resolve(text.trim()) : reject(new Error("Windows dictation failed")));
    proc.stdin.end(pcm);
  });
}
