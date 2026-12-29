import { readFileSync } from 'node:fs';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ChoiceGroup from './ChoiceGroup';
import Dialog from './Dialog';
import Page from './Page';
import { useTheme } from './useTheme';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe('ChoiceGroup', () => {
  const options = [
    { value: '1', label: 'Gate 1' },
    { value: '2', label: 'Library', detail: 'Near the flagpole' },
  ];

  function Stops({ onChange, ...props }) {
    const [value, setValue] = useState('');
    const choose = (next) => {
      setValue(next);
      onChange(next);
    };
    return <ChoiceGroup label="Stop" options={options} value={value} onChange={choose} {...props} />;
  }

  it('is chosen by clicking and with the arrow keys', async () => {
    const onChange = vi.fn();
    render(<Stops onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Gate 1' }));
    expect(onChange).toHaveBeenLastCalledWith('1');
    await userEvent.keyboard('{ArrowDown}');
    expect(onChange).toHaveBeenLastCalledWith('2');
    const library = screen.getByRole('radio', { name: 'Library' });
    expect(library).toBeChecked();
    expect(library).toHaveAccessibleDescription('Near the flagpole');
  });

  it('describes the group with its problem and gives ref the first radio', () => {
    const ref = { current: null };
    render(<Stops onChange={vi.fn()} problem="Choose a stop." ref={ref} />);
    expect(screen.getByRole('radiogroup', { name: 'Stop' })).toHaveAccessibleDescription('Choose a stop.');
    expect(ref.current).toBe(screen.getByRole('radio', { name: 'Gate 1' }));
  });
});

describe('Dialog', () => {
  it('is named by its title, starts on Cancel, and gives focus back on Escape', async () => {
    const onClose = vi.fn();
    function Example() {
      const [open, setOpen] = useState(false);
      const close = () => {
        onClose();
        setOpen(false);
      };
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Suspend</button>
          <Dialog
            open={open}
            title="Suspend Sam?"
            onClose={close}
            actions={<><button type="button" onClick={close}>Cancel</button><button type="button">Yes, suspend</button></>}
          >
            <p>They cannot report.</p>
          </Dialog>
        </>
      );
    }
    render(<Example />);
    expect(screen.queryByRole('dialog')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Suspend' }));
    expect(screen.getByRole('dialog', { name: 'Suspend Sam?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Suspend' })).toHaveFocus();
  });
});

describe('where a Dialog comes from', () => {
  const dialog = (open) => <Dialog open={open} title="Sure?" onClose={() => {}} actions={<button type="button">Cancel</button>} />;

  it('is the button that opened it, and never the button from last time', () => {
    const { rerender } = render(<><button type="button">Ask</button>{dialog(false)}</>);
    const setOpen = (open) => rerender(<><button type="button">Ask</button>{dialog(open)}</>);
    screen.getByRole('button', { name: 'Ask' }).focus();
    setOpen(true);
    const element = screen.getByRole('dialog');
    expect(element.style.transformOrigin).not.toBe('');
    setOpen(false);

    document.activeElement.blur(); // As in Safari, which does not focus a clicked button
    setOpen(true);
    expect(element.style.transformOrigin).toBe('');
  });
});

describe('theme', () => {
  function ThemeName() {
    const { theme, toggle } = useTheme();
    return <button type="button" onClick={toggle}>{theme}</button>;
  }

  it('switches, shows the change everywhere and remembers it', async () => {
    render(<><ThemeName /><ThemeName /></>);
    await userEvent.click(screen.getAllByRole('button', { name: 'light' })[0]);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(await screen.findAllByRole('button', { name: 'dark' })).toHaveLength(2);
  });

  it('still switches when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    render(<ThemeName />);
    await userEvent.click(screen.getByRole('button'));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  /** Runs the script from <head> on a device with this setting. Returns a function that changes the setting. */
  function loadThemeScript(deviceIsDark) {
    const device = new EventTarget();
    device.matches = deviceIsDark;
    vi.stubGlobal('matchMedia', () => device);
    new Function(readFileSync('public/theme.js', 'utf8'))();
    return (dark) => {
      device.matches = dark;
      device.dispatchEvent(new Event('change'));
    };
  }

  it('starts from the saved choice and keeps it when the device changes', () => {
    localStorage.setItem('theme', 'dark');
    const setDevice = loadThemeScript(false);
    expect(document.documentElement.dataset.theme).toBe('dark');
    setDevice(true);
    setDevice(false);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('follows the device until a choice is made, even when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const setDevice = loadThemeScript(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
    setDevice(false);
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});

describe('Page', () => {
  it('names the browser tab and has a heading that accepts focus', () => {
    render(<Page title="Vehicles" intro="Latest sightings." action={<button type="button">Refresh</button>} />);
    expect(document.title).toBe('Vehicles · CampusOrbit');
    const heading = screen.getByRole('heading', { level: 1, name: 'Vehicles' });
    heading.focus();
    expect(heading).toHaveFocus();
  });
});
