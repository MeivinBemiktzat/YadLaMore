'use client';
import { forwardRef } from 'react';
import { DynamicIcon, iconNames } from 'lucide-react/dynamic';
import { Check, Square, Star } from 'lucide-react';

const ICON_SET = new Set(iconNames);

/** A picture for an item: a Lucide icon name chosen by the AI. Unknown names are skipped. */
function ItemIcon({ name, size = 22, className = '' }) {
  const n = String(name || '').trim().toLowerCase();
  if (!ICON_SET.has(n)) return null;
  return <DynamicIcon name={n} size={size} strokeWidth={1.75} className={`inline-block align-[-0.2em] ${className}`} aria-hidden="true" />;
}


// Keep math like "3×4=12" or "8×___=16" left-to-right inside Hebrew text.
const MATH_RUN = /([\d_][\d_\s×xX*+\-−–=÷:/.,()]*[\d_])/g;
export function Rich({ children }) {
  const str = children == null ? '' : String(children);
  if (!/\d/.test(str)) return str;
  const parts = str.split(MATH_RUN);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} dir="ltr" style={{ unicodeBidi: 'isolate' }}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

const HEB_LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח'];

function Lines({ n = 2 }) {
  return (
    <div className="mt-1 space-y-0">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="line" />
      ))}
    </div>
  );
}

function Answer({ show, children }) {
  if (!show || !children) return null;
  return <div className="mt-1 rounded-lg bg-emerald-50 px-3 py-1 text-base text-emerald-800"><Check size={16} className="inline-block align-[-0.15em]" /> תשובה: <Rich>{children}</Rich></div>;
}

