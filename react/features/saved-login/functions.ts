import { IReduxState } from '../app/types';
import { JITSI_CONNECTION_URL_KEY } from '../base/connection/constants';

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
 * Returns the location URL a {@code JitsiConnection} was created for, if any.
 *
 * @param {Object} connection - The connection.
 * @returns {URL|undefined}
 */
export function getConnectionUrl(connection?: any): URL | undefined {
    return connection?.[JITSI_CONNECTION_URL_KEY];
}

/**
 * Returns whether a connection URL belongs to the server with the given key.
 *
 * @param {URL|undefined} connectionUrl - The location URL of the connection.
 * @param {string} serverKey - The server key (lower-cased host including the port).
 * @returns {boolean}
 */
export function isConnectionForServer(connectionUrl: URL | undefined, serverKey: string): boolean {
    const host = connectionUrl?.host?.toLowerCase();

    return Boolean(host) && host === serverKey;
}

/**
 * Returns only the non-secret fields of an authentication or connection error,
 * so that it can be logged without leaking credentials.
 *
 * @param {any} error - The error.
 * @returns {Object|string|undefined}
 */
export function sanitizeAuthError(error: any): Object | string | undefined {
    if (!error || typeof error !== 'object') {
        return typeof error === 'string' ? error : undefined;
    }

    const sanitized: { [key: string]: string; } = {};

    for (const key of [ 'name', 'authenticationError', 'connectionError', 'message' ]) {
        if (typeof error[key] === 'string') {
            sanitized[key] = error[key];
        }
    }

    return sanitized;
}

/**
 * Decides whether a saved login should be used automatically.
 *
 * @param {IReduxState} state - The redux state.
 * @param {AutoLoginMode} mode - Whether auth is needed for the connection or the conference.
 * @param {Object} failedCredentials - The credentials the failed connection used, if any (connection mode).
 * @returns {AutoLoginDecision}
 */
export function getAutoLoginDecision(
        state: IReduxState,
        mode: AutoLoginMode,
        failedCredentials?: { jid?: string; password?: string; }): AutoLoginDecision {
    const serverKey = getServerKey(state);
    const login = getSavedLogin(state);

    if (state['features/base/jwt']?.jwt || !serverKey || !login) {
        return 'none';
    }

    if (mode === 'connection') {
        if (!failedCredentials) {
            return 'attempt';
        }

        return failedCredentials.jid === login.jid && failedCredentials.password === login.password
            ? 'give-up' : 'none';
    }

    if (state['features/saved-login']?.autoLoginServer === serverKey) {
        return 'wait';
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
