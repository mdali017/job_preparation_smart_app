import { useEffect } from 'react';

const TYPING = 'input, textarea, select, [contenteditable="true"]';

export type ReviewKey = 'next' | 'previous' | 'publish' | 'edit';

export function readReviewKey(
  event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target'>
): ReviewKey | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.target instanceof Element && event.target.closest(TYPING)) return null;
  switch (event.key.toLowerCase()) {
    case 'j':
    case 's':
      return 'next';
    case 'k':
      return 'previous';
    case 'a':
      return 'publish';
    case 'e':
      return 'edit';
    default:
      return null;
  }
}

/**
 * J/S next question, K previous, A publish, E edit. Works on whatever cards are on the
 * page: `data-review-card` marks a card and `data-review-action` its buttons.
 */
export function useReviewShortcuts(): void {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const key = readReviewKey(event);
      if (!key) return;
      const cards = [...document.querySelectorAll<HTMLElement>('[data-review-card]')];
      const current = cards.findIndex((card) => card.contains(document.activeElement));
      if (key === 'next' || key === 'previous') {
        const step = key === 'next' ? 1 : -1;
        const target = cards[current === -1 ? 0 : current + step];
        if (!target) return;
        event.preventDefault();
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      const button = cards[current]?.querySelector<HTMLButtonElement>(
        `[data-review-action="${key}"]:not(:disabled)`
      );
      if (!button) return;
      event.preventDefault();
      button.click();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);
}
