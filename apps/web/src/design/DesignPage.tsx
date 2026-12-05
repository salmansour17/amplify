import {
  Avatar,
  Badge,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
  EmptyState,
  ErrorState,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextField,
  Tooltip,
  useToast,
} from '@amplify/ui';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export const SECTIONS = [
  'button',
  'input',
  'select',
  'dialog',
  'popover',
  'tabs',
  'toast',
  'badge',
  'avatar',
  'tooltip',
  'empty',
  'error',
] as const;

type Section = (typeof SECTIONS)[number];

function Demo({ id, children }: { id: Section; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-6 rounded-lg border border-line bg-ground p-6 shadow-card"
    >
      <h2 id={`${id}-title`} className="font-display text-xl font-semibold">
        {t(`design.${id}.title`)}
      </h2>
      <p className="mt-1 text-sm text-muted">{t(`design.${id}.about`)}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function CopyIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-hidden="true"
    >
      <rect x="7" y="7" width="9" height="9" rx="2" />
      <path d="M4 13V5a1 1 0 0 1 1-1h8" />
    </svg>
  );
}

/** One page that shows every core component in both themes and both languages (task P0-07). */
export function DesignPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [platform, setPlatform] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>(
    document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light',
  );

  const switchTheme = (next: 'light' | 'dark') => {
    document.documentElement.dataset['theme'] = next;
    setTheme(next);
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-10 lg:flex-row">
      <nav aria-labelledby="contents" className="lg:sticky lg:top-10 lg:h-fit lg:w-48 lg:shrink-0">
        <h2 id="contents" className="text-xs font-semibold text-muted">
          {t('design.contents')}
        </h2>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 lg:flex-col">
          {SECTIONS.map((id) => (
            <li key={id}>
              <a href={`#${id}`} className="text-sm text-ink hover:text-primary">
                {t(`design.${id}.title`)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <main className="flex min-w-0 flex-1 flex-col gap-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <h1 className="font-display text-3xl font-semibold">{t('design.title')}</h1>
            <p className="mt-2 text-muted">{t('design.intro')}</p>
          </div>
          <div className="flex gap-2">
            <Tabs
              value={theme}
              onValueChange={(value) => {
                switchTheme(value === 'dark' ? 'dark' : 'light');
              }}
            >
              <TabsList aria-label={t('design.theme.light') + ' / ' + t('design.theme.dark')}>
                <TabsTrigger value="light">{t('design.theme.light')}</TabsTrigger>
                <TabsTrigger value="dark">{t('design.theme.dark')}</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button onClick={() => void i18n.changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')}>
              {t('app.switchLanguage')}
            </Button>
          </div>
        </header>

        <Demo id="button">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">{t('design.button.primary')}</Button>
            <Button variant="approve">{t('design.button.approve')}</Button>
            <Button>{t('design.button.secondary')}</Button>
            <Button variant="ghost">{t('design.button.ghost')}</Button>
            <Button disabled>{t('design.button.disabled')}</Button>
            <Button size="sm">{t('design.button.small')}</Button>
          </div>
        </Demo>

        <Demo id="input">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label={t('design.input.brand')} hint={t('design.input.brandHint')} />
            <TextField
              label={t('design.input.website')}
              defaultValue={t('design.input.websiteValue')}
              error={t('design.input.websiteError')}
              dir="ltr"
            />
          </div>
        </Demo>

        <Demo id="select">
          <Select
            className="max-w-xs"
            label={t('design.select.label')}
            placeholder={t('design.select.placeholder')}
            value={platform}
            onValueChange={setPlatform}
            options={[
              { value: 'instagram', label: t('design.select.instagram') },
              { value: 'linkedin', label: t('design.select.linkedin') },
              { value: 'tiktok', label: t('design.select.tiktok'), disabled: true },
            ]}
          />
        </Demo>

        <Demo id="dialog">
          <Dialog>
            <DialogTrigger asChild>
              <Button>{t('design.dialog.open')}</Button>
            </DialogTrigger>
            <DialogContent
              title={t('design.dialog.heading')}
              description={t('design.dialog.description')}
              closeLabel={t('ui.close')}
            >
              <p className="text-sm">{t('design.dialog.body')}</p>
              <DialogFooter>
                <DialogClose asChild>
                  <Button>{t('design.dialog.cancel')}</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="approve">{t('design.dialog.confirm')}</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Demo>

        <Demo id="popover">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost">{t('design.popover.open')}</Button>
            </PopoverTrigger>
            <PopoverContent aria-labelledby="popover-heading">
              <p id="popover-heading" className="font-semibold">
                {t('design.popover.heading')}
              </p>
              <p className="mt-1 text-muted">{t('design.popover.body')}</p>
            </PopoverContent>
          </Popover>
        </Demo>

        <Demo id="tabs">
          <Tabs defaultValue="ideas">
            <TabsList aria-label={t('design.tabs.label')}>
              <TabsTrigger value="research">{t('design.tabs.research')}</TabsTrigger>
              <TabsTrigger value="ideas">{t('design.tabs.ideas')}</TabsTrigger>
              <TabsTrigger value="drafts">{t('design.tabs.drafts')}</TabsTrigger>
            </TabsList>
            <TabsContent value="research">{t('design.tabs.researchBody')}</TabsContent>
            <TabsContent value="ideas">{t('design.tabs.ideasBody')}</TabsContent>
            <TabsContent value="drafts">{t('design.tabs.draftsBody')}</TabsContent>
          </Tabs>
        </Demo>

        <Demo id="toast">
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => {
                toast({
                  tone: 'success',
                  title: t('design.toast.successTitle'),
                  description: t('design.toast.successBody'),
                });
              }}
            >
              {t('design.toast.success')}
            </Button>
            <Button
              onClick={() => {
                toast({
                  tone: 'warning',
                  title: t('design.toast.warningTitle'),
                  description: t('design.toast.warningBody'),
                });
              }}
            >
              {t('design.toast.warning')}
            </Button>
          </div>
        </Demo>

        <Demo id="badge">
          <div className="flex flex-wrap gap-2">
            <Badge>{t('design.badge.draft')}</Badge>
            <Badge tone="brand">{t('design.badge.new')}</Badge>
            <Badge tone="success">{t('design.badge.approved')}</Badge>
            <Badge tone="warning">{t('design.badge.needsData')}</Badge>
            <Badge tone="attention">{t('design.badge.failed')}</Badge>
          </div>
        </Demo>

        <Demo id="avatar">
          <div className="flex items-center gap-3">
            <Avatar size="lg" name={t('design.avatar.person')} />
            <Avatar name={t('design.avatar.personArabic')} />
            <Avatar size="sm" name={t('design.avatar.brand')} />
          </div>
        </Demo>

        <Demo id="tooltip">
          <Tooltip content={t('design.tooltip.copyHint')}>
            <Button aria-label={t('design.tooltip.copy')} className="px-2.5">
              <CopyIcon />
            </Button>
          </Tooltip>
        </Demo>

        <Demo id="empty">
          <EmptyState
            title={t('design.empty.heading')}
            description={t('design.empty.body')}
            action={<Button variant="primary">{t('design.empty.action')}</Button>}
          />
        </Demo>

        <Demo id="error">
          <ErrorState
            title={t('design.error.heading')}
            description={t('design.error.body')}
            action={<Button size="sm">{t('design.error.action')}</Button>}
          />
        </Demo>
      </main>
    </div>
  );
}
