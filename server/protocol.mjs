/**
 * OpenAI "Sign in with ChatGPT" for open-source apps that run on the user's own
 * device: OAuth with PKCE, a 127.0.0.1 callback and dynamic client registration.
 * https://developers.openai.com/siwc/token-sharing-open-source
 *
 * Everything here is pure: no network, no disk.
 */
import { createHash, createPublicKey, randomBytes, randomUUID, timingSafeEqual, verify } from 'node:crypto';

export const ISSUER = 'https://auth.openai.com';
export const AUTHORIZE_URL = `${ISSUER}/api/accounts/authorize`;
export const TOKEN_URL = `${ISSUER}/api/accounts/oauth/token`;
export const REVOKE_URL = `${ISSUER}/api/accounts/oauth/revoke`;
export const JWKS_URL = `${ISSUER}/.well-known/jwks.json`;
export const RESOURCE = 'https://api.openai.com/v1';
export const CALLBACK_PATH = '/auth/callback';
export const APP_NAME = 'SpeakUp Studio';
/** Only the entry point for a first registration; the callback returns the real client id. */
export const DYNAMIC_CLIENT = 'dynamic_agent_client';
export const PLAN_SCOPE = 'chatgpt.tokens.use.direct';
export const SCOPES = `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`;

/** An error whose message can be shown to the learner as it is. */
export class ChatGptError extends Error {
  constructor(message, { code = 'chatgpt_error', status = 500 } = {}) {
    super(message);
    this.name = 'ChatGptError';
    this.code = code;
    this.status = status;
  }
}

export const randomValue = () => randomBytes(32).toString('base64url');
export const newHostId = () => `urn:uuid:${randomUUID()}`;
export const pkceChallenge = (verifier) => createHash('sha256').update(verifier).digest('base64url');

function sameText(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** One sign-in attempt; its values must survive until the callback arrives. */
export function newAttempt(redirectUri, { clientId = '', hostId, idToken = '', email = '' }) {
  return { redirectUri, clientId, hostId, idToken, email, state: randomValue(), nonce: randomValue(), verifier: randomValue() };
}

export function authorizeUrl(attempt) {
  const params = new URLSearchParams({
    client_id: attempt.clientId || DYNAMIC_CLIENT,
    ext_agent_host_id: attempt.hostId,
    response_type: 'code',
    redirect_uri: attempt.redirectUri,
    scope: SCOPES,
    resource: RESOURCE,
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge_method: 'S256',
    code_challenge: pkceChallenge(attempt.verifier),
  });
  if (!attempt.clientId) {
    params.set('agent_name_hint', APP_NAME);
  } else {
    if (attempt.idToken) params.set('id_token_hint', attempt.idToken);
    if (attempt.email) params.set('login_hint', attempt.email);
  }
  return `${AUTHORIZE_URL}?${params}`;
}

/** Validates the callback query and returns the code with the issued client id. */
export function readCallback(searchParams, attempt) {
  const states = searchParams.getAll('state');
  if (states.length !== 1 || !sameText(states[0], attempt.state)) {
    throw new ChatGptError('로그인을 시작한 화면에서 다시 시도해 주세요.', { code: 'state_mismatch', status: 400 });
  }
  const error = searchParams.get('error');
  if (error) {
    throw new ChatGptError(
      error === 'access_denied' ? 'ChatGPT 연결을 취소했어요.' : `ChatGPT 로그인에 실패했어요 (${error}).`,
      { code: error, status: 400 },
    );
  }
  const codes = searchParams.getAll('code');
  const clients = searchParams.getAll('client_id');
  const clientId = clients[0] ?? attempt.clientId;
  const switched = attempt.clientId && clients.length && clients[0] !== attempt.clientId;
  if (codes.length !== 1 || !codes[0] || clients.length > 1 || !/^[A-Za-z0-9_-]{1,200}$/.test(clientId) || clientId === DYNAMIC_CLIENT || switched) {
    throw new ChatGptError('ChatGPT가 앱 등록을 마치지 못했어요. 다시 로그인해 주세요.', { code: 'registration_incomplete', status: 400 });
  }
  return { code: codes[0], clientId };
}

export const codeExchangeBody = (attempt, clientId, code) =>
  new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    code,
    code_verifier: attempt.verifier,
    redirect_uri: attempt.redirectUri,
    resource: RESOURCE,
  });

export const refreshBody = (clientId, refreshToken) =>
  new URLSearchParams({ grant_type: 'refresh_token', client_id: clientId, refresh_token: refreshToken, resource: RESOURCE });

export const revokeBody = (clientId, refreshToken) =>
  new URLSearchParams({ token: refreshToken, token_type_hint: 'refresh_token', client_id: clientId });

/** Validates a token response. A refresh may omit scope when it did not change. */
export function readTokens(data, { previousScope = '', now = Date.now() } = {}) {
  const scope = (typeof data?.scope === 'string' ? data.scope : previousScope).trim();
  const seconds = Number(data?.expires_in);
  if (!data?.access_token || !data?.refresh_token || !scope || String(data.token_type).toLowerCase() !== 'bearer' || !(seconds > 0)) {
    throw new ChatGptError('ChatGPT가 완전한 로그인 정보를 주지 않았어요. 다시 로그인해 주세요.', { code: 'incomplete_tokens', status: 502 });
  }
  const earliest = data.earliest_refresh_at;
  const earliestRefreshAt = typeof earliest === 'number' ? earliest * 1000 : Date.parse(earliest ?? '') || 0;
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    scope,
    expiresAt: now + seconds * 1000,
    earliestRefreshAt,
  };
}

