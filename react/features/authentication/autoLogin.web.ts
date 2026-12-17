import { IReduxState, IStore } from '../app/types';
import { IJitsiConference } from '../base/conference/reducer';
import { AutoLoginMode } from '../saved-login/reducer';

/**
 * Saved logins are not supported on web.
 *
 * @param {IStore} _store - The redux store.
 * @param {AutoLoginMode} _mode - Whether auth is needed for the connection or the conference.
 * @param {Object} _challenge - The challenged conference / connection.
 * @returns {boolean}
 */
export function tryAutoLogin(_store: IStore, _mode: AutoLoginMode, _challenge?: {
    conference?: IJitsiConference;
    connection?: Object;
    failedCredentials?: { jid?: string; password?: string; };
}): boolean {
    return false;
}

/**
 * Saved logins are not supported on web.
 *
 * @param {IReduxState} _state - The redux state.
 * @returns {boolean}
 */
export function isAutoLoginInProgress(_state: IReduxState): boolean {
    return false;
}
