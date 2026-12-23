import {
  ChatGptError, JWKS_URL, RESOURCE, REVOKE_URL, TOKEN_URL,
  authorizeUrl, codeExchangeBody, explainFailure, hasPlanScope, newAttempt, newHostId,
  readCallback, readModels, readTokens, refreshBody, refreshIsDead, responsesBody, revokeBody,
  shouldRefresh, verifyIdToken,
} from './protocol.mjs';

const ATTEMPT_TTL_MS = 10 * 60_000;
const readJson = (response) => response.json().catch(() => ({}));

/**
 * The learner's ChatGPT connection on this device. Tokens stay in the store and
 * in this process; no method hands them to the browser.
 */
export function createAccount({ store, fetch: http = fetch, now = Date.now }) {
  let saved = null;
  let attempt = null;
  let refreshing = null;
  let lastError = '';

  const load = async () => (saved ??= await store.read());
  const save = async (next) => {
    saved = next;
    await store.write(next);
    return next;
  };
  const postForm = (url, body) =>
    http(url, { method: 'POST', body, redirect: 'error', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
  const identify = async (idToken, clientId, nonce) => {
    const response = await http(JWKS_URL, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new ChatGptError('ChatGPT 로그인 설정을 불러오지 못했어요.', { code: 'unavailable', status: 502 });
    return verifyIdToken(idToken, { jwks: await response.json(), clientId, nonce, now: now() });
  };
  /** Drops tokens but keeps the registration, so the next sign-in reuses this app's client id. */
  const forgetTokens = async () => {
    const { hostId, clientId } = await load();
    await save({ hostId, clientId });
  };

  async function refresh(current) {
    const response = await postForm(TOKEN_URL, refreshBody(current.clientId, current.refreshToken));
    const data = await readJson(response);
    if (!response.ok) {
      if (refreshIsDead(data)) {
        await forgetTokens();
        lastError = 'ChatGPT 연결이 만료됐어요. 다시 로그인해 주세요.';
        throw new ChatGptError(lastError, { code: 'signed_out', status: 401 });
      }
      throw explainFailure(response.status, data);
    }
    // Refresh tokens rotate, so the new pair is saved before anything else can fail.
    return save({ ...current, ...readTokens(data, { previousScope: current.scope, now: now() }), idToken: data.id_token || current.idToken });
  }

  async function bearer() {
    const current = await load();
    if (!current.accessToken) throw new ChatGptError('먼저 ChatGPT에 로그인해 주세요.', { code: 'signed_out', status: 401 });
    if (!hasPlanScope(current.scope)) throw new ChatGptError('ChatGPT 플랜 사용이 허용되지 않았어요. 다시 로그인해 허용해 주세요.', { code: 'no_plan_scope', status: 403 });
    if (!shouldRefresh(current, now())) return current.accessToken;
    // Two requests must never spend the same refresh token.
    refreshing ??= refresh(current).finally(() => { refreshing = null; });
    return (await refreshing).accessToken;
  }

  return {
    async status() {
      const current = await load();
      const signingIn = Boolean(attempt && now() - attempt.startedAt < ATTEMPT_TTL_MS);
      return {
        app: 'speakup-local',
        connected: Boolean(current.accessToken),
        plan: hasPlanScope(current.scope),
        email: current.accessToken ? current.email ?? '' : '',
        signingIn,
        error: lastError,
      };
    },

    async startSignIn(redirectUri) {
      const current = await load();
      if (!current.hostId) await save({ ...current, hostId: newHostId() });
      attempt = { ...newAttempt(redirectUri, saved), startedAt: now() };
      lastError = '';
      return authorizeUrl(attempt);
    },

    cancelSignIn() {
      attempt = null;
      lastError = '';
    },

    async finishSignIn(searchParams) {
      const pending = attempt;
      if (!pending || now() - pending.startedAt >= ATTEMPT_TTL_MS) {
        throw new ChatGptError('로그인 시간이 지났어요. 앱에서 다시 시작해 주세요.', { code: 'expired_attempt', status: 400 });
      }
      try {
        const { code, clientId } = readCallback(searchParams, pending);
        // Keep the registration even if the one-time code fails, so a retry does not register the app twice.
        const current = await load();
        if (current.clientId !== clientId) await save({ ...current, clientId });
        const response = await postForm(TOKEN_URL, codeExchangeBody(pending, clientId, code));
        const data = await readJson(response);
        if (!response.ok) throw explainFailure(response.status, data);
        const tokens = readTokens(data, { now: now() });
        const who = await identify(data.id_token, clientId, pending.nonce);
        // A cancelled or replaced attempt must not sign the account in.
        if (attempt !== pending) throw new ChatGptError('로그인을 취소했어요.', { code: 'cancelled', status: 400 });
        await save({ hostId: pending.hostId, clientId, ...tokens, idToken: data.id_token, ...who });
        attempt = null;
        lastError = hasPlanScope(tokens.scope) ? '' : '로그인은 됐지만 ‘ChatGPT 플랜 사용’을 허용하지 않았어요. 다시 로그인해 허용해 주세요.';
      } catch (error) {
        // A stray request with the wrong state must not end the real attempt.
        if (error.code !== 'state_mismatch' && attempt === pending) {
          attempt = null;
          lastError = error instanceof ChatGptError ? error.message : 'ChatGPT 로그인을 마치지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';
        }
        throw error;
      }
    },

    /** Removes the tokens here first, then asks OpenAI to revoke them. */
    async signOut() {
      attempt = null;
      lastError = '';
      const { clientId, refreshToken, hostId } = await load();
      await save({ hostId, clientId });
      if (!refreshToken) return { revoked: true };
      const response = await postForm(REVOKE_URL, revokeBody(clientId, refreshToken)).catch(() => null);
      return { revoked: Boolean(response?.ok) };
    },

    async models() {
      const response = await http(`${RESOURCE}/models`, { headers: { Authorization: `Bearer ${await bearer()}` }, redirect: 'error', signal: AbortSignal.timeout(30_000) });
      const data = await readJson(response);
      if (!response.ok) throw explainFailure(response.status, data);
      return readModels(data);
    },

    /** Starts a streamed answer; the caller pipes the event stream to the browser. */
    async respond(input, signal) {
      const body = JSON.stringify(responsesBody(input));
      const response = await http(`${RESOURCE}/responses`, {
        method: 'POST', body, signal, redirect: 'error',
        headers: { Authorization: `Bearer ${await bearer()}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      });
      if (!response.ok) throw explainFailure(response.status, await readJson(response));
      return response;
    },
  };
}
