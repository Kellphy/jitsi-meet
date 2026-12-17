import { CANCEL_LOGIN, UPGRADE_ROLE_FINISHED } from '../authentication/actionTypes';
import { openLoginDialog } from '../authentication/actions.native';
import { CONFERENCE_JOINED, SET_ROOM } from '../base/conference/actionTypes';
import { checkIfCanJoin } from '../base/conference/actions.native';
import { CONNECTION_ESTABLISHED, CONNECTION_FAILED } from '../base/connection/actionTypes';
import MiddlewareRegistry from '../base/redux/MiddlewareRegistry';

import {
    clearPendingLogin,
    forgetSavedLogin,
    saveLogin,
    setAutoLoginServer
} from './actions';
import { getServerKey } from './functions';

MiddlewareRegistry.register(({ dispatch, getState }) => next => action => {
    const result = next(action);
    const state = getState();
    const { autoLoginServer, pending } = state['features/saved-login'] ?? {};
    const serverKey = getServerKey(state);

    switch (action.type) {
    case CONNECTION_ESTABLISHED:
        if (pending?.mode === 'connection' && serverKey) {
            dispatch(saveLogin(serverKey, {
                jid: pending.jid,
                password: pending.password
            }));
        }
        autoLoginServer && dispatch(setAutoLoginServer(undefined));
        break;

    case UPGRADE_ROLE_FINISHED: {
        const { error, progress } = action;

        if (error) {
            dispatch(clearPendingLogin());
            if (autoLoginServer) {
                dispatch(forgetSavedLogin(autoLoginServer));
                dispatch(setAutoLoginServer(undefined));
                dispatch(openLoginDialog());
            }
        } else if (progress === 1) {
            if (pending?.mode === 'conference' && serverKey) {
                dispatch(saveLogin(serverKey, {
                    jid: pending.jid,
                    password: pending.password
                }));
            }

            // Join right away instead of waiting for the next "wait for owner" tick.
            autoLoginServer && dispatch(checkIfCanJoin());
        }
        break;
    }

    case CONNECTION_FAILED:
        action.error?.credentials && dispatch(clearPendingLogin());
        break;

    case CANCEL_LOGIN:
        dispatch(clearPendingLogin());
        break;

    case SET_ROOM:
    case CONFERENCE_JOINED:
        autoLoginServer && dispatch(setAutoLoginServer(undefined));
        break;
    }

    return result;
});
