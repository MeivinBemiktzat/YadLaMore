import { FunctionResponseScheduling, GoogleGenAI, type FunctionCall, type LiveServerMessage, type Session } from '@google/genai';
import { liveTicket } from './api';
import { Voice } from './audio';

export type LiveState = 'idle' | 'connecting' | 'listening' | 'speaking' | 'paused';

export interface LiveEvents {
  state(state: LiveState): void;
  level(level: number): void;
  /** `append` continues the current line of the same speaker. */
  words(who: 'user' | 'agent', text: string): void;
  turnEnd(): void;
  tool(call: FunctionCall): Promise<Record<string, unknown>>;
  /** The conversation ended without the user asking for it. */
  ended(message: string): void;
  minutes(used: number, max: number): void;
}

// Tools declared BLOCKING on the server; they take no scheduling hint.
const BLOCKING = new Set(['view_document', 'ask_confirmation', 'highlight_element', 'save_to_folder']);

const GREETING = 'המשתמש פתח עכשיו את השיחה. ברך אותו במשפט קצר ושאל מה להכין לו היום.';

/** A Gemini Live conversation that survives dropped connections and pauses. */
export class LiveSession {
  private session: Session | null = null;
  private voice: Voice | null = null;
  private handle: string | undefined;
  private attempt = 0;
  private generation = 0;
  private ready = false;
  private greeted = false;
  private usedMs = 0;
  private maxMinutes = 20;
  private timer = 0;
  private cancelled = new Set<string>();
  private events: LiveEvents;

  constructor(events: LiveEvents) {
    this.events = events;
  }

  /** Starts, or continues after a pause. Call from a click. */
  async start() {
    if (this.voice) return;
    const voice = new Voice();
    this.voice = voice;
    this.events.state('connecting');
    try {
      await voice.openMic((chunk, level) => {
        this.events.level(level);
        if (this.ready) this.session?.sendRealtimeInput({ audio: { data: chunk, mimeType: 'audio/pcm;rate=16000' } });
      });
      if (this.voice !== voice) return;
      await this.connect();
      if (this.voice !== voice) return;
      this.tick();
    } catch (e) {
      if (this.voice !== voice) return;
      this.shutdown();
      this.events.state('idle');
      throw e;
    }
  }

  pause() {
    this.shutdown();
    this.events.state('paused');
  }

  stop() {
    this.shutdown();
    this.handle = undefined;
    this.greeted = false;
    this.events.state('idle');
  }

  /** Tells the assistant about something that happened on the screen. */
  tell(text: string) {
    if (this.ready) this.session?.sendRealtimeInput({ text });
  }

  private shutdown() {
    this.generation++;
    this.ready = false;
    clearInterval(this.timer);
    this.session?.close();
    this.session = null;
    this.voice?.close();
    this.voice = null;
    this.events.level(0);
  }

  private tick() {
    clearInterval(this.timer);
    let last = Date.now();
    this.events.minutes(Math.floor(this.usedMs / 60_000), this.maxMinutes);
    this.timer = window.setInterval(() => {
      const now = Date.now();
      this.usedMs += now - last;
      last = now;
      this.events.minutes(Math.floor(this.usedMs / 60_000), this.maxMinutes);
      if (this.usedMs >= this.maxMinutes * 60_000) {
        this.usedMs = 0;
        this.stop();
        this.events.ended('הגענו לסוף זמן השיחה. הדף שלך שמור, ואפשר להתחיל שיחה חדשה.');
      }
    }, 5000);
  }

  private async connect(): Promise<void> {
    const generation = ++this.generation;
    this.ready = false;
    const ticket = await liveTicket(this.attempt);
    if (generation !== this.generation) return;
    this.maxMinutes = ticket.maxMinutes;

    const opened = await this.open(ticket.token, ticket.model, generation);
    if (generation !== this.generation) return;
    if (opened) {
      this.ready = true;
      this.events.state('listening');
      if (!this.greeted) {
        this.greeted = true;
        this.tell(GREETING);
      }
      return;
    }
    if (this.handle) {
      // The saved conversation expired; begin a fresh one on the same model.
      this.handle = undefined;
      return this.connect();
    }
    if (ticket.hasNext) {
      this.attempt++;
      return this.connect();
    }
    throw new Error('לא הצלחתי להתחבר לשיחה. אם הגלישה שלך מסוננת, ייתכן שצריך לאשר את השיחה הקולית אצל ספק הסינון. בינתיים אפשר להכין הכול בלחיצות.');
  }

