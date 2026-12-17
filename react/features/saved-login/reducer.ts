import PersistenceRegistry from '../base/redux/PersistenceRegistry';
import ReducerRegistry from '../base/redux/ReducerRegistry';

import {
    CLEAR_PENDING_LOGIN,
    FORGET_SAVED_LOGIN,
    SAVE_LOGIN,
    SET_AUTO_LOGIN_SERVER,
    SET_PENDING_LOGIN
} from './actionTypes';

export type AutoLoginMode = 'connection' | 'conference';

export interface ISavedLogin {
    jid: string;
    password: string;
}

export interface IPendingLogin extends ISavedLogin {
    mode: AutoLoginMode;
}

export interface ISavedLoginState {
    autoLoginServer?: string;
    logins: {
        [serverKey: string]: ISavedLogin;
    };
    pending?: IPendingLogin;
}

export const DEFAULT_STATE: ISavedLoginState = {
    logins: {}
};

const STORE_NAME = 'features/saved-login';

PersistenceRegistry.register(STORE_NAME, { logins: true }, DEFAULT_STATE);

/**
 * Returns the logins map of the state, guarding against bad persisted values.
 *
 * @param {ISavedLoginState} state - The current state.
 * @returns {Object}
 */
function _getLogins(state: ISavedLoginState) {
    const { logins } = state;

    return logins && typeof logins === 'object' ? logins : {};
}

ReducerRegistry.register<ISavedLoginState>(STORE_NAME, (state = DEFAULT_STATE, action): ISavedLoginState => {
    switch (action.type) {
    case CLEAR_PENDING_LOGIN: {
        const { pending: _pending, ...rest } = state;

        return rest;
    }

    case FORGET_SAVED_LOGIN: {
        const { [action.serverKey]: _removed, ...logins } = _getLogins(state);

        return {
            ...state,
            logins
        };
    }

    case SAVE_LOGIN: {
        const { pending: _pending, ...rest } = state;

        return {
            ...rest,
            logins: {
                ..._getLogins(state),
                [action.serverKey]: action.login
            }
        };
    }

    case SET_AUTO_LOGIN_SERVER: {
        if (action.serverKey) {
            return {
                ...state,
                autoLoginServer: action.serverKey
            };
        }

        const { autoLoginServer: _server, ...rest } = state;

        return rest;
    }

    case SET_PENDING_LOGIN:
        return {
            ...state,
            pending: action.pending
        };
    }

    return state;
});
