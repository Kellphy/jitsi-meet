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
