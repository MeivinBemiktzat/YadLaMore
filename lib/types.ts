export type ToolId = 'worksheet' | 'test' | 'cards' | 'story' | 'image';
export type TextToolId = Exclude<ToolId, 'image'>;

export const QUESTION_KINDS = [
  'open', 'choice', 'truefalse', 'fill', 'match', 'math', 'count', 'trace', 'draw',
] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];

export interface Question {
  id: string;
  kind: QuestionKind;
  text: string;
  /** Printed answer for the teacher's page. */
  answer: string;
  /** Tests only. */
  points?: number;
  /** open */
  lines?: number;
  /** choice */
  options?: string[];
  /** match: `right` is printed in order, `left` is printed shuffled. */
  pairs?: { right: string; left: string }[];
  /** math */
  exercises?: { expression: string; answer: string }[];
  /** count */
  rows?: { emoji: string; count: number }[];
  /** trace */
  trace?: string;
}

export interface Section {
  id: string;
  title: string;
  instructions: string;
  questions: Question[];
}

export interface Card {
  id: string;
  front: string;
  back: string;
  emoji: string;
}

export interface TextDoc {
  type: TextToolId;
  title: string;
  grade: string;
  topic: string;
  intro: string;
  sections: Section[];
  cards: Card[];
  paragraphs: string[];
  /** Short description the illustration is generated from. */
  imageIdea: string;
  /** data: URL. Never sent to the text model. */
  image?: string;
}

export interface ImageDoc {
  type: 'image';
  title: string;
  prompt: string;
  style: ImageStyle;
  image: string;
}

export type AnyDoc = TextDoc | ImageDoc;
export type ImageStyle = 'color' | 'coloring' | 'photo';

export interface SavedDoc {
  id: string;
  doc: AnyDoc;
  /** false = automatic draft, true = the user pressed "save". */
  saved: boolean;
  updatedAt: number;
}

export interface CreateRequest {
  tool: TextToolId;
  grade: string;
  topic: string;
  kind?: string;
  count?: number;
  difficulty?: string;
}

export interface QualityReport {
  ok: boolean;
  issues: { where: string; problem: string; fix: string }[];
}
