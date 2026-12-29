import { useRef } from 'react';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { play } from './motion';
import { useReorder } from './useReorder';

vi.mock('./motion', () => ({ play: vi.fn(() => null) }));

function List({ order }) {
  const list = useRef(null);
  useReorder(list, order);
  return <ul ref={list}>{order.map((key) => <li key={key} data-key={key}>{key}</li>)}</ul>;
}

/** What moved, as { key: its first position and opacity }. */
const moves = () => Object.fromEntries(play.mock.calls.map(([element, { transform, opacity }]) => [
  element.dataset.key,
  opacity ? `${transform[0]} from ${opacity[0]}` : transform[0],
]));

beforeEach(() => {
  play.mockReset().mockReturnValue(null);
  // jsdom has no layout, so every row is 100px tall.
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function offsetTop() {
    return this.dataset.key ? [...this.parentNode.children].indexOf(this) * 100 : 0;
  });
});

afterEach(() => {
  delete window.ResizeObserver;
});

it('moves nothing on the first render or when the order stays the same', () => {
  const { rerender } = render(<List order={['a', 'b']} />);
  rerender(<List order={['a', 'b']} />);
  expect(play).not.toHaveBeenCalled();
});

it('glides the children that changed place and leaves the others still', () => {
  const { rerender } = render(<List order={['a', 'b', 'c']} />);
  rerender(<List order={['b', 'a', 'c']} />);
  expect(moves()).toEqual({ b: 'translate(0px, 100px)', a: 'translate(0px, -100px)' });
  expect(play.mock.calls[0][1].transform.at(-1)).toBe('none');
});

it('slides in a new child while the others move aside', () => {
  const { rerender } = render(<List order={['a']} />);
  rerender(<List order={['new', 'a']} />);
  expect(moves()).toEqual({ new: 'translateY(-24px) from 0', a: 'translate(0px, -100px)' });
});

it('carries on from where a child is on screen when the order changes again', () => {
  const cancel = vi.fn();
  play.mockReturnValue({ cancel, finished: new Promise(() => {}) });
  const { rerender } = render(<List order={['a', 'b']} />);
  rerender(<List order={['b', 'a']} />);

  // Half way: a is still 40px above its new place.
  vi.stubGlobal('DOMMatrixReadOnly', class { m41 = 0; m42 = -40; });
  const styleOf = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) =>
    element.dataset.key === 'a' ? { transform: 'matrix(1, 0, 0, 1, 0, -40)', opacity: '1' } : styleOf(element));
  play.mockClear();
  rerender(<List order={['a', 'b']} />);
  expect(cancel).toHaveBeenCalled();
  expect(moves().a).toBe('translate(0px, 60px)');
});

it('leaves no styles behind, so that pressing a card still works', async () => {
  play.mockReturnValue({ cancel: vi.fn(), finished: Promise.resolve() });
  const { rerender, getByText } = render(<List order={['a']} />);
  rerender(<List order={['new', 'a']} />);
  getByText('new').style.transform = 'none'; // As Motion does at the end
  await vi.waitFor(() => expect(getByText('new').style.transform).toBe(''));
});

it('measures again when something in the list changes size', () => {
  let onResize;
  window.ResizeObserver = class {
    constructor(callback) { onResize = callback; }
    observe() {}
    disconnect() {}
  };
  const { rerender } = render(<List order={['a', 'b']} />);
  HTMLElement.prototype.__lookupGetter__('offsetTop').mockImplementation(function offsetTop() {
    return this.dataset.key ? [...this.parentNode.children].indexOf(this) * 300 : 0;
  });
  onResize();
  rerender(<List order={['b', 'a']} />);
  expect(moves().b).toBe('translate(0px, 300px)');
});
