'use client';
import { useEffect, useRef } from 'react';

/** Text the teacher can fix by clicking on it. Read-only without `onCommit`. */
export function Editable({ value, onCommit, label }: { value: string; onCommit?: (text: string) => void; label: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.textContent !== value) ref.current.textContent = value;
  }, [value]);
  if (!onCommit) return <span className="whitespace-pre-line">{value}</span>;
  return (
    <span
      ref={ref}
      className="editable whitespace-pre-line"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      spellCheck={false}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onPaste={(e) => {
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain');
        document.execCommand('insertText', false, text);
      }}
      onBlur={(e) => {
        const text = e.currentTarget.innerText.trim();
        if (text && text !== value) onCommit(text);
        else e.currentTarget.textContent = value;
      }}
    >
      {value}
    </span>
  );
}
