import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  Avatar,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogTrigger,
  EmptyState,
  ErrorState,
  Logo,
  LogoMark,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SheetContent,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextField,
  Tooltip,
  UiProvider,
  initialsOf,
  useToast,
} from '../index.js';

const labels = { notifications: 'Notifications', dismiss: 'Dismiss' };

function renderUi(ui: ReactNode, dir: 'ltr' | 'rtl' = 'ltr') {
  return render(
    <UiProvider dir={dir} labels={labels}>
      <div dir={dir}>{ui}</div>
    </UiProvider>,
  );
}

describe('Button', () => {
  it('is a real button that Enter and Space activate', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderUi(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.getAttribute('type')).toBe('button');

    await user.tab();
    expect(document.activeElement).toBe(button);
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('is skipped by the keyboard when disabled', async () => {
    const user = userEvent.setup();
    renderUi(
      <>
        <Button disabled>Off</Button>
        <Button>On</Button>
      </>,
    );
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'On' }));
  });

  it('can render a link with button styling', () => {
    renderUi(
      <Button asChild variant="primary">
        <a href="/plan">Open the plan</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Open the plan' });
    expect(link.className).toContain('bg-primary');
  });
});

describe('TextField', () => {
  it('labels the input and reads the hint, then the error, to screen readers', () => {
    const { rerender } = renderUi(<TextField label="Brand name" hint="As customers know it" />);
    const input = screen.getByRole('textbox', { name: 'Brand name' });
    expect(screen.getByText('As customers know it').id).toBe(
      input.getAttribute('aria-describedby'),
    );
    expect(input.getAttribute('aria-invalid')).toBeNull();

    rerender(
      <UiProvider dir="ltr" labels={labels}>
        <TextField
          label="Brand name"
          hint="As customers know it"
          error="Enter at least 2 letters."
        />
      </UiProvider>,
    );
    const invalid = screen.getByRole('textbox', { name: 'Brand name' });
    expect(invalid.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Enter at least 2 letters.').closest('p')?.id).toBe(
      invalid.getAttribute('aria-describedby'),
    );
    expect(screen.queryByText('As customers know it')).toBeNull();
  });

  it('takes typing from the keyboard', async () => {
    const user = userEvent.setup();
    renderUi(<TextField label="City" />);
    await user.tab();
    await user.keyboard('Amman');
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'City' }).value).toBe('Amman');
  });
});

describe('Select', () => {
  function Example() {
    const [value, setValue] = useState('');
    return (
      <>
        <Select
          label="Platform"
          placeholder="Choose a platform"
          value={value}
          onValueChange={setValue}
          options={[
            { value: 'instagram', label: 'Instagram' },
            { value: 'linkedin', label: 'LinkedIn' },
            { value: 'tiktok', label: 'TikTok', disabled: true },
          ]}
        />
        <output>{value}</output>
      </>
    );
  }

  it('opens from the keyboard and picks an option with the arrow keys and Enter', async () => {
    const user = userEvent.setup();
    renderUi(<Example />);
    const trigger = screen.getByRole('combobox', { name: 'Platform' });

    await user.tab();
    expect(document.activeElement).toBe(trigger);
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('listbox')).toBeDefined();

    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByRole('status').textContent).toBe('linkedin');
    expect(document.activeElement).toBe(trigger);
  });
});

