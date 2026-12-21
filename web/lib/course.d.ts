export interface Unit { topic: string; change: string; targets: string[] }
export const units: Record<string, Unit>;
export function writingRule(unit: Unit): string;
