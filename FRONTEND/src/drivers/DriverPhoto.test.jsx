import { fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import DriverPhoto from './DriverPhoto';

it('shows the drawing without a photo, and when the photo cannot load', () => {
  const { container, rerender } = render(<DriverPhoto src={null} />);
  expect(container.querySelector('svg')).toBeInTheDocument();

  rerender(<DriverPhoto src="/api/drivers/3/photo?v=1" />);
  expect(container.querySelector('svg')).not.toBeInTheDocument();
  fireEvent.error(container.querySelector('img'));
  expect(container.querySelector('svg')).toBeInTheDocument();
});

it('tries again when the photo is replaced', () => {
  const { container, rerender } = render(<DriverPhoto src="/api/drivers/3/photo?v=1" />);
  fireEvent.error(container.querySelector('img'));
  rerender(<DriverPhoto src="/api/drivers/3/photo?v=2" />);
  expect(container.querySelector('img')).toHaveAttribute('src', '/api/drivers/3/photo?v=2');
});
