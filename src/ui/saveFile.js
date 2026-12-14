import { gameState } from '../core/GameState.js';

// Save files (ADR-33): the player can keep a copy of the save, or move it to another device.

const fileName = () => {
  const who = (gameState.pet?.name ?? 'egg').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pet';
  const d = new Date();
  return `pixel-pals-${who}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.txt`;
};

/** Give the player the save as a file: the share sheet on phones, a download elsewhere. */
export async function backUpSave() {
  const file = new File([gameState.exportSave()], fileName(), { type: 'text/plain' });
  const touch = window.matchMedia?.('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Pixel Pals save' });
      return 'shared';
    } catch (err) {
      if (err.name === 'AbortError') return 'cancelled';
      // sharing is blocked here: fall back to a download
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

/** Let the player pick a save file. Calls onText(text) when one was chosen. */
export function pickSaveFile(onText) {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.txt,text/plain' });
  input.style.display = 'none';
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.remove();
    if (file) onText(file.size > 5_000_000 ? '' : await file.text());
  });
  input.addEventListener('cancel', () => input.remove());
  document.body.append(input);
  input.click();
}
