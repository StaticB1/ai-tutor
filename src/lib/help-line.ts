/** One sentence explaining how much help remains before the full answer opens. */
export function helpLine(helpLeft: number): string {
  const left = Math.max(0, Math.floor(helpLeft));
  if (left === 0) return "You have used every hint, so you can open the answer now.";
  if (left === 1) return "The answer opens after 1 more hint or worked step.";
  return `The answer opens after ${left} more hints or worked steps.`;
}
