import { IReduxState } from '../app/types';

import { AutoLoginMode, ISavedLogin } from './reducer';

export type AutoLoginDecision = 'none' | 'attempt' | 'wait' | 'give-up';

/**
 * Returns the key (lower-cased host) of the current server.
 *
 * @param {IReduxState} state - The redux state.
 * @returns {string|undefined}
 */
export function getServerKey(state: IReduxState): string | undefined {
    return state['features/base/connection']?.locationURL?.host.toLowerCase();
}

/**
 * Returns the saved login for the current server, if any.
 *
 * @param {IReduxState} state - The redux state.
 * @returns {ISavedLogin|undefined}
 */
export function getSavedLogin(state: IReduxState): ISavedLogin | undefined {
    const serverKey = getServerKey(state);
    const logins = state['features/saved-login']?.logins;

    if (!serverKey || !logins) {
        return undefined;
    }

    return Object.prototype.hasOwnProperty.call(logins, serverKey) ? logins[serverKey] : undefined;
}

/**
 * Decides whether a saved login should be used automatically.
 *
 * @param {IReduxState} state - The redux state.
 * @param {AutoLoginMode} mode - Whether auth is needed for the connection or the conference.
 * @returns {AutoLoginDecision}
 */
export function getAutoLoginDecision(state: IReduxState, mode: AutoLoginMode): AutoLoginDecision {
    const serverKey = getServerKey(state);

    if (state['features/base/jwt']?.jwt || !serverKey || !getSavedLogin(state)) {
        return 'none';
    }

    if (state['features/saved-login']?.autoLoginServer === serverKey) {
        return mode === 'connection' ? 'give-up' : 'wait';
    }

    return 'attempt';
}

/**
 * Returns the pending (typed) login to save after the given success path, if
 * it was submitted for the current server and the same path.
 *
 * @param {IReduxState} state - The redux state.
 * @param {AutoLoginMode} mode - The success path that fired.
 * @returns {Object|undefined}
 */
export function getLoginToSave(
        state: IReduxState,
        mode: AutoLoginMode): { login: ISavedLogin; serverKey: string; } | undefined {
    const pending = state['features/saved-login']?.pending;

    if (!pending || pending.mode !== mode || pending.serverKey !== getServerKey(state)) {
        return undefined;
    }

    return {
        login: {
            jid: pending.jid,
            password: pending.password
        },
        serverKey: pending.serverKey
    };
}
