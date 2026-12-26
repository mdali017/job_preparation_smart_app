import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useReviewShortcuts } from './reviewShortcuts';

function Cards({ onPublish, onEdit }: { onPublish: (id: number) => void; onEdit: (id: number) => void }) {
  useReviewShortcuts();
  return (
    <>
      <input aria-label="field" />
      {[1, 2].map((id) => (
        <article key={id} data-review-card tabIndex={-1} data-testid={`card-${id}`}>
          <button data-review-action="publish" disabled={id === 2} onClick={() => onPublish(id)}>
            publish
          </button>
          <button data-review-action="edit" onClick={() => onEdit(id)}>
            edit
          </button>
        </article>
      ))}
    </>
  );
}

describe('review shortcuts', () => {
  it('moves between questions and presses their buttons', () => {
    Element.prototype.scrollIntoView = vi.fn();
    const onPublish = vi.fn();
    const onEdit = vi.fn();
    render(<Cards onPublish={onPublish} onEdit={onEdit} />);
    const press = (key: string, target: Element = document.activeElement ?? document.body) =>
      fireEvent.keyDown(target, { key });

    press('a');
    expect(onPublish).not.toHaveBeenCalled();
    press('j');
    expect(screen.getByTestId('card-1')).toHaveFocus();
    press('a');
    expect(onPublish).toHaveBeenCalledWith(1);
    press('s');
    expect(screen.getByTestId('card-2')).toHaveFocus();
    press('a');
    expect(onPublish).toHaveBeenCalledTimes(1);
    press('E');
    expect(onEdit).toHaveBeenCalledWith(2);
    press('k');
    expect(screen.getByTestId('card-1')).toHaveFocus();
  });

  it('leaves typing and browser shortcuts alone', () => {
    const onPublish = vi.fn();
    render(<Cards onPublish={onPublish} onEdit={vi.fn()} />);
    fireEvent.keyDown(screen.getByLabelText('field'), { key: 'j' });
    expect(screen.getByTestId('card-1')).not.toHaveFocus();
    screen.getByTestId('card-1').focus();
    fireEvent.keyDown(screen.getByTestId('card-1'), { key: 'a', ctrlKey: true });
    expect(onPublish).not.toHaveBeenCalled();
  });
});
