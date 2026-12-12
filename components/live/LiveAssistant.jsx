'use client';
import Icon from '@/components/Icon';
import { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import DocumentView from '../DocumentView';
import Loading from '../Loading';
import { MicRecorder, AudioPlayer } from './audio';
import { SYSTEM_PROMPT, FUNCTIONS, TARGETS, docToText, isBackgroundTool } from './agent';
import { highlight, startTour } from '../tour';
import { api } from '@/lib/api';
import { saveItem, unstash } from '@/lib/storage';
import { printDocument, downloadWord, downloadDataUrl, safeName } from '@/lib/exportDoc';

const STATUS_TEXT = {
  idle: 'לחצי על הכפתור כדי להתחיל לדבר',
  connecting: 'מתחברת…',
  listening: 'אני מקשיבה, אפשר לדבר',
  speaking: 'מדברת…',
  working: 'עובדת על זה…',
  error: 'משהו השתבש',
};

export default function LiveAssistant() {
  const [status, setStatus] = useState('idle');
  const [messages, setMessages] = useState([]);
  const [workspace, setWorkspace] = useState(null); // {type:'document',doc} | {type:'image',...} | {type:'video',...}
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [showAnswers, setShowAnswers] = useState(false);
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const sessionRef = useRef(null);
  const micRef = useRef(null);
  const playerRef = useRef(null);
  const workspaceRef = useRef(null);
  const handleRef = useRef(null);
  const closingRef = useRef(false);
  const paperRef = useRef(null);
  const chatEndRef = useRef(null);
  const speakingRef = useRef(false);
  const answersRef = useRef(false);
  const reconnectsRef = useRef(0);
  const modelRef = useRef(null);

  workspaceRef.current = workspace;
  answersRef.current = showAnswers;

  // Document handed over from the wizard ("continue with voice").
  useEffect(() => {
    const doc = unstash('live-doc');
    if (doc) setWorkspace({ type: 'document', doc });
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages]);

  function flash(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  }

  // Transcript: consecutive fragments from the same speaker join one bubble.
  function addText(role, fragment, final = false) {
    setMessages((m) => {
      const last = m[m.length - 1];
      if (last && last.role === role && !last.final) {
        const copy = m.slice(0, -1);
        copy.push({ ...last, text: last.text + fragment, final });
        return copy;
      }
      if (!fragment.trim()) return m;
      return [...m, { role, text: fragment, final }];
    });
  }
  function closeBubbles() {
    setMessages((m) => m.map((x) => (x.final ? x : { ...x, final: true })));
  }

  function sendText(t) {
    const s = sessionRef.current;
    if (!s) return;
    try {
      s.sendRealtimeInput({ text: t });
    } catch {
      s.sendClientContent({ turns: [{ role: 'user', parts: [{ text: t }] }], turnComplete: true });
    }
  }

  // ---------------------------------------------------------------- tools

  async function runTool(name, args) {
    const ws = workspaceRef.current;
    const needDoc = () => {
      if (ws?.type !== 'document') throw new Error('אין מסמך על המסך כרגע.');
      return ws.doc;
    };
    switch (name) {
      case 'create_document': {
        const doc = await api.createDocument(args);
        setWorkspace({ type: 'document', doc });
        setShowAnswers(false);
        return { shown_on_screen: true, document: docToText(doc), note: doc.note || undefined };
      }
      case 'edit_document': {
        const doc = await api.editDocument(needDoc(), args.instruction);
        setWorkspace({ type: 'document', doc });
        return { shown_on_screen: true, document: docToText(doc) };
      }
      case 'view_screen': {
        if (!ws) return { screen: 'המסך ריק — עדיין לא נוצר כלום.' };
        if (ws.type === 'document') return { screen: 'מסמך', answers_visible: answersRef.current, document: docToText(ws.doc) };
        if (ws.type === 'image') return { screen: 'תמונה', description: ws.description, style: ws.style };
        return { screen: 'סרטון', description: ws.description, ready: Boolean(ws.video) };
      }
      case 'check_document': {
        const check = await api.checkDocument(needDoc());
        return check;
      }
      case 'create_image': {
        const params = { description: args.description, style: args.style || 'illustration', aspect: args.aspect || '1:1' };
        const image = await api.image(params);
        setWorkspace({ type: 'image', ...params, image });
        return { shown_on_screen: true };
      }
      case 'add_image_to_document': {
        const doc = needDoc();
        const image = await api.image({
          description: args.description || doc.imagePrompt || `Header illustration about: ${doc.meta?.topic || doc.title}`,
          style: 'illustration',
          aspect: '16:9',
          fast: true,
        });
        setWorkspace({ type: 'document', doc: { ...doc, image } });
        return { shown_on_screen: true };
      }
      case 'create_video': {
        const params = { description: args.description, style: args.style || 'animation' };
        setWorkspace({ type: 'video', ...params, seconds: 0 });
        api
          .video(params, (sec) => setWorkspace((w) => (w?.type === 'video' && !w.video ? { ...w, seconds: sec } : w)))
          .then((video) => {
            setWorkspace({ type: 'video', ...params, video });
            sendText('[הודעת מערכת: הסרטון מוכן ומוצג על המסך. ספרי למורה בקצרה.]');
          })
          .catch((e) => {
            setWorkspace(null);
            sendText(`[הודעת מערכת: יצירת הסרטון נכשלה: ${e.message}]`);
          });
        return { started: true, note: 'הסרטון בהכנה, 1–3 דקות. תקבלי הודעה כשיהיה מוכן.' };
      }
      case 'ask_confirmation': {
        setConfirm({ question: args.question, options: args.options?.length ? args.options : ['כן', 'לא'] });
        return { shown_on_screen: true, note: 'התשובה תגיע כשהמורה תלחץ או תדבר.' };
      }
      case 'point_at': {
        const ok = highlight(TARGETS[args.target] || '', 'כאן', args.text || '');
        return ok ? { pointed: true } : { pointed: false, reason: 'הכפתור לא מוצג כרגע במסך' };
      }
      case 'do_action':
        return doAction(args.action);
      default:
        return { error: `unknown tool ${name}` };
    }
  }

  async function doAction(action) {
    const ws = workspaceRef.current;
    switch (action) {
      case 'print':
        if (ws?.type !== 'document') return { done: false, reason: 'אין מסמך להדפסה' };
        setTimeout(printDocument, 300);
        return { done: true };
      case 'download_word':
        if (ws?.type !== 'document') return { done: false, reason: 'אין מסמך' };
        downloadWord(paperRef.current, ws.doc.title);
        return { done: true };
      case 'download_image':
        if (ws?.type !== 'image') return { done: false, reason: 'אין תמונה' };
        downloadDataUrl(ws.image, `${safeName(ws.description)}.png`);
        return { done: true };
      case 'save':
        await saveCurrent();
        return { done: true };
      case 'show_answers':
        setShowAnswers(true);
        return { done: true };
      case 'hide_answers':
        setShowAnswers(false);
        return { done: true };
      case 'clear_screen':
        setWorkspace(null);
        return { done: true };
      default:
        return { done: false };
    }
  }

  async function saveCurrent() {
    const ws = workspaceRef.current;
    if (!ws) return;
    if (ws.type === 'document') await saveItem({ type: 'document', title: ws.doc.title, doc: ws.doc });
    else if (ws.type === 'image') await saveItem({ type: 'image', title: ws.description.slice(0, 50), ...ws });
    else if (ws.video) await saveItem({ type: 'video', title: ws.description.slice(0, 50), ...ws });
    flash('נשמר בתיקייה שלך');
  }

  const TOOL_LABELS = {
    create_document: 'מכינה את המסמך…',
    edit_document: 'מתקנת…',
    check_document: 'בודקת טעויות…',
    create_image: 'מציירת…',
    add_image_to_document: 'מציירת איור לדף…',
  };

  const runningRef = useRef(0);

  // All calls run at once; each answers as soon as it is done (as in Google's
  // Live API example). Background tools get scheduling WHEN_IDLE so the
  // assistant reports the result when it finishes its current sentence.
  function onToolCall(calls) {
    for (const call of calls) {
      runningRef.current += 1;
      if (TOOL_LABELS[call.name]) setBusy(TOOL_LABELS[call.name]);
      (async () => {
        let response;
        try {
          response = await runTool(call.name, call.args || {});
        } catch (e) {
          response = { error: e.message };
        }
        if (isBackgroundTool(call.name)) response = { ...response, scheduling: 'WHEN_IDLE' };
        runningRef.current -= 1;
        if (!runningRef.current) setBusy(null);
        try {
          sessionRef.current?.sendToolResponse({ functionResponses: [{ id: call.id, name: call.name, response }] });
        } catch (e) {
          console.error(e);
        }
      })();
    }
  }

  // ---------------------------------------------------------------- session

  // Opens one Live session and waits for the server to accept the setup.
  // Resolves { session } on success, or { reason } if the server closed it first.
  function tryConnect(token, model, voice) {
    return new Promise((resolve) => {
      let accepted = false;
      let settled = false;
      const done = (v) => {
        if (!settled) {
          settled = true;
          resolve(v);
        }
      };
      const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: 'v1beta' } });
      const config = {
        responseModalities: [Modality.AUDIO],
        systemInstruction: SYSTEM_PROMPT,
        tools: [{ functionDeclarations: FUNCTIONS }],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        // As in the Live API quickstart: keep long conversations inside the context window.
        contextWindowCompression: { triggerTokens: 25600, slidingWindow: { targetTokens: 12800 } },
        sessionResumption: handleRef.current ? { handle: handleRef.current } : {},
      };
      if (voice) config.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } };
      let session = null;
      const timer = setTimeout(() => {
        try {
          session?.close();
        } catch {}
        done({ reason: 'timeout' });
      }, 15000);
      ai.live
        .connect({
          model,
          config,
          callbacks: {
            onmessage: (msg) => {
              if (!accepted) {
                accepted = true;
                clearTimeout(timer);
                // session is set by now: messages only arrive after connect() resolves.
                done({ session });
              }
              if (!msg.setupComplete) onMessage(msg);
            },
            onerror: (e) => {
              console.error('live error', e);
              if (!accepted) {
                clearTimeout(timer);
                done({ reason: e?.message || 'error' });
              } else setError('החיבור לעוזרת נפל. לחצי שוב על הכפתור כדי להתחבר מחדש.');
            },
            onclose: (e) => {
              if (!accepted) {
                clearTimeout(timer);
                done({ reason: `${e?.code || ''} ${e?.reason || ''}`.trim() || 'closed' });
                return;
              }
              onSessionClosed(e);
            },
          },
        })
        .then((s) => {
          session = s;
        })
        .catch((e) => {
          clearTimeout(timer);
          done({ reason: e?.message || 'connect failed' });
        });
    });
  }

  function onSessionClosed(e) {
    sessionRef.current = null;
    if (closingRef.current) return;
    // Server asked us to move on (time limit) — resume quietly with the saved handle.
    if (handleRef.current && reconnectsRef.current < 3) {
      reconnectsRef.current += 1;
      connect(true).catch(() => fail('החיבור נותק. לחצי על הכפתור כדי להמשיך.'));
    } else {
      fail(e?.reason ? `החיבור נסגר: ${e.reason}` : 'החיבור נסגר. לחצי על הכפתור כדי להתחיל שוב.');
    }
  }

  async function connect(isResume = false) {
    setStatus('connecting');
    setError('');
    const { token, models, voice } = await api.liveToken();
    // The model that worked last time goes first.
    const order = modelRef.current ? [modelRef.current, ...models.filter((m) => m !== modelRef.current)] : models;
    let session = null;
    let lastReason = '';
    for (const model of order) {
      const r = await tryConnect(token, model, voice);
      if (r.session) {
        session = r.session;
        modelRef.current = model;
        break;
      }
      lastReason = r.reason || '';
      console.warn(`live model ${model} failed:`, lastReason);
      if (!/not found|not supported|unsupported|does not exist|invalid model|1008/i.test(lastReason)) break;
    }
    if (!session) {
      throw new Error(
        /not found|not supported|unsupported/i.test(lastReason)
          ? 'העוזרת הקולית עדיין לא זמינה במפתח של האתר. אפשר בינתיים להשתמש בכלים שבדף הבית.'
          : 'לא הצלחתי להתחבר לעוזרת. נסי שוב בעוד רגע.',
      );
    }
    sessionRef.current = session;
    setStatus('listening');

    if (!isResume) {
      const ws = workspaceRef.current;
      if (ws?.type === 'document') {
        sendText(`[הודעת מערכת: המורה הגיעה עם מסמך שכבר מוצג על המסך:\n${docToText(ws.doc)}\nברכי אותה בקצרה ושאלי מה לשנות בו.]`);
      } else {
        sendText('[הודעת מערכת: השיחה התחילה. ברכי את המורה במשפט קצר וחם ושאלי מה נכין היום.]');
      }
    }
  }

  function onMessage(msg) {
    if (msg.serverContent?.turnComplete) reconnectsRef.current = 0;
    if (msg.sessionResumptionUpdate?.resumable && msg.sessionResumptionUpdate.newHandle) {
      handleRef.current = msg.sessionResumptionUpdate.newHandle;
    }
    if (msg.goAway) {
      // The server will close soon; onclose reconnects using the handle.
    }
    const sc = msg.serverContent;
    if (sc) {
      if (sc.interrupted) playerRef.current?.interrupt();
      for (const p of sc.modelTurn?.parts || []) {
        if (p.inlineData?.data && (p.inlineData.mimeType || '').startsWith('audio')) {
          playerRef.current?.play(p.inlineData.data, p.inlineData.mimeType);
        }
      }
      if (sc.inputTranscription?.text) addText('user', sc.inputTranscription.text);
      if (sc.outputTranscription?.text) addText('ai', sc.outputTranscription.text);
      if (sc.turnComplete || sc.generationComplete) closeBubbles();
    }
    if (msg.toolCallCancellation?.ids?.length) setBusy(null);
    if (msg.toolCall?.functionCalls?.length) {
      closeBubbles();
      onToolCall(msg.toolCall.functionCalls);
    }
  }

  function fail(message) {
    setError(message);
    setStatus('error');
    stopAudio();
  }

  async function start() {
    closingRef.current = false;
    handleRef.current = null;
    reconnectsRef.current = 0;
    try {
      playerRef.current = new AudioPlayer((on) => {
        speakingRef.current = on;
        setStatus((s) => (s === 'listening' || s === 'speaking' ? (on ? 'speaking' : 'listening') : s));
      });
      await playerRef.current.resume();
      const mic = new MicRecorder(
        (b64) => {
          try {
            sessionRef.current?.sendRealtimeInput({ audio: { data: b64, mimeType: 'audio/pcm;rate=16000' } });
          } catch {}
        },
        (lvl) => setLevel(lvl),
      );
      try {
        await mic.start();
        micRef.current = mic;
      } catch {
        setError('לא קיבלתי גישה למיקרופון. אפשר להקליד בתיבה למטה, או לאשר מיקרופון בהגדרות הדפדפן (ליד שורת הכתובת).');
      }
      await connect(false);
    } catch (e) {
      fail(e.message || 'לא הצלחתי להתחבר לעוזרת.');
    }
  }

  function stopAudio() {
    micRef.current?.stop();
    micRef.current = null;
    playerRef.current?.close();
    playerRef.current = null;
    setLevel(0);
  }

  function stop() {
    closingRef.current = true;
    try {
      sessionRef.current?.close();
    } catch {}
    sessionRef.current = null;
    stopAudio();
    setStatus('idle');
    setBusy(null);
  }

  function toggleMute() {
    const m = !muted;
    setMuted(m);
    if (micRef.current) micRef.current.muted = m;
  }

  function submitText(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    if (!sessionRef.current) {
      setError('קודם לחצי על הכפתור הגדול כדי להתחבר.');
      return;
    }
    addText('user', t, true);
    sendText(t);
    setText('');
  }

  function answerConfirm(option) {
    setConfirm(null);
    addText('user', option, true);
    sendText(`[המורה לחצה: ${option}]`);
  }

  const live = ['listening', 'speaking', 'working'].includes(status);
  const ringScale = 1 + Math.min(level * 3, 0.6);

  // ---------------------------------------------------------------- UI

  return (
    <div className="print-block grid gap-6 lg:grid-cols-[380px_1fr]">
      {/* Conversation */}
      <div className="no-print flex flex-col gap-4">
        <div className="card flex flex-col items-center gap-4 p-6 text-center">
          <button
            data-tour="mic"
            onClick={live ? stop : start}
            disabled={status === 'connecting'}
            style={live && !muted ? { transform: `scale(${ringScale})` } : undefined}
            className={`flex h-32 w-32 items-center justify-center rounded-full text-6xl text-white shadow-xl transition ${
              live ? 'bg-red-500 hover:bg-red-600' : 'pulse-ring bg-brand-500 hover:bg-brand-600'
            }`}
            aria-label={live ? 'לסיים את השיחה' : 'להתחיל לדבר'}
          >
            {status === 'connecting' ? <Icon name="LoaderCircle" size={56} className="animate-spin" /> : live ? <Icon name="CircleStop" size={56} /> : <Icon name="Mic" size={56} />}
          </button>
          <div className="text-xl font-bold">{busy || STATUS_TEXT[status]}</div>
          {live ? (
            <div className="flex gap-2">
              <button className="btn-secondary !px-4 !py-2 !text-base" onClick={toggleMute}>
                {muted ? <><Icon name="MicOff" /> המיקרופון כבוי</> : <><Icon name="MicOff" /> להשתיק</>}
              </button>
              <button className="btn-secondary !px-4 !py-2 !text-base" onClick={() => playerRef.current?.interrupt()}>
                <Icon name="VolumeX" /> שקט
              </button>
            </div>
          ) : (
            <p className="text-gray-600">למשל: ״תכיני לי מבחן לכיתה ג׳ על לוח הכפל, עשר שאלות״</p>
          )}
          {error ? <div className="flex w-full items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-right text-red-800"><Icon name="TriangleExclamationPoint" /> {error}</div> : null}
        </div>

        <div data-tour="chat" className="card flex min-h-[260px] flex-1 flex-col p-4">
          <div className="mb-2 font-bold text-gray-500">השיחה</div>
          <div className="flex max-h-[45vh] flex-1 flex-col gap-2 overflow-y-auto">
            {!messages.length ? <div className="text-gray-400">כאן יופיע מה שנאמר בשיחה.</div> : null}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[90%] rounded-2xl px-4 py-2 text-lg ${
                  m.role === 'user' ? 'self-start bg-sky-100 text-sky-950' : 'self-end bg-orange-100 text-orange-950'
                }`}
              >
                {m.text}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={submitText} className="mt-3 flex gap-2">
            <input
              data-tour="text-input"
              className="min-w-0 flex-1 rounded-2xl border-2 border-gray-200 px-4 py-2 text-lg focus:border-brand-500 focus:outline-none"
              placeholder="אפשר גם להקליד כאן…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button className="btn-primary !px-4" type="submit">
              שלחי
            </button>
          </form>
        </div>
      </div>

      {/* Workspace */}
      <div className="relative space-y-4">
        {confirm ? (
          <div className="no-print card border-2 border-brand-500 p-5">
            <div className="mb-3 text-xl font-bold">{confirm.question}</div>
            <div className="flex flex-wrap gap-2">
              {confirm.options.map((o) => (
                <button key={o} className="btn-primary" onClick={() => answerConfirm(o)}>
                  {o}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {workspace ? (
          <div className="no-print flex flex-wrap gap-2">
            {workspace.type === 'document' ? (
              <>
                <button data-tour="print" className="btn-secondary !py-2 !text-base" onClick={printDocument}>
                  <Icon name="Printer" /> הדפסה / PDF
                </button>
                <button data-tour="word" className="btn-secondary !py-2 !text-base" onClick={() => downloadWord(paperRef.current, workspace.doc.title)}>
                  <Icon name="FileDown" /> לוורד
                </button>
                <label data-tour="answers" className="btn-secondary cursor-pointer !py-2 !text-base">
                  <input type="checkbox" className="h-5 w-5 accent-orange-500" checked={showAnswers} onChange={(e) => setShowAnswers(e.target.checked)} />
                  תשובות
                </label>
              </>
            ) : null}
            {workspace.type === 'image' ? (
              <button data-tour="download" className="btn-secondary !py-2 !text-base" onClick={() => downloadDataUrl(workspace.image, `${safeName(workspace.description)}.png`)}>
                <Icon name="Download" /> הורדת התמונה
              </button>
            ) : null}
            {workspace.type === 'video' && workspace.video ? (
              <a data-tour="download" className="btn-secondary !py-2 !text-base" href={workspace.video} download="סרטון.mp4">
                <Icon name="Download" /> הורדת הסרטון
              </a>
            ) : null}
            <button data-tour="save" className="btn-primary !py-2 !text-base" onClick={saveCurrent}>
              <Icon name="Save" /> שמירה
            </button>
          </div>
        ) : null}

        <div data-tour="workspace" className={`min-h-[420px] ${busy ? 'opacity-60' : ''}`}>
          {busy && !workspace ? (
            <div className="card">
              <Loading text={busy} />
            </div>
          ) : null}
          {!workspace && !busy ? (
            <div className="card flex h-full min-h-[420px] flex-col items-center justify-center gap-3 p-8 text-center text-gray-500">
              <Icon name="WandSparkles" size={72} strokeWidth={1.5} className="text-brand-500" />
              <div className="text-2xl font-bold text-gray-700">כאן תופיע העבודה</div>
              <p className="max-w-md text-lg">ספרי לעוזרת מה צריך — דף עבודה, מבחן, סיפור, תמונה או סרטון — והיא תכין, תראה לך כאן ותתקן לפי מה שתגידי.</p>
              <button className="btn-soft mt-2" onClick={() => startTour('live')}>
                <Icon name="CircleQuestionMark" /> איך זה עובד?
              </button>
            </div>
          ) : null}
          {workspace?.type === 'document' ? <DocumentView ref={paperRef} doc={workspace.doc} showAnswers={showAnswers} /> : null}
          {workspace?.type === 'image' ? (
            <div className="card flex items-center justify-center p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={workspace.image} alt={workspace.description} className="max-h-[70vh] rounded-2xl object-contain" />
            </div>
          ) : null}
          {workspace?.type === 'video' ? (
            workspace.video ? (
              <div className="card p-3">
                <video src={workspace.video} controls autoPlay className="w-full rounded-2xl bg-black" />
              </div>
            ) : (
              <div className="card">
                <Loading messages={['מכינה את הסרטון…', 'סרטון לוקח 1–3 דקות…', 'אפשר להמשיך לדבר בינתיים']} seconds={workspace.seconds} />
              </div>
            )
          ) : null}
        </div>
      </div>

      {toast ? <div className="no-print fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-gray-900 px-6 py-3 text-lg text-white shadow-xl"><span className="flex items-center gap-2"><Icon name="CircleCheck" className="text-emerald-400" />{toast}</span></div> : null}
    </div>
  );
}
