// Microphone audio -> 16 kHz, 16-bit mono chunks of 100 ms, plus a volume level.
class MicWorklet extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / 16000;
    this.position = 0;
    this.sum = 0;
    this.n = 0;
    this.out = new Int16Array(1600);
    this.filled = 0;
    this.energy = 0;
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i++) {
      // Averaging the samples that fall into each output sample limits aliasing.
      this.sum += input[i];
      this.n++;
      this.position++;
      while (this.position >= this.step) {
        this.position -= this.step;
        const s = Math.max(-1, Math.min(1, this.n ? this.sum / this.n : input[i]));
        this.sum = 0;
        this.n = 0;
        this.out[this.filled++] = s < 0 ? s * 32768 : s * 32767;
        this.energy += s * s;
        if (this.filled === this.out.length) {
          const buffer = this.out.buffer;
          this.port.postMessage({ buffer, level: Math.sqrt(this.energy / this.filled) }, [buffer]);
          this.out = new Int16Array(1600);
          this.filled = 0;
          this.energy = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('mic-worklet', MicWorklet);
