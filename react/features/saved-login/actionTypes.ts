/**
 * The type of (redux) action which clears the pending (not yet confirmed) login.
 *
 * {
 *     type: CLEAR_PENDING_LOGIN
 * }
 */
export const CLEAR_PENDING_LOGIN = 'CLEAR_PENDING_LOGIN';

/**
 * The type of (redux) action which forgets the saved login of a server.
 *
 * {
 *     type: FORGET_SAVED_LOGIN,
 *     serverKey: string
 * }
 */
export const FORGET_SAVED_LOGIN = 'FORGET_SAVED_LOGIN';

/**
 * The type of (redux) action which saves a login for a server and clears the pending login.
 *
 * {
 *     type: SAVE_LOGIN,
 *     login: ISavedLogin,
 *     serverKey: string
 * }
 */
export const SAVE_LOGIN = 'SAVE_LOGIN';

/**
 * The type of (redux) action which sets the server for which an auto-login is in progress.
 *
 * {
 *     type: SET_AUTO_LOGIN_SERVER,
 *     serverKey: string | undefined
 * }
 */
export const SET_AUTO_LOGIN_SERVER = 'SET_AUTO_LOGIN_SERVER';

/**
 * The type of (redux) action which sets the pending (not yet confirmed) login.
 *
 * {
 *     type: SET_PENDING_LOGIN,
 *     pending: IPendingLogin
 * }
 */
export const SET_PENDING_LOGIN = 'SET_PENDING_LOGIN';
