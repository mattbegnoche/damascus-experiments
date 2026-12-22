import { ApiError } from '../api/client';

const TOO_MANY_REQUESTS = 429;

/** Why signing in failed, in words that say what to do next. */
export function signInErrorMessage(error: Error): string {
  if (!(error instanceof ApiError)) {
    return 'Signing in failed. Try again.';
  }
  if (error.isUnauthorized) {
    return "That isn't this Worker's API token.";
  }
  if (error.status === TOO_MANY_REQUESTS) {
    return 'Too many tries. Wait a minute, then try again.';
  }
  if (error.code === 'not_configured') {
    return 'This Worker has no API token yet. Set one with wrangler secret put API_TOKEN, then sign in with it.';
  }
  return error.message;
}
