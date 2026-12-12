// Small fetch helpers for the browser. Errors always carry a friendly Hebrew message.

async function post(url, body) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('אין חיבור לאינטרנט, או שהסינון חוסם את האתר. בדקי את החיבור ונסי שוב.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'משהו השתבש. נסי שוב.');
  return data;
}

export const api = {
  createDocument: (params) => post('/api/document', { action: 'create', params }).then((d) => d.doc),
  editDocument: (doc, instruction) => post('/api/document', { action: 'edit', doc, instruction }).then((d) => d.doc),
  checkDocument: (doc) => post('/api/document', { action: 'check', doc }).then((d) => d.check),
  image: (params) => post('/api/image', params).then((d) => d.image),
  startVideo: (params) => post('/api/video', params),
  liveToken: () => post('/api/live-token', {}),
  async videoStatus(op) {
    const res = await fetch(`/api/video?op=${encodeURIComponent(op)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'משהו השתבש.');
    return data;
  },
  /** Starts a video and resolves when it is ready (polls every 8 seconds). */
  async video(params, onTick) {
    const started = Date.now();
    const first = await this.startVideo(params);
    if (first.done) return first.file;
    const { operation } = first;
    for (;;) {
      await new Promise((r) => setTimeout(r, 8000));
      onTick?.(Math.round((Date.now() - started) / 1000));
      const s = await this.videoStatus(operation);
      if (s.done) return s.file;
      if (Date.now() - started > 8 * 60 * 1000) throw new Error('הסרטון לוקח יותר מדי זמן. נסי שוב מאוחר יותר.');
    }
  },
};
