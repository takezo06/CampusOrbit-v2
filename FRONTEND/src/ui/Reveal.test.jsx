import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Reveal from './Reveal';

vi.unmock('@/ui/useHold');

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const wait = (ms) => act(() => vi.advanceTimersByTime(ms));
const element = (props) => <Reveal label="Loading…" skeleton={<i data-testid="shape" />} {...props}><p>Content</p></Reveal>;
const shape = () => screen.queryByTestId('shape');
const content = () => screen.queryByText('Content');

it('shows the skeleton the first time a page is opened, lets it leave, and is instant after that', () => {
  const first = render(element({ page: 'one' }));
  expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  expect(content()).not.toBeInTheDocument();

  wait(600);
  expect(content()).toBeInTheDocument();
  expect(shape().closest('[data-leaving]')).toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();

  wait(900);
  expect(shape()).not.toBeInTheDocument();
  first.unmount();

  render(element({ page: 'one' }));
  expect(content()).toBeInTheDocument();
  expect(shape()).not.toBeInTheDocument();
});

it('shows the skeleton again when the page was left before it could be seen', () => {
  const first = render(element({ page: 'two' }));
  wait(100);
  first.unmount();
  render(element({ page: 'two' }));
  expect(content()).not.toBeInTheDocument();
});

it('keeps the skeleton for as long as loading takes', () => {
  const { rerender } = render(element({ page: 'three', isReady: false }));
  wait(5000);
  expect(content()).not.toBeInTheDocument();
  rerender(element({ page: 'three' }));
  expect(content()).toBeInTheDocument();
  expect(shape()).toBeInTheDocument();
});

it('does not animate away a skeleton that nobody saw', () => {
  const { rerender } = render(element({ isReady: false }));
  wait(100);
  rerender(element({ isReady: true }));
  expect(content()).toBeInTheDocument();
  expect(shape()).not.toBeInTheDocument();
});
