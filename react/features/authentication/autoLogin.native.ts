import { IReduxState, IStore } from '../app/types';
import { IJitsiConference } from '../base/conference/reducer';
import { connect } from '../base/connection/actions.native';
import { forgetSavedLogin, setAutoLoginServer } from '../saved-login/actions';
import {
    getAutoLoginDecision,
    getConnectionUrl,
    getSavedLogin,
    getServerKey,
    isConnectionForServer
} from '../saved-login/functions';
import { AutoLoginMode } from '../saved-login/reducer';

import { authenticateAndUpgradeRole } from './actions.native';
import { isTokenAuthEnabled } from './functions';

/**
 * The challenge that needs auth.
 */
export interface IAutoLoginChallenge {

    /**
     * The conference that needs auth (conference mode).
     */
    conference?: IJitsiConference;

    /**
     * The connection that was refused (connection mode).
     */
    connection?: Object;

    /**
     * The credentials the refused connection used, if any (connection mode).
     */
    failedCredentials?: { jid?: string; password?: string; };
}

/**
 * Signs in with the saved login of the current server, if there is one and the
 * challenged connection belongs to that server.
 *
 * @param {IStore} store - The redux store.
 * @param {AutoLoginMode} mode - Whether auth is needed for the connection or the conference.
 * @param {IAutoLoginChallenge} challenge - The challenged conference / connection.
 * @returns {boolean} True if the caller must not show its own login UI.
 */
export function tryAutoLogin(store: IStore, mode: AutoLoginMode, challenge: IAutoLoginChallenge = {}): boolean {
    const { dispatch, getState } = store;
    const state = getState();

    if (isTokenAuthEnabled(state)) {
        return false;
    }

    const { conference, connection, failedCredentials } = challenge;
    const serverKey = getServerKey(state);
    const login = getSavedLogin(state);
    const challengedConnection = mode === 'conference' ? conference?.getConnection?.() : connection;

    if (!serverKey || !isConnectionForServer(getConnectionUrl(challengedConnection), serverKey)) {
        return false;
    }

    switch (getAutoLoginDecision(state, mode, failedCredentials)) {
    case 'attempt':
        if (!login || (mode === 'conference' && !conference)) {
            return false;
        }
        dispatch(setAutoLoginServer(serverKey));
        if (mode === 'connection') {
            dispatch(connect(login.jid, login.password));
        } else {
            dispatch(authenticateAndUpgradeRole(login.jid, login.password, conference as IJitsiConference));
        }

        return true;
    case 'wait':
        return true;
    case 'give-up':
        dispatch(forgetSavedLogin(serverKey));
        dispatch(setAutoLoginServer(undefined));

        return false;
    default:
        return false;
    }
}

/**
 * Returns whether an automatic role upgrade with the saved login is running.
 *
 * @param {IReduxState} state - The redux state.
 * @returns {boolean}
 */
export function isAutoLoginInProgress(state: IReduxState): boolean {
    return Boolean(state['features/saved-login']?.autoLoginServer)
        && Boolean(state['features/authentication'].thenableWithCancel);
}
