import {
    CLEAR_PENDING_LOGIN,
    FORGET_SAVED_LOGIN,
    SAVE_LOGIN,
    SET_AUTO_LOGIN_SERVER,
    SET_PENDING_LOGIN
} from './actionTypes';
import { IPendingLogin, ISavedLogin } from './reducer';

/**
 * Sets the pending (not yet confirmed) login.
 *
 * @param {IPendingLogin} pending - The pending login.
 * @returns {{
 *     type: SET_PENDING_LOGIN,
 *     pending: IPendingLogin
 * }}
 */
export function setPendingLogin(pending: IPendingLogin) {
    return {
        type: SET_PENDING_LOGIN,
        pending
    };
}

/**
 * Clears the pending login.
 *
 * @returns {{
 *     type: CLEAR_PENDING_LOGIN
 * }}
 */
export function clearPendingLogin() {
    return {
        type: CLEAR_PENDING_LOGIN
    };
}

/**
 * Saves a login for a server and clears the pending login.
 *
 * @param {string} serverKey - The lower-cased server host.
 * @param {ISavedLogin} login - The login to save.
 * @returns {{
 *     type: SAVE_LOGIN,
 *     login: ISavedLogin,
 *     serverKey: string
 * }}
 */
export function saveLogin(serverKey: string, login: ISavedLogin) {
    return {
        type: SAVE_LOGIN,
        login,
        serverKey
    };
}

/**
 * Forgets the saved login of a server.
 *
 * @param {string} serverKey - The lower-cased server host.
 * @returns {{
 *     type: FORGET_SAVED_LOGIN,
 *     serverKey: string
 * }}
 */
export function forgetSavedLogin(serverKey: string) {
    return {
        type: FORGET_SAVED_LOGIN,
        serverKey
    };
}

/**
 * Sets (or clears) the server for which an auto-login is in progress.
 *
 * @param {string} [serverKey] - The lower-cased server host, or undefined to clear.
 * @returns {{
 *     type: SET_AUTO_LOGIN_SERVER,
 *     serverKey: (string|undefined)
 * }}
 */
export function setAutoLoginServer(serverKey?: string) {
    return {
        type: SET_AUTO_LOGIN_SERVER,
        serverKey
    };
}
