'use client';
// Microphone capture (16 kHz PCM16) and speaker playback (24 kHz PCM16) for Gemini Live.

const WORKLET = `
class Rec extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0; this.sum = 0; this.n = 0;
    this.out = new Int16Array(1600); this.len = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.sum += ch[i]; this.n++; this.pos += 1;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        const v = Math.max(-1, Math.min(1, this.sum / this.n));
        this.sum = 0; this.n = 0;
        this.out[this.len++] = v < 0 ? v * 0x8000 : v * 0x7fff;
        if (this.len === this.out.length) {
          this.port.postMessage(this.out.slice(0).buffer, []);
          this.len = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('yl-rec', Rec);
`;

export function bytesToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export class MicRecorder {
  constructor(onChunk, onLevel) {
    this.onChunk = onChunk;
    this.onLevel = onLevel;
    this.muted = false;
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    this.ctx = new AudioContext();
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, 'yl-rec');
    this.node.port.onmessage = (e) => {
      if (this.muted) return;
      const pcm = new Int16Array(e.data);
      if (this.onLevel) {
        let peak = 0;
        for (let i = 0; i < pcm.length; i += 8) peak = Math.max(peak, Math.abs(pcm[i]));
        this.onLevel(peak / 32768);
      }
      this.onChunk(bytesToBase64(e.data));
    };
    this.src.connect(this.node);
  }

  stop() {
    try {
      this.src?.disconnect();
      this.node?.disconnect();
      this.stream?.getTracks().forEach((t) => t.stop());
      this.ctx?.close();
    } catch {}
  }
}

export class AudioPlayer {
  constructor(onSpeaking) {
    this.ctx = new AudioContext({ sampleRate: 24000 });
    this.next = 0;
    this.sources = new Set();
    this.onSpeaking = onSpeaking;
  }

  play(b64, mime = '') {
    const rate = Number((mime.match(/rate=(\d+)/) || [])[1]) || 24000;
    const bytes = base64ToBytes(b64);
    const pcm = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
    const buf = this.ctx.createBuffer(1, pcm.length, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) data[i] = pcm[i] / 32768;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.ctx.destination);
    const at = Math.max(this.next, this.ctx.currentTime + 0.05);
    src.start(at);
    this.next = at + buf.duration;
    this.sources.add(src);
    this.onSpeaking?.(true);
    src.onended = () => {
      this.sources.delete(src);
      if (!this.sources.size) this.onSpeaking?.(false);
    };
  }

  /** Stop at once (the teacher started talking over the assistant). */
  interrupt() {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {}
    }
    this.sources.clear();
    this.next = 0;
    this.onSpeaking?.(false);
  }

  resume() {
    return this.ctx.resume();
  }

  close() {
    this.interrupt();
    this.ctx.close().catch(() => {});
  }
}
