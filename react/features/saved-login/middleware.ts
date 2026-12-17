import { CANCEL_LOGIN, UPGRADE_ROLE_FINISHED } from '../authentication/actionTypes';
import { stopWaitForOwner } from '../authentication/actions.any';
import { openLoginDialog } from '../authentication/actions.native';
import { CONFERENCE_JOINED, SET_ROOM } from '../base/conference/actionTypes';
import { checkIfCanJoin } from '../base/conference/actions.native';
import { CONNECTION_ESTABLISHED, CONNECTION_FAILED } from '../base/connection/actionTypes';
import MiddlewareRegistry from '../base/redux/MiddlewareRegistry';
import PersistenceRegistry from '../base/redux/PersistenceRegistry';

import { FORGET_SAVED_LOGIN, SAVE_LOGIN } from './actionTypes';
import {
    clearPendingLogin,
    forgetSavedLogin,
    saveLogin,
    setAutoLoginServer
} from './actions';
import { getConnectionUrl, getLoginToSave, isConnectionForServer } from './functions';

MiddlewareRegistry.register(({ dispatch, getState }) => next => action => {
    // The authentication reducer drops this on UPGRADE_ROLE_FINISHED, so read it first.
    const { thenableWithCancel } = getState()['features/authentication'];
    const result = next(action);
    const state = getState();
    const { autoLoginServer } = state['features/saved-login'] ?? {};

    switch (action.type) {
    case CONNECTION_ESTABLISHED: {
        const toSave = getLoginToSave(state, 'connection');

        toSave
            && isConnectionForServer(getConnectionUrl(action.connection), toSave.serverKey)
            && dispatch(saveLogin(toSave.serverKey, toSave.login));
        autoLoginServer && dispatch(setAutoLoginServer(undefined));
        break;
    }

    case UPGRADE_ROLE_FINISHED: {
        const { error, progress } = action;

        // Ignore completions of a process that is no longer the current one.
        if (action.thenableWithCancel !== thenableWithCancel) {
            break;
        }

        if (error) {
            dispatch(clearPendingLogin());
            if (autoLoginServer) {
                dispatch(forgetSavedLogin(autoLoginServer));
                dispatch(setAutoLoginServer(undefined));
                dispatch(openLoginDialog());
            }
        } else if (progress === 1) {
            const toSave = getLoginToSave(state, 'conference');

            toSave && dispatch(saveLogin(toSave.serverKey, toSave.login));

            // Join right away instead of waiting for the next "wait for owner" tick.
            if (autoLoginServer) {
                dispatch(stopWaitForOwner());
                dispatch(checkIfCanJoin());
            }
        }
        break;
    }

    case SAVE_LOGIN:
    case FORGET_SAVED_LOGIN:
        // Do not wait for the throttled persistence.
        PersistenceRegistry.persistState(state);
        break;

    case CONNECTION_FAILED:
        action.error?.credentials && dispatch(clearPendingLogin());
        break;

    case CANCEL_LOGIN:
        dispatch(clearPendingLogin());
        break;

    case SET_ROOM:
        dispatch(clearPendingLogin());
        autoLoginServer && dispatch(setAutoLoginServer(undefined));
        break;

    case CONFERENCE_JOINED:
        autoLoginServer && dispatch(setAutoLoginServer(undefined));
        break;
    }

    return result;
});
