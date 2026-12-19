// Pure heuristics for detecting user-initiated job application submissions across job portals.
// No DOM or chrome access, so it runs under Node tests.

const GENERIC_APPLY_BUTTON = /^(submit(\s+application)?|apply(\s+now|\s+for\s+this\s+job|\s+on\s+company\s+(site|website))?|easy\s+apply|send\s+application)$/i;
const CONFIRMATION_TEXT = /(application\s+(submitted|received|sent)|thank\s+you\s+for\s+applying|thanks\s+for\s+applying|you\s+have\s+(successfully\s+)?applied|successfully\s+submitted)/i;
const ERROR_TEXT = /(not\s+accepted|incomplete\s+information|please\s+answer\s+all|required\s+field|fix\s+the\s+errors|something\s+went\s+wrong)/i;

export function isGenericApplyButtonText(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return GENERIC_APPLY_BUTTON.test(clean);
}

export function isApplyConfirmationText(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean || ERROR_TEXT.test(clean)) return false;
  return CONFIRMATION_TEXT.test(clean);
}