function shuffleStable(arr, seed) {
  const out = [...arr];
  let s = seed || 7;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function Section({ section, number, showAnswers, isTest }) {
  const items = section.items || [];
  let body;
  switch (section.kind) {
    case 'multiple':
      body = (
        <ol className="list-decimal space-y-4 pr-6">
          {items.map((it, i) => (
            <li key={i}>
              <div className="font-medium">
                {it.icon ? <><ItemIcon name={it.icon} /> </> : null}
                <Rich>{it.text}</Rich>
                {isTest && it.points ? <span className="text-sm text-gray-500"> ({it.points} נק׳)</span> : null}
              </div>
              <div className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                {(it.options || []).map((o, j) => (
                  <div key={j} className={showAnswers && o === it.answer ? 'font-bold text-emerald-700' : ''}>
                    {HEB_LETTERS[j]}. <Rich>{o}</Rich>
                  </div>
                ))}
              </div>
              {showAnswers && !(it.options || []).includes(it.answer) ? <Answer show>{it.answer}</Answer> : null}
            </li>
          ))}
        </ol>
      );
      break;
    case 'truefalse':
      body = (
        <ol className="list-decimal space-y-3 pr-6">
          {items.map((it, i) => (
            <li key={i}>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <span>
                  <Rich>{it.text}</Rich>
                  {isTest && it.points ? <span className="text-sm text-gray-500"> ({it.points} נק׳)</span> : null}
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-gray-600">נכון <Square size={20} /> <span className="w-3" /> לא נכון <Square size={20} /></span>
              </div>
              <Answer show={showAnswers}>{it.answer}</Answer>
            </li>
          ))}
        </ol>
      );
      break;
    case 'fill':
      body = (
        <ol className="list-decimal space-y-3 pr-6">
          {items.map((it, i) => (
            <li key={i}>
              <Rich>{String(it.text || '').replace(/_{2,}/g, ' ______________ ')}</Rich>
              {isTest && it.points ? <span className="text-sm text-gray-500"> ({it.points} נק׳)</span> : null}
              <Answer show={showAnswers}>{it.answer}</Answer>
            </li>
          ))}
        </ol>
      );
      break;
    case 'match': {
      const right = shuffleStable(
        items.map((it) => it.pair || it.answer || ''),
        items.length * 31 + (items[0]?.text?.length || 3),
      );
      body = (
        <div>
          <table className="w-full">
            <tbody>
              {items.map((it, i) => (
                <tr key={i}>
                  <td className="py-2 pl-4 align-top">
                    {i + 1}. {it.icon ? <><ItemIcon name={it.icon} /> </> : null}
                    <Rich>{it.text}</Rich>
                  </td>
                  <td className="w-16 py-2 text-center align-top text-gray-400">______</td>
                  <td className="py-2 pr-4 align-top">
                    {HEB_LETTERS[i] || i + 1}. <Rich>{right[i]}</Rich>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {showAnswers ? (
            <Answer show>{items.map((it, i) => `${i + 1}–${it.pair || it.answer}`).join(' · ')}</Answer>
          ) : null}
        </div>
      );
      break;
    }
    case 'open':
      body = (
        <ol className="list-decimal space-y-4 pr-6">
          {items.map((it, i) => (
            <li key={i}>
              <div>
                {it.icon ? <><ItemIcon name={it.icon} /> </> : null}
                <Rich>{it.text}</Rich>
                {isTest && it.points ? <span className="text-sm text-gray-500"> ({it.points} נק׳)</span> : null}
              </div>
              {showAnswers ? <Answer show>{it.answer}</Answer> : <Lines n={2} />}
            </li>
          ))}
        </ol>
      );
      break;
    case 'draw':
      body = (
        <div className="space-y-4">
          {items.map((it, i) => (
            <div key={i}>
              <div>
                {it.icon ? <><ItemIcon name={it.icon} /> </> : null}
                <Rich>{it.text}</Rich>
              </div>
              <div className="mt-2 h-56 rounded-xl border-2 border-dashed border-gray-300" />
            </div>
          ))}
        </div>
      );
      break;
    case 'cards':
      body = (
        <table className="cards-grid w-full border-collapse">
          <tbody>
            {chunk(items, 2).map((row, r) => (
              <tr key={r}>
                {row.map((it, i) => (
                  <td key={i} className="w-1/2 border-2 border-dashed border-gray-400 p-4 text-center align-middle" style={{ height: 150 }}>
                    {it.icon ? <ItemIcon name={it.icon} size={56} className="mx-auto block" /> : null}
                    <div className="mt-1 text-xl font-bold"><Rich>{it.text}</Rich></div>
                    {showAnswers && it.answer ? <div className="mt-1 text-base text-gray-600"><Rich>{it.answer}</Rich></div> : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
      break;
    case 'text':
      body = (
        <div className="space-y-3">
          {items.map((it, i) => (
            <p key={i}><Rich>{it.text}</Rich></p>
          ))}
        </div>
      );
      break;
    case 'list':
    default:
      body = (
        <ul className="list-disc space-y-2 pr-6">
          {items.map((it, i) => (
            <li key={i}>
              <Rich>{it.text}</Rich>
              {it.answer ? <span className="text-gray-600"> — {it.answer}</span> : null}
            </li>
          ))}
        </ul>
      );
  }

  return (
    <section>
      <h2>
        {isTest || ['multiple', 'truefalse', 'fill', 'match', 'open', 'draw'].includes(section.kind) ? `${number}. ` : ''}
        {section.heading}
      </h2>
      {body}
    </section>
  );
}

function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

const DocumentView = forwardRef(function DocumentView({ doc, showAnswers = false }, ref) {
  if (!doc) return null;
  const isTest = doc.kind === 'test';
  const showNameLine = ['worksheet', 'test'].includes(doc.kind);
  return (
    <div ref={ref} className="paper print-area">
      {doc.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={doc.image} alt="" className="mx-auto mb-4 max-h-56 rounded-xl object-contain" />
      ) : null}
      <h1>{doc.title}</h1>
      {doc.subtitle ? <div className="doc-sub mt-1 text-center text-gray-600">{doc.subtitle}</div> : null}
      {showNameLine ? (
        <div className="doc-name mt-5 flex flex-wrap gap-x-10 gap-y-2 text-base">
          <span>שם: ____________________</span>
          <span>כיתה: ________</span>
          <span>תאריך: ____________</span>
          {isTest ? <span>ציון: ______</span> : null}
        </div>
      ) : null}
      {doc.instructions ? <p className="mt-4 rounded-xl bg-gray-50 px-4 py-2 font-medium">{doc.instructions}</p> : null}
      {(doc.sections || []).map((s, i) => (
        <Section key={i} section={s} number={i + 1} showAnswers={showAnswers} isTest={isTest} />
      ))}
      {showAnswers ? <div className="mt-8 text-center text-sm text-gray-400">— דף תשובות למורה —</div> : null}
      {doc.kind === 'worksheet' ? (
        <div className="mt-10 flex items-center justify-center gap-3 text-2xl font-bold">
          <Star className="text-amber-400" fill="currentColor" /> כל הכבוד! <Star className="text-amber-400" fill="currentColor" />
        </div>
      ) : null}
    </div>
  );
});

export default DocumentView;
