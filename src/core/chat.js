// Finds the question a chatbot is asking. Pure logic, no DOM access.
const QUESTION_START = /^(please\s+)?(what|which|how|when|where|why|who|do|does|did|are|is|have|has|can|will|would|enter|provide|share|mention|select|choose|tell|specify)\b/i;
const MIN_LENGTH = 4;

/**
 * Returns the newest question in a chat transcript (oldest message first). A line counts when it ends with "?"
 * or starts with a question word or instruction such as "Enter". Returns '' when there is none.
 * @param {string} text visible text of the chat
 * @returns {string}
 */
export function latestQuestion(text) {
  const lines = String(text || '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= MIN_LENGTH);
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].endsWith('?') || QUESTION_START.test(lines[i])) return lines[i];
  }
  return '';
}
