import { Button, Input, LogoMark, SendIcon, useToast } from '@amplify/ui';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * The co-founder chat line, always at the bottom of the app. The chat itself arrives with
 * task P4-02; until then sending says so plainly instead of pretending to answer.
 */
export function ChatLine({ brand }: { brand: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [message, setMessage] = useState('');
  const inputId = useId();

  return (
    <form
      className="flex items-center gap-3 rounded-lg border border-line bg-ground p-2 ps-4 shadow-card"
      onSubmit={(event) => {
        event.preventDefault();
        if (!message.trim()) return;
        toast({ title: t('shell.chat.soonTitle'), description: t('shell.chat.soonBody') });
        setMessage('');
      }}
    >
      <LogoMark className="size-6" />
      <label htmlFor={inputId} className="sr-only">
        {t('shell.chat.label')}
      </label>
      <Input
        id={inputId}
        value={message}
        onChange={(event) => {
          setMessage(event.target.value);
        }}
        placeholder={t('shell.chat.placeholder', { brand })}
        autoComplete="off"
        className="h-9 border-0 px-0 hover:border-0 focus-visible:outline-0"
      />
      <Button type="submit" size="sm" variant="ghost" aria-label={t('shell.chat.send')}>
        <SendIcon className="size-4 rtl:-scale-x-100" />
      </Button>
    </form>
  );
}
