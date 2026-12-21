export interface Task {
  lesson: string;
  slot: number;
  skill: string;
  scene: string;
  words: string[];
  prompt: string;
  question: string;
  answer: string;
  options: string[];
  strict: boolean;
  explanation: string;
  fingerprint: string;
}
export type Seen = Pick<Task, 'scene' | 'words' | 'slot' | 'fingerprint'>;
export const lessons: string[], blocks: string[];
export function matchAnswer(t: Task, text: string): boolean;
export function fits(t: Task, history: Seen[]): boolean;
export function skillFor(lesson: string, slot: number): string;
export function renderTask(lesson: string, slot: number, row: string[]): Task;
export function fingerprint(t: Task): string;
