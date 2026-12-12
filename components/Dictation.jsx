'use client';
import Icon from '@/components/Icon';
import { useEffect, useRef, useState } from 'react';

/** A microphone button that types what the teacher says (Chrome / Edge). */
export default function Dictation({ onText }) {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const rec = useRef(null);

  useEffect(() => {
    setSupported(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition));
  }, []);

  if (!supported) return null;

  function toggle() {
    if (on) {
      rec.current?.stop();
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.lang = 'he-IL';
    r.interimResults = false;
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(' '));
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r;
    r.start();
    setOn(true);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={`btn ${on ? 'bg-red-500 text-white pulse-ring' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'} !px-4`}
      title="להקליט במקום להקליד"
      aria-label="להקליט במקום להקליד"
    >
      {on ? <><Icon name="CircleStop" /> עצרי</> : <><Icon name="Mic" /> להגיד בקול</>}
    </button>
  );
}
