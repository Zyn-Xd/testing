import { beatAt, lastsFor, type Pace, paces } from "./walk.ts";

/* The show's music, made on the spot from simple tones and noise, so there's no recording to load or credit. */

type Playing = { stop: () => void };
const NOTES = [55, 55, 65.41, 49];

/** Starts the beat `lead` seconds from now. Called from a press, because browsers keep pages quiet until then. Null when there's no sound here. */
export function playMusic(pace: Pace, lead: number): Playing | null {
  if (typeof AudioContext === "undefined") return null;
  const audio = new AudioContext();
  const start = audio.currentTime + lead;
  const beat = 60 / paces[pace].bpm;
  const out = audio.createGain();
  out.gain.value = 0.5;
  out.connect(audio.destination);

  const hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const fade = (at: number, loud: number, length: number) => {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(loud, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    gain.connect(out);
    return gain;
  };
  const drum = (at: number) => {
    const tone = audio.createOscillator();
    tone.frequency.setValueAtTime(130, at);
    tone.frequency.exponentialRampToValueAtTime(42, at + 0.12);
    tone.connect(fade(at, 0.9, 0.26));
    tone.start(at);
    tone.stop(at + 0.28);
  };
  const noise = (at: number, loud: number, length: number, above: number) => {
    const source = audio.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = above;
    source.connect(filter).connect(fade(at, loud, length));
    source.start(at);
    source.stop(at + length);
  };
  const note = (at: number, pitch: number, length: number, loud: number, type: OscillatorType) => {
    const tone = audio.createOscillator();
    tone.type = type;
    tone.frequency.value = pitch;
    const filter = audio.createBiquadFilter();
    filter.frequency.value = 700;
    tone.connect(filter).connect(fade(at, loud, length));
    tone.start(at);
    tone.stop(at + length);
  };

  const beats = Math.floor(beatAt(lastsFor(pace), pace));
  for (let i = 0; i < beats; i++) {
    const at = start + i * beat;
    if (i < 4) { note(at, 660, 0.09, 0.25, "square"); continue; } // The count-in.
    const pitch = NOTES[Math.floor((i - 4) / 4) % NOTES.length];
    drum(at);
    noise(at + beat / 2, 0.16, 0.05, 8000);
    if (i % 2) noise(at, 0.24, 0.13, 1800);
    note(at + beat / 2, pitch, beat * 0.45, 0.3, "sawtooth");
    if (i % 4 === 0) for (const over of [4, 6, 9.51]) note(at, pitch * over, beat * 1.6, 0.05, "triangle");
  }
  noise(start + (beats - 0.5) * beat, 0.3, 2.2, 1200); // Applause, more or less.
  let done = false;
  const stop = () => { if (!done) { done = true; void audio.close(); } };
  const over = setTimeout(stop, (lead + lastsFor(pace) + 3) * 1000);
  return { stop: () => { clearTimeout(over); stop(); } };
}
