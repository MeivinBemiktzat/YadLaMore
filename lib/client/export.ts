import { LETTERS, matchSeed, shuffled } from '../shuffle';
import { answerText } from '../answers';
import type { AnyDoc, Question, TextDoc } from '../types';

export type View = 'student' | 'teacher';

export const fileName = (doc: AnyDoc, view: View = 'student') =>
  `${doc.title.replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 60) || 'יד למורה'}${view === 'teacher' ? ' - תשובות' : ''}`;

export function download(data: Blob | string, name: string) {
  const url = typeof data === 'string' ? data : URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  if (typeof data !== 'string') setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Each on-screen A4 page becomes one PDF page, so Hebrew looks exactly the same. */
export async function exportPdf(pages: HTMLElement[], name: string) {
  if (!pages.length) throw new Error('הדף עדיין לא מוכן. נסה שוב בעוד רגע.');
  const [{ toCanvas, getFontEmbedCSS }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
  await document.fonts.ready;
  const fontEmbedCSS = await getFontEmbedCSS(pages[0]);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  for (const [i, page] of pages.entries()) {
    const options = { pixelRatio: 2, backgroundColor: '#ffffff', fontEmbedCSS, width: 794, height: 1123 };
    // Safari paints embedded fonts and images only from the second pass on.
    if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) await toCanvas(page, options);
    const canvas = await toCanvas(page, options);
    if (i) pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  }
  download(pdf.output('blob'), `${name}.pdf`);
}

export async function exportWord(doc: TextDoc, view: View) {
  const d = await import('docx');
  const font = 'Arial';
  type RunOptions = { bold?: boolean; size?: number; color?: string };
  const run = (text: string, o: RunOptions = {}) =>
    new d.TextRun({ text, rightToLeft: true, font, size: o.size ?? 26, sizeComplexScript: o.size ?? 26, bold: o.bold, boldComplexScript: o.bold, color: o.color });
  const p = (text: string, o: RunOptions & { after?: number; center?: boolean; keepNext?: boolean } = {}) =>
    new d.Paragraph({
      bidirectional: true,
      alignment: o.center ? d.AlignmentType.CENTER : d.AlignmentType.START,
      spacing: { after: o.after ?? 120 },
      keepNext: o.keepNext,
      children: text.split('\n').flatMap((line, i) => (i ? [new d.TextRun({ break: 1 }), run(line, o)] : [run(line, o)])),
    });
  const none = { style: d.BorderStyle.NONE, size: 0, color: 'auto' } as const;
  const line = { style: d.BorderStyle.SINGLE, size: 6, color: '999999' } as const;
  const noBorders = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
  const table = (rows: string[][], bordered = false, size = 28) =>
    new d.Table({
      visuallyRightToLeft: true,
      width: { size: 100, type: d.WidthType.PERCENTAGE },
      borders: bordered ? undefined : noBorders,
      rows: rows.map(
        (cells) =>
          new d.TableRow({
            cantSplit: true,
            children: cells.map(
              (c) =>
                new d.TableCell({
                  margins: { top: 120, bottom: 120, left: 120, right: 120 },
                  width: { size: 100 / cells.length, type: d.WidthType.PERCENTAGE },
                  children: [p(c, { size, after: 0 })],
                }),
            ),
          }),
      ),
    });
  // Table rows, because Word merges the borders of consecutive empty paragraphs.
  const writingLines = (count: number) =>
    new d.Table({
      visuallyRightToLeft: true,
      width: { size: 100, type: d.WidthType.PERCENTAGE },
      borders: { ...noBorders, bottom: line, insideHorizontal: line },
      rows: Array.from(
        { length: count },
        () =>
          new d.TableRow({
            height: { value: 500, rule: d.HeightRule.EXACT },
            children: [new d.TableCell({ width: { size: 100, type: d.WidthType.PERCENTAGE }, children: [p('', { after: 0 })] })],
          }),
      ),
    });

  const body: (InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>)[] = [];

  const addQuestion = (q: Question, n: number) => {
    const points = q.points ? ` (${q.points} נק׳)` : '';
    body.push(p(`${n}. ${q.text}${points}`, { bold: true, keepNext: q.kind !== 'fill' }));
    if (q.kind === 'open') body.push(writingLines(q.lines ?? 3));
    if (q.kind === 'choice') q.options?.forEach((o, i) => body.push(p(`${LETTERS[i]}. ${o}`, { after: 60 })));
    if (q.kind === 'truefalse') body.push(p('נכון  /  לא נכון'));
    if (q.kind === 'match' && q.pairs) {
      const left = shuffled(q.pairs, matchSeed(q.pairs));
      body.push(table(q.pairs.map((pair, i) => [`${i + 1}. ${pair.right}`, '', `${LETTERS[i]}. ${left[i].item.left}`])));
    }
    if (q.kind === 'math' && q.exercises) {
      const cells = q.exercises.map((e) => `\u2066${e.expression} = ______\u2069`);
      const rows: string[][] = [];
      for (let i = 0; i < cells.length; i += 3) rows.push([0, 1, 2].map((k) => cells[i + k] ?? ''));
      body.push(table(rows));
    }
    if (q.kind === 'count') body.push(table((q.rows ?? []).map((r) => [Array(r.count).fill(r.emoji).join(' '), '______']), false, 36));
    if (q.kind === 'trace') body.push(p(Array(4).fill(q.trace).join('     '), { size: 72, color: 'BBBBBB' }));
    if (q.kind === 'draw') body.push(table([['\n\n\n\n\n\n\n']], true));
    body.push(p('', { after: 80 }));
  };

  body.push(p(view === 'teacher' ? `תשובות למורה: ${doc.title}` : doc.title, { bold: true, size: 40, center: true, after: 200 }));

  if (view === 'teacher') {
    let n = 0;
    for (const s of doc.sections) {
      if (s.title) body.push(p(s.title, { bold: true, size: 30 }));
      for (const q of s.questions) body.push(p(`${++n}. ${answerText(q)}${q.points ? ` (${q.points} נק׳)` : ''}`));
    }
  } else {
    if (doc.type === 'worksheet' || doc.type === 'test') {
      body.push(p(`שם: ____________________     תאריך: ______________${doc.type === 'test' ? '     ציון: ______' : ''}`, { after: 240 }));
    }
    if (doc.image) {
      const blob = await (await fetch(doc.image)).blob();
      const size = await createImageBitmap(blob);
      const width = 420;
      body.push(
        new d.Paragraph({
          alignment: d.AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new d.ImageRun({
              type: blob.type === 'image/png' ? 'png' : 'jpg',
              data: await blob.arrayBuffer(),
              transformation: { width, height: Math.round((width * size.height) / size.width) },
            }),
          ],
        }),
      );
    }
    if (doc.intro) body.push(p(doc.intro, { after: 240 }));
    doc.paragraphs.forEach((t) => body.push(p(t, { size: 28, after: 200 })));
    if (doc.cards.length) body.push(table(doc.cards.map((c) => [`${c.emoji} ${c.front}`.trim(), c.back]), true, 32));
    let n = 0;
    for (const s of doc.sections) {
      if (s.title) body.push(p(s.title, { bold: true, size: 32, keepNext: true }));
      if (s.instructions) body.push(p(s.instructions, { keepNext: true }));
      for (const q of s.questions) addQuestion(q, ++n);
    }
  }

  const file = new d.Document({
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } }, children: body }],
  });
  download(await d.Packer.toBlob(file), `${fileName(doc, view)}.docx`);
}
