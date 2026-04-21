/**
 * Auth session callbacks — lives in its own module so Metro/Hermes never resolves
 * `setAuthFailureHandler` as undefined on the default axios export.
 */
export type AuthFailureHandler = () => void;

let authFailureHandler: AuthFailureHandler | null = null;

export function setAuthFailureHandler(fn: AuthFailureHandler | null) {
  authFailureHandler = fn;
}

export function notifyAuthFailure() {
  authFailureHandler?.();
}
