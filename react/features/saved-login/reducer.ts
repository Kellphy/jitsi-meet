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
    serverKey: string;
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
 * Returns the state with only well-formed saved logins (string jid and
 * password), keeping the reference when nothing needs to be dropped.
 *
 * @param {ISavedLoginState} state - The (possibly rehydrated) state.
 * @returns {ISavedLoginState}
 */
function normalizeLogins(state: ISavedLoginState): ISavedLoginState {
    const logins: { [key: string]: unknown; } | undefined
        = state.logins && typeof state.logins === 'object' ? state.logins : undefined;

    if (!logins) {
        return {
            ...state,
            logins: {}
        };
    }

    const isValid = (entry: unknown) => Boolean(entry) && typeof entry === 'object'
        && typeof (entry as ISavedLogin).jid === 'string'
        && typeof (entry as ISavedLogin).password === 'string';
    const keys = Object.keys(logins);
    const validKeys = keys.filter(key => isValid(logins[key]));

    if (validKeys.length === keys.length) {
        return state;
    }

    const validLogins: ISavedLoginState['logins'] = {};

    for (const key of validKeys) {
        validLogins[key] = logins[key] as ISavedLogin;
    }

    return {
        ...state,
        logins: validLogins
    };
}

ReducerRegistry.register<ISavedLoginState>(STORE_NAME, (inputState = DEFAULT_STATE, action): ISavedLoginState => {
    const state = normalizeLogins(inputState);

    switch (action.type) {
    case CLEAR_PENDING_LOGIN: {
        const { pending: _pending, ...rest } = state;

        return rest;
    }

    case FORGET_SAVED_LOGIN: {
        const { [action.serverKey]: _removed, ...logins } = state.logins;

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
                ...state.logins,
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
