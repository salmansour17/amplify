import { Button, ErrorState } from '@amplify/ui';
import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError, apiRequest } from '../api/client.ts';
import { AuthLayout, Notice } from '../auth/AuthLayout.tsx';
import { useAuth } from '../auth/AuthProvider.tsx';

type Role = 'owner' | 'admin' | 'editor' | 'reviewer';

interface Preview {
  organization: { id: string; name: string };
  role: Role;
  status: 'open' | 'accepted' | 'revoked' | 'expired';
  forYou: boolean;
}

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; preview: Preview }
  | { kind: 'joined'; preview: Preview }
  | { kind: 'error'; code: string; requestId?: string };

/** The error codes this page explains; anything else is a general failure. */
const KNOWN = new Set([
  'invitation_not_found',
  'invitation_accepted',
  'invitation_revoked',
  'invitation_expired',
  'wrong_account',
  'already_member',
]);

const codeOf = (error: unknown) =>
  error instanceof ApiError && error.code && KNOWN.has(error.code) ? error.code : 'generic';

/** The page's error state; an unexplained failure keeps its request id for support (P0-21). */
const failed = (error: unknown): State => {
  const code = codeOf(error);
  return code === 'generic' && error instanceof ApiError && error.requestId
    ? { kind: 'error', code, requestId: error.requestId }
    : { kind: 'error', code };
};

/**
 * Where an invitation link lands (P0-16): says which organisation and role, and joins on Accept.
 * Only the account with the invited email can accept, so anyone else is asked to switch accounts.
 */
export function InvitePage({ token }: { token: string }) {
  const { t } = useTranslation();
  const { session, api } = useAuth();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    let active = true;
    apiRequest<Preview>(session, `/invitations/${encodeURIComponent(token)}`)
      .then((preview) => {
        if (!active) return;
        if (preview.status !== 'open')
          setState({ kind: 'error', code: `invitation_${preview.status}` });
        else if (!preview.forYou) setState({ kind: 'error', code: 'wrong_account' });
        else setState({ kind: 'ready', preview });
      })
      .catch((error: unknown) => {
        if (active) setState(failed(error));
      });
    return () => {
      active = false;
    };
  }, [session, token]);

  async function accept(preview: Preview) {
    if (!session) return;
    setBusy(true);
    try {
      await apiRequest(session, `/invitations/${encodeURIComponent(token)}/accept`, {
        method: 'POST',
      });
      setState({ kind: 'joined', preview });
    } catch (error) {
      setState(failed(error));
    } finally {
      setBusy(false);
    }
  }

  const openApp = (
    <Button asChild variant="primary" className="w-full">
      <Link to="/">{t('invite.openApp')}</Link>
    </Button>
  );

  if (state.kind === 'loading') {
    return (
      <AuthLayout title={t('invite.title')}>
        <p role="status" className="text-sm text-muted">
          {t('invite.loading')}
        </p>
      </AuthLayout>
    );
  }

  if (state.kind === 'error') {
    const action =
      state.code === 'wrong_account' ? (
        <Button variant="secondary" onClick={() => void api?.signOut()}>
          {t('auth.signOut')}
        </Button>
      ) : state.code === 'already_member' ? (
        openApp
      ) : undefined;
    return (
      <AuthLayout title={t('invite.title')}>
        <ErrorState
          title={t(`invite.errors.${state.code}.title`)}
          description={
            t(`invite.errors.${state.code}.body`, { email: session?.user.email ?? '' }) +
            (state.requestId ? ` ${t('errors.reference', { id: state.requestId })}` : '')
          }
          action={action}
        />
      </AuthLayout>
    );
  }

  const { preview } = state;
  const values = {
    organization: preview.organization.name,
    role: t(`roles.${preview.role}`),
  };

  if (state.kind === 'joined') {
    return (
      <AuthLayout title={t('invite.title')}>
        <div className="flex flex-col gap-4">
          <Notice title={t('invite.joinedTitle', values)} body={t('invite.joinedBody', values)} />
          {openApp}
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('invite.title')}>
      <div className="flex flex-col gap-4">
        <p className="text-ink">{t('invite.body', values)}</p>
        <p className="text-sm text-muted">{t(`invite.roleHelp.${preview.role}`)}</p>
        <Button variant="primary" disabled={busy} onClick={() => void accept(preview)}>
          {t('invite.accept')}
        </Button>
      </div>
    </AuthLayout>
  );
}
