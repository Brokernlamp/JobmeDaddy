// Lets the user drag a saved answer from the panel onto a form field on the page (top frame only).
import { LEARNED_DRAG_TYPE } from '../core/learned.js';
import { isUsable } from './field-dom.js';
import { setValue } from './dom-fill.js';

function isMemoryDrag(event) {
  return Array.from(event.dataTransfer?.types || []).includes(LEARNED_DRAG_TYPE);
}

/** The text field under the pointer that can take a dropped answer, or null. Panel controls never match. */
function dropTargetAt(event) {
  const field = event.target?.closest?.('input, textarea');
  if (!field || field.type === 'file' || !isUsable(field)) return null;
  return field;
}

export function startMemoryDrop() {
  document.addEventListener(
    'dragover',
    (event) => {
      if (!isMemoryDrag(event) || !dropTargetAt(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    },
    true,
  );

  document.addEventListener(
    'drop',
    (event) => {
      if (!isMemoryDrag(event)) return;
      const field = dropTargetAt(event);
      if (!field) return;
      event.preventDefault();
      event.stopPropagation();
      setValue(field, event.dataTransfer.getData(LEARNED_DRAG_TYPE));
      field.focus();
    },
    true,
  );
}