export const hasPlanScope = (scope) => String(scope ?? '').split(/\s+/).includes(PLAN_SCOPE);

/** Renew a minute before expiry, but never before the server allows it. */
export const shouldRefresh = (stored, now = Date.now()) =>
  stored.expiresAt <= now + 60_000 && (stored.earliestRefreshAt ?? 0) <= now;

/** Checks an ID token's signature and claims; returns who signed in. */
export function verifyIdToken(idToken, { jwks, clientId, nonce, now = Date.now() }) {
  const fail = () => {
    throw new ChatGptError('ChatGPT 계정 정보를 확인하지 못했어요. 다시 로그인해 주세요.', { code: 'invalid_id_token', status: 502 });
  };
  const parts = String(idToken ?? '').split('.');
  if (parts.length !== 3) fail();
  let header;
  let claims;
  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    fail();
  }
  const jwk = (jwks?.keys ?? []).find((key) => key.kid === header.kid && key.kty === 'RSA');
  if (header.alg !== 'RS256' || !jwk) fail();
  const signed = verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'));
  const audiences = [claims.aud].flat();
  const audienceOk = audiences.includes(clientId) && (audiences.length === 1 || claims.azp === clientId);
  if (!signed || claims.iss !== ISSUER || !audienceOk || !claims.sub || !(claims.exp * 1000 > now - 5_000) || (nonce !== undefined && claims.nonce !== nonce)) fail();
  return { sub: claims.sub, email: claims.email ?? '', name: claims.name ?? '' };
}

/** The account's text models, in the server's own order. */
export function readModels(data) {
  return (Array.isArray(data?.models) ? data.models : [])
    .filter((model) => model?.visibility === 'list' && model.slug && !/(live|realtime|audio|transcribe|tts|image)/.test(model.slug))
    .map((model) => {
      const levels = model.supported_reasoning_levels ?? model.supported_reasoning_efforts ?? [];
      const efforts = (Array.isArray(levels) ? levels : []).map((level) => (typeof level === 'string' ? level : level?.effort)).filter(Boolean);
      return { id: model.slug, name: model.display_name || model.slug, efforts };
    });
}

const LIMIT_CODE = 'subscription_sharing_usage_limit_exceeded';

/** Turns an OpenAI failure into something a learner can act on. */
export function explainFailure(status, data) {
  const error = data?.error && typeof data.error === 'object' ? data.error : {};
  const code = error.code || (typeof data?.error === 'string' ? data.error : '') || '';
  const detail = error.message || data?.error_description || (typeof data?.detail === 'string' ? data.detail : '') || '';
  const make = (message, kind) => new ChatGptError(message, { code: kind, status });
  if (code === LIMIT_CODE || status === 429) return make('ChatGPT 사용 한도에 도달했어요. ChatGPT 설정의 사용량에서 확인해 주세요.', 'usage_limit');
  if (code === 'subscription_sharing_user_not_eligible') return make('이 ChatGPT 계정의 플랜으로는 다른 앱에서 사용할 수 없어요. Plus 또는 Pro인지 확인해 주세요.', 'not_eligible');
  if (status === 401 || code === 'subscription_sharing_invalid_user') return make('ChatGPT 연결이 만료됐어요. 다시 로그인해 주세요.', 'signed_out');
  if (/scope_not_authorized|authorization_context/.test(code)) return make('ChatGPT 플랜 사용이 허용되지 않았어요. 다시 로그인해 허용해 주세요.', 'no_plan_scope');
  if (status === 403) return make('이 계정이나 지역에서는 ChatGPT 플랜을 쓸 수 없어요.', 'forbidden');
  if (status === 404 || error.param === 'model') return make('고른 ChatGPT 모델을 쓸 수 없어요. 설정에서 다른 모델을 골라 주세요.', 'bad_model');
  if (status >= 500) return make('OpenAI 서버가 잠시 불안정해요. 조금 뒤에 다시 시도해 주세요.', 'unavailable');
  return make(`ChatGPT 요청에 실패했어요${detail ? `: ${detail.slice(0, 160)}` : ` (${status})`}`, code || 'request_failed');
}

const TERMINAL_REFRESH = new Set(['invalid_grant', 'invalid_refresh_token', 'token_expired', 'refresh_token_expired', 'refresh_token_invalidated', 'refresh_token_reused']);
/** Whether a failed refresh means the saved tokens can never work again. */
export function refreshIsDead(data) {
  const code = typeof data?.error === 'string' ? data.error : data?.error?.code;
  return TERMINAL_REFRESH.has(code);
}

const text = (value, limit) => (typeof value === 'string' ? value.slice(0, limit) : '');

/**
 * Builds the upstream request from the few fields the app may choose. The plan
 * flow requires store=false and stream=true and rejects temperature and token caps.
 */
export function responsesBody(input) {
  const model = text(input?.model, 100);
  const turns = (Array.isArray(input?.input) ? input.input : [])
    .slice(-40)
    .map((turn) => ({ role: turn?.role === 'assistant' ? 'assistant' : 'user', content: text(turn?.content, 40_000) }))
    .filter((turn) => turn.content);
  if (!/^[A-Za-z0-9._:-]+$/.test(model) || !turns.length) {
    throw new ChatGptError('ChatGPT에 보낼 내용이 올바르지 않아요.', { code: 'bad_request', status: 400 });
  }
  const body = { model, input: turns, store: false, stream: true };
  const instructions = text(input.instructions, 40_000);
  if (instructions) body.instructions = instructions;
  if (['none', 'minimal', 'low', 'medium', 'high'].includes(input.effort)) body.reasoning = { effort: input.effort };
  return body;
}