  /** Resolves true once the session is set up, false if it closed or stalled first. */
  private async open(token: string, model: string, generation: number): Promise<boolean> {
    let settle: (ok: boolean) => void = () => {};
    const setup = new Promise<boolean>((resolve) => (settle = resolve));
    const timeout = setTimeout(() => settle(false), 15_000);
    try {
      const connecting = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: 'v1beta' } }).live.connect({
        model,
        // Everything else is fixed in the token by the server.
        config: { sessionResumption: this.handle ? { handle: this.handle } : {} },
        callbacks: {
          onmessage: (message) => {
            if (generation !== this.generation) return;
            if (message.setupComplete) settle(true);
            this.receive(message);
          },
          onerror: () => settle(false),
          onclose: (e) => {
            settle(false);
            if (generation === this.generation && this.ready) this.dropped(e?.reason);
          },
        },
      });
      connecting.catch(() => settle(false));
      if (!(await setup)) {
        // A connection that opens after we gave up on it must not linger.
        connecting.then((late) => late.close(), () => {});
        return false;
      }
      const session = await connecting;
      if (generation !== this.generation) {
        session.close();
        return false;
      }
      this.session = session;
      return true;
    } finally {
      clearTimeout(timeout);
    }
  }

  private dropped(reason?: string) {
    if (reason) console.warn('[live] closed:', reason);
    this.events.state('connecting');
    this.connect().catch((e: unknown) => {
      this.shutdown();
      this.events.state('idle');
      this.events.ended(e instanceof Error ? e.message : 'השיחה נותקה. אפשר להתחיל אותה שוב.');
    });
  }

  private receive(message: LiveServerMessage) {
    const update = message.sessionResumptionUpdate;
    if (update?.resumable && update.newHandle) this.handle = update.newHandle;

    const content = message.serverContent;
    if (content?.interrupted) {
      this.voice?.hush();
      this.events.turnEnd();
      this.events.state('listening');
    }
    if (content?.inputTranscription?.text) this.events.words('user', content.inputTranscription.text);
    if (content?.outputTranscription?.text) this.events.words('agent', content.outputTranscription.text);
    for (const part of content?.modelTurn?.parts ?? []) {
      const audio = part.inlineData;
      if (audio?.data && audio.mimeType?.startsWith('audio/')) {
        this.voice?.play(audio.data, Number(audio.mimeType.match(/rate=(\d+)/)?.[1]) || 24000);
        this.events.state('speaking');
      }
    }
    if (content?.turnComplete) {
      this.events.turnEnd();
      this.whenQuiet();
    }

    message.toolCallCancellation?.ids?.forEach((id) => this.cancelled.add(id));
    message.toolCall?.functionCalls?.forEach((call) => void this.runTool(call));

    // The server is about to drop this connection: move to a new one now.
    if (message.goAway) {
      const old = this.session;
      this.connect().then(() => old?.close(), () => this.dropped());
    }
  }

  private whenQuiet() {
    const generation = this.generation;
    const check = () => {
      if (generation !== this.generation || !this.ready) return;
      if (this.voice?.speaking) setTimeout(check, 150);
      else this.events.state('listening');
    };
    check();
  }

  private async runTool(call: FunctionCall) {
    let response: Record<string, unknown>;
    try {
      response = await this.events.tool(call);
    } catch (e) {
      response = { error: e instanceof Error ? e.message : 'הפעולה נכשלה' };
    }
    if (call.id && this.cancelled.delete(call.id)) return;
    if (!this.ready) return;
    this.session?.sendToolResponse({
      functionResponses: [
        {
          id: call.id,
          name: call.name,
          response,
          ...(BLOCKING.has(call.name ?? '') ? {} : { scheduling: FunctionResponseScheduling.WHEN_IDLE }),
        },
      ],
    });
  }
}
