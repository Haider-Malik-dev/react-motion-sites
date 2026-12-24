/** The flock's voice, made on the spot: rushing wings, and starlings all talking at once. */

const RATE = 22050;

/** A few seconds of chatter: whistles that slide, clicks and trills, thrown together at random. */
function talk(context: AudioContext, seconds: number, voices: number): AudioBuffer {
  const buffer = context.createBuffer(2, seconds * RATE, RATE);
  for (let i = 0; i < voices; i++) {
    const data = buffer.getChannelData(Math.random() < 0.5 ? 0 : 1);
    const other = buffer.getChannelData(Math.random() < 0.5 ? 0 : 1);
    const kind = Math.random();
    const length = Math.floor(RATE * (kind < 0.5 ? 0.03 + Math.random() * 0.05 : 0.08 + Math.random() * 0.24));
    const from = Math.floor(Math.random() * data.length);
    const loud = 0.02 + Math.random() ** 3 * 0.11;
    const start = 1900 + Math.random() * 3300;
    const slide = (Math.random() - 0.5) * 2600;
    const trill = kind > 0.75 ? 28 + Math.random() * 40 : 0;
    let phase = 0;
    for (let n = 0; n < length; n++) {
      const t = n / length;
      phase += (2 * Math.PI * (start + slide * t)) / RATE;
      const shape = Math.sin(Math.PI * t) ** 1.4 * (trill ? 0.5 + 0.5 * Math.sin((trill * 2 * Math.PI * n) / RATE) : 1);
      const sample = (Math.sin(phase) + 0.35 * Math.sin(phase * 2.01) + (kind < 0.18 ? (Math.random() - 0.5) * 1.6 : 0)) * shape * loud;
      const at = (from + n) % data.length;
      data[at] = data[at]! + sample;
      other[at] = other[at]! + sample * 0.45;
    }
  }
  return buffer;
}

function wind(context: AudioContext, seconds: number): AudioBuffer {
  const buffer = context.createBuffer(2, seconds * RATE, RATE);
  for (const channel of [0, 1]) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export type Sound = { hear(wings: number, voices: number, side: number): void; on(want: boolean): void; destroy(): void };

export function createSound(): Sound {
  const context = new AudioContext();
  const all = context.createGain();
  all.gain.value = 0;
  all.connect(context.destination);
  const side = context.createStereoPanner();
  side.connect(all);

  const loop = (buffer: AudioBuffer, speed: number, to: AudioNode) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = speed;
    source.connect(to);
    source.start();
  };
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 700;
  band.Q.value = 0.5;
  const wings = context.createGain();
  wings.gain.value = 0;
  band.connect(wings).connect(side);
  loop(wind(context, 3), 1, band);

  const voices = context.createGain();
  voices.gain.value = 0;
  voices.connect(side);
  const chatter = talk(context, 5, 620);
  // Two copies at different speeds never line up, so the loop cannot be heard.
  loop(chatter, 1, voices);
  loop(chatter, 0.83, voices);

  return {
    hear(rush, talkers, from) {
      const now = context.currentTime;
      wings.gain.setTargetAtTime(rush * 0.5, now, 0.12);
      band.frequency.setTargetAtTime(420 + rush * 1500, now, 0.12);
      voices.gain.setTargetAtTime(talkers * 0.6, now, 0.4);
      side.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, from)), now, 0.2);
    },
    on(want) {
      if (want) void context.resume();
      all.gain.setTargetAtTime(want ? 0.8 : 0, context.currentTime, 0.15);
    },
    destroy() {
      void context.close();
    },
  };
}
