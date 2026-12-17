import { IReduxState, IStore } from '../app/types';
import { IJitsiConference } from '../base/conference/reducer';
import { connect } from '../base/connection/actions.native';
import { forgetSavedLogin, setAutoLoginServer } from '../saved-login/actions';
import { getAutoLoginDecision, getSavedLogin, getServerKey } from '../saved-login/functions';
import { AutoLoginMode } from '../saved-login/reducer';

import { authenticateAndUpgradeRole } from './actions.native';
import { isTokenAuthEnabled } from './functions';

/**
 * Signs in with the saved login of the current server, if there is one.
 *
 * @param {IStore} store - The redux store.
 * @param {AutoLoginMode} mode - Whether auth is needed for the connection or the conference.
 * @param {IJitsiConference} conference - The conference that needs auth (conference mode).
 * @returns {boolean} True if the caller must not show its own login UI.
 */
export function tryAutoLogin(store: IStore, mode: AutoLoginMode, conference?: IJitsiConference): boolean {
    const { dispatch, getState } = store;
    const state = getState();

    if (isTokenAuthEnabled(state)) {
        return false;
    }

    const serverKey = getServerKey(state);
    const login = getSavedLogin(state);

    switch (getAutoLoginDecision(state, mode)) {
    case 'attempt':
        if (!serverKey || !login || (mode === 'conference' && !conference)) {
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
        serverKey && dispatch(forgetSavedLogin(serverKey));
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
