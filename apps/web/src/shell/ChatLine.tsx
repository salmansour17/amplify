import { Badge, Button, Input, LogoMark, SendIcon, cx } from '@amplify/ui';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatPage, ChatReply, ChatTurn } from '../api/queries.ts';
import { useChat } from '../api/queries.ts';

const PATHS: Record<ChatPage, string> = {
  today: '/',
  strategy: '/strategy',
  cycles: '/cycles',
  calendar: '/calendar',
  approvals: '/approvals',
  brand: '/brand',
};

/** How many earlier messages go with each question. */
const HISTORY = 8;

type Entry = { role: 'user'; content: string } | ({ role: 'assistant' } & ChatReply);

/**
 * The co-founder chat (P4-02, demo scope), always at the bottom of the app. Answers come from the
 * brand's own data and are checked by the guardrails; the conversation lives in this page only.
 * The app shell keys it by brand, so switching brands starts a new conversation.
 */
export function ChatLine({
  brand,
  orgId,
  brandId,
}: {
  brand: string;
  orgId: string;
  brandId: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const chat = useChat(orgId, brandId);
  const inputId = useId();
  const end = useRef<HTMLLIElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [entries, chat.isPending]);

  const send = (question: string) => {
    const next: Entry[] = [...entries, { role: 'user', content: question }];
    setEntries(next);
    const messages: ChatTurn[] = next.slice(-HISTORY).map((entry) => ({
      role: entry.role,
      content: entry.role === 'user' ? entry.content : entry.answer,
    }));
    // Claude reads a conversation that starts with the owner's message.
    while (messages[0]?.role === 'assistant') messages.shift();
    chat.mutate(messages, {
      onSuccess: (reply) => {
        setEntries((current) => [...current, { role: 'assistant', ...reply }]);
      },
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {entries.length > 0 ? (
        <section
          aria-label={t('shell.chat.label')}
          className="flex max-h-[45vh] flex-col gap-2 overflow-y-auto rounded-lg border border-line bg-ground p-4 shadow-card"
        >
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEntries([]);
                chat.reset();
              }}
            >
              {t('shell.chat.close')}
            </Button>
          </div>
          <ol className="flex flex-col gap-3" aria-live="polite">
            {entries.map((entry, index) => (
              <li
                key={index}
                className={cx(
                  'flex max-w-[85%] flex-col gap-2 rounded-lg p-3 text-sm',
                  entry.role === 'user' ? 'self-end bg-blush' : 'self-start bg-surface',
                )}
              >
                <span className="sr-only">
                  {entry.role === 'user' ? t('shell.chat.you') : t('shell.chat.cofounder')}
                </span>
                <p dir="auto" className="whitespace-pre-line">
                  {entry.role === 'user' ? entry.content : entry.answer}
                </p>
                {entry.role === 'assistant' ? (
                  <>
                    {entry.findings.length > 0 ? (
                      <p role="alert" className="font-medium text-warning-strong">
                        {t('shell.chat.flagged', {
                          detail: entry.findings.map((finding) => finding.detail).join(', '),
                        })}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      {entry.source === 'demo' ? <Badge>{t('shell.chat.demo')}</Badge> : null}
                      {entry.links.map((page) => (
                        <Button
                          key={page}
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            void navigate({ to: PATHS[page] });
                          }}
                        >
                          {t(`shell.chat.pages.${page}`)}
                        </Button>
                      ))}
                    </div>
                  </>
                ) : null}
              </li>
            ))}
            {chat.isPending ? (
              <li role="status" className="self-start text-sm text-muted">
                {t('shell.chat.thinking')}
              </li>
            ) : null}
            {chat.isError ? (
              <li role="alert" className="self-start text-sm font-medium text-warning-strong">
                {t('shell.chat.failed')}
              </li>
            ) : null}
            <li ref={end} aria-hidden="true" />
          </ol>
        </section>
      ) : null}
      <form
        className="flex items-center gap-3 rounded-lg border border-line bg-ground p-2 ps-4 shadow-card"
        onSubmit={(event) => {
          event.preventDefault();
          const question = message.trim();
          if (!question || chat.isPending || !brandId) return;
          send(question);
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
          placeholder={brandId ? t('shell.chat.placeholder', { brand }) : t('shell.chat.noBrand')}
          disabled={!brandId}
          autoComplete="off"
          className="h-9 border-0 px-0 hover:border-0 focus-visible:outline-0"
        />
        <Button
          type="submit"
          size="sm"
          variant="ghost"
          aria-label={t('shell.chat.send')}
          disabled={!brandId || chat.isPending}
        >
          <SendIcon className="size-4 rtl:-scale-x-100" />
        </Button>
      </form>
    </div>
  );
}
