export const toBase64 = (buffer: ArrayBuffer) => {
  let binary = '';
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary);
};

export function pcmToFloat(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const view = new DataView(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) view.setUint8(i, binary.charCodeAt(i));
  const out = new Float32Array(Math.floor(binary.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true) / 32768;
  return out;
}

/** One microphone and one speaker for the length of a conversation. */
export class Voice {
  private context: AudioContext;
  private stream: MediaStream | null = null;
  private playing = new Set<AudioBufferSourceNode>();
  private playAt = 0;
  private closed = false;

  /** Must run inside a click, or browsers keep the speaker silent. */
  constructor() {
    this.context = new AudioContext();
    void this.context.resume();
  }

  async openMic(onChunk: (base64: string, level: number) => void) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('הדפדפן הזה לא תומך בשיחה קולית. נסה דפדפן אחר.');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      const name = (e as DOMException).name;
      throw new Error(
        name === 'NotFoundError'
          ? 'לא מצאתי מיקרופון. חבר מיקרופון ונסה שוב.'
          : name === 'NotReadableError'
            ? 'תוכנה אחרת משתמשת במיקרופון. סגור אותה ונסה שוב.'
            : 'המיקרופון חסום. לחץ על סמל המנעול ליד כתובת האתר, אשר את המיקרופון ונסה שוב.',
      );
    }
    this.stream = stream;
    if (this.closed) return this.close();
    await this.context.audioWorklet.addModule('/mic-worklet.js');
    if (this.closed) return;
    const node = new AudioWorkletNode(this.context, 'mic-worklet', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    node.port.onmessage = (e: MessageEvent<{ buffer: ArrayBuffer; level: number }>) => {
      if (!this.closed) onChunk(toBase64(e.data.buffer), e.data.level);
    };
    this.context.createMediaStreamSource(stream).connect(node);
  }

  play(base64: string, rate = 24000) {
    if (this.closed) return;
    const samples = pcmToFloat(base64);
    if (!samples.length) return;
    const buffer = this.context.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);
    this.playAt = Math.max(this.playAt, this.context.currentTime + 0.04);
    source.start(this.playAt);
    this.playAt += buffer.duration;
    this.playing.add(source);
    source.onended = () => this.playing.delete(source);
  }

  get speaking() {
    return this.playing.size > 0;
  }

  /** The user started talking: stop at once. */
  hush() {
    for (const source of this.playing) source.stop();
    this.playing.clear();
    this.playAt = 0;
  }

  close() {
    if (this.closed && !this.stream) return;
    this.closed = true;
    this.hush();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.context.state !== 'closed') void this.context.close();
  }
}
