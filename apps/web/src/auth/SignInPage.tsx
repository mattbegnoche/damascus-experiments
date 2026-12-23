import { Button, Card, TextField } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getRouteApi, useNavigate } from '@tanstack/react-router';
import { type FormEvent, type ReactElement, useId, useRef, useState } from 'react';
import { sessionQuery, signIn } from '../api/queries';
import { safeRedirect } from '../paths';
import { signInErrorMessage } from './sign-in-errors';

const route = getRouteApi('/sign-in');
const TILE_ICON_SIZE = 22;
const EMPTY_TOKEN_MESSAGE = 'Paste your API token first.';

/** Swaps the Worker's API token for a session cookie, then goes where the visitor was headed. */
export function SignInPage(): ReactElement {
  const { redirect } = route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const titleId = useId();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [token, setToken] = useState('');
  const [problem, setProblem] = useState<string | undefined>(undefined);

  const mutation = useMutation({
    mutationFn: signIn,
    onSuccess: async ({ expiresAt }) => {
      queryClient.setQueryData(sessionQuery.queryKey, { signedIn: true, expiresAt });
      await navigate({ href: safeRedirect(redirect) ?? '/', replace: true });
    },
    onError: (error) => {
      setProblem(signInErrorMessage(error));
      fieldRef.current?.focus();
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = token.trim();
    if (trimmed === '') {
      setProblem(EMPTY_TOKEN_MESSAGE);
      fieldRef.current?.focus();
      return;
    }
    setProblem(undefined);
    mutation.mutate(trimmed);
  }

  return (
    <main className="sign-in">
      <Card as="section" aria-labelledby={titleId} className="sign-in__card">
        <span className="sign-in__tile">
          <Icon name="key" size={TILE_ICON_SIZE} />
        </span>
        <h1 id={titleId} className="sign-in__title">
          Sign in to Damascus
        </h1>
        <p className="sign-in__lead">
          Paste the API token you gave this Worker. This browser then stays signed in for 7 days.
        </p>
        <form className="sign-in__form" onSubmit={handleSubmit} noValidate>
          <TextField
            ref={fieldRef}
            label="API Token"
            type="password"
            name="token"
            autoComplete="current-password"
            spellCheck={false}
            isMonospace
            value={token}
            onChange={(event) => setToken(event.target.value)}
            hint="The one you set with wrangler secret put API_TOKEN. It's sent once and never stored here."
            error={problem}
          />
          <Button type="submit" variant="primary" disabled={mutation.isPending}>
            Sign In
          </Button>
        </form>
      </Card>
    </main>
  );
}