describe('Dialog', () => {
  it('traps focus, closes with Escape and returns focus to its trigger', async () => {
    const user = userEvent.setup();
    renderUi(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open</Button>
        </DialogTrigger>
        <DialogContent
          title="Approve this post?"
          description="It will publish on Sunday."
          closeLabel="Close"
        >
          <Button>Approve</Button>
        </DialogContent>
      </Dialog>,
    );
    const trigger = screen.getByRole('button', { name: 'Open' });
    await user.tab();
    await user.keyboard('{Enter}');

    const dialog = await screen.findByRole('dialog', { name: 'Approve this post?' });
    expect(dialog.getAttribute('aria-describedby')).toBe(
      screen.getByText('It will publish on Sunday.').id,
    );
    expect(dialog.contains(document.activeElement)).toBe(true);

    // Tab cycles inside the dialog: Approve, Close, back to Approve.
    await user.tab();
    await user.tab();
    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('has a close button named in the page language', async () => {
    const user = userEvent.setup();
    renderUi(
      <Dialog>
        <DialogTrigger asChild>
          <Button>فتح</Button>
        </DialogTrigger>
        <DialogContent title="عنوان" closeLabel="إغلاق">
          <p>نص</p>
        </DialogContent>
      </Dialog>,
      'rtl',
    );
    await user.click(screen.getByRole('button', { name: 'فتح' }));
    await user.click(await screen.findByRole('button', { name: 'إغلاق' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Popover', () => {
  it('opens with Enter and closes with Escape, returning focus', async () => {
    const user = userEvent.setup();
    renderUi(
      <Popover>
        <PopoverTrigger asChild>
          <Button>Why this post</Button>
        </PopoverTrigger>
        <PopoverContent aria-label="Why this post">
          It answers the top question from research.
        </PopoverContent>
      </Popover>,
    );
    const trigger = screen.getByRole('button', { name: 'Why this post' });
    await user.tab();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('It answers the top question from research.')).toBeDefined();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('It answers the top question from research.')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});

describe('Tabs', () => {
  const example = (
    <Tabs defaultValue="ideas">
      <TabsList aria-label="Cycle">
        <TabsTrigger value="research">Research</TabsTrigger>
        <TabsTrigger value="ideas">Ideas</TabsTrigger>
        <TabsTrigger value="drafts">Drafts</TabsTrigger>
      </TabsList>
      <TabsContent value="research">Research panel</TabsContent>
      <TabsContent value="ideas">Ideas panel</TabsContent>
      <TabsContent value="drafts">Drafts panel</TabsContent>
    </Tabs>
  );

  it('moves with the arrow keys in reading order, left to right', async () => {
    const user = userEvent.setup();
    renderUi(example, 'ltr');
    await user.tab();
    expect(document.activeElement?.textContent).toBe('Ideas');
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement?.textContent).toBe('Drafts');
    expect(screen.getByRole('tabpanel').textContent).toBe('Drafts panel');
    await user.keyboard('{Home}');
    expect(document.activeElement?.textContent).toBe('Research');
  });

  it('reverses the arrow keys right to left', async () => {
    const user = userEvent.setup();
    renderUi(example, 'rtl');
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement?.textContent).toBe('Drafts');
  });
});

describe('Toast', () => {
  function Trigger() {
    const toast = useToast();
    return (
      <Button
        onClick={() => {
          toast({ title: 'Post scheduled', tone: 'success' });
        }}
      >
        Schedule
      </Button>
    );
  }

  it('shows a message and closes with its dismiss button', async () => {
    const user = userEvent.setup();
    renderUi(<Trigger />);
    await user.click(screen.getByRole('button', { name: 'Schedule' }));
    expect(await screen.findByText('Post scheduled')).toBeDefined();

    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByText('Post scheduled')).toBeNull();
  });

  it('refuses to work outside the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Trigger />)).toThrow('useToast must be used inside <UiProvider>');
    spy.mockRestore();
  });
});

describe('Tooltip', () => {
  it('appears when its trigger gets keyboard focus', async () => {
    const user = userEvent.setup();
    renderUi(
      <Tooltip content="Copy the caption">
        <Button aria-label="Copy">C</Button>
      </Tooltip>,
    );
    await user.tab();
    expect((await screen.findByRole('tooltip')).textContent).toBe('Copy the caption');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('Badge, Avatar and states', () => {
  it('renders a badge with its tone', () => {
    renderUi(<Badge tone="warning">Needs real data</Badge>);
    expect(screen.getByText('Needs real data').className).toContain('bg-warning-soft');
  });

  it('shows initials for a name in either script', () => {
    expect(initialsOf('Salma Mansour')).toBe('SM');
    expect(initialsOf('  ليان  أحمد  ')).toBe('لأ');
    renderUi(<Avatar name="Balesh Team" />);
    expect(screen.getByRole('img', { name: 'Balesh Team' }).textContent).toBe('BT');
  });

  it('gives the error state an alert role, an icon and a way to fix it', () => {
    renderUi(
      <ErrorState
        title="Could not load the calendar"
        description="Check your connection, then try again."
        action={<Button>Try again</Button>}
      />,
    );
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Check your connection, then try again.');
    expect(alert.querySelector('svg')).not.toBeNull();
    expect(alert.className).toContain('border-ink');
  });

  it('gives the empty state a title and an action', () => {
    renderUi(<EmptyState title="No posts yet" action={<Button>Start a cycle</Button>} />);
    expect(screen.getByRole('heading', { name: 'No posts yet' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Start a cycle' })).toBeDefined();
  });
});

describe('SheetContent', () => {
  it('opens from the keyboard, is named, and closes with Escape', async () => {
    const user = userEvent.setup();
    renderUi(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Menu</Button>
        </DialogTrigger>
        <SheetContent title="Navigation" closeLabel="Close menu">
          <a href="/today">Today</a>
        </SheetContent>
      </Dialog>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    const sheet = await screen.findByRole('dialog', { name: 'Navigation' });
    expect(sheet.className).toContain('start-0');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Logo', () => {
  it('is hidden from screen readers next to the wordmark, and named when alone', () => {
    renderUi(
      <>
        <Logo name="amplify" />
        <LogoMark label="Amplify" />
      </>,
    );
    expect(screen.getByText('amplify').querySelector('svg')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(screen.getByRole('img', { name: 'Amplify' })).toBeDefined();
  });
});

describe('Select with a hidden label', () => {
  it('keeps the name for screen readers', () => {
    renderUi(<Select label="Brand" hideLabel options={[{ value: 'a', label: 'A' }]} />);
    expect(screen.getByRole('combobox', { name: 'Brand' })).toBeDefined();
    expect(screen.getByText('Brand').className).toBe('sr-only');
  });
});
