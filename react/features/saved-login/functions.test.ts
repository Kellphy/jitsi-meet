import { describe, expect, it } from 'vitest';

import { IReduxState } from '../app/types';
import { JITSI_CONNECTION_URL_KEY } from '../base/connection/constants';

import {
    getAutoLoginDecision,
    getConnectionUrl,
    getLoginToSave,
    getSavedLogin,
    getServerKey,
    isConnectionForServer,
    sanitizeAuthError
} from './functions';
import { IPendingLogin, ISavedLogin } from './reducer';

const LOGIN: ISavedLogin = {
    jid: 'alice@meet.example.com',
    password: 'secret'
};

interface IOptions {
    autoLoginServer?: string;
    jwt?: string;
    logins?: { [key: string]: ISavedLogin; };
    pending?: IPendingLogin;
    url?: string;
}

function makeState(
        { autoLoginServer, jwt, logins = {}, pending, url = 'https://Meet.Example.com/room' }: IOptions = {}): IReduxState {
    return {
        'features/base/connection': { locationURL: url ? new URL(url) : undefined },
        'features/base/jwt': { jwt },
        'features/saved-login': { autoLoginServer,
            logins,
            pending }
    } as unknown as IReduxState;
}

describe('saved-login functions', () => {
    it('getServerKey returns the lower-cased host', () => {
        expect(getServerKey(makeState())).toBe('meet.example.com');
    });

    it('getServerKey returns undefined without locationURL', () => {
        expect(getServerKey(makeState({ url: '' }))).toBeUndefined();
    });

    it('getSavedLogin returns the login for the current host', () => {
        expect(getSavedLogin(makeState({ logins: { 'meet.example.com': LOGIN } }))).toEqual(LOGIN);
    });

    it('getSavedLogin returns undefined for a different host', () => {
        expect(getSavedLogin(makeState({ logins: { 'other.example.com': LOGIN } }))).toBeUndefined();
    });

    it('getSavedLogin tolerates missing feature state', () => {
        const state = {
            'features/base/connection': { locationURL: new URL('https://meet.example.com/room') },
            'features/base/jwt': {}
        } as unknown as IReduxState;

        expect(getSavedLogin(state)).toBeUndefined();
        expect(getAutoLoginDecision(state, 'connection')).toBe('none');
    });

    it('decision is none with a jwt', () => {
        expect(getAutoLoginDecision(makeState({ jwt: 'x',
            logins: { 'meet.example.com': LOGIN } }), 'connection')).toBe('none');
    });

    it('decision is none without a saved login', () => {
        expect(getAutoLoginDecision(makeState(), 'connection')).toBe('none');
        expect(getAutoLoginDecision(makeState(), 'conference')).toBe('none');
    });

    it('decision is attempt when saved and not yet tried', () => {
        const state = makeState({ logins: { 'meet.example.com': LOGIN } });

        expect(getAutoLoginDecision(state, 'connection')).toBe('attempt');
        expect(getAutoLoginDecision(state, 'conference')).toBe('attempt');
    });

    it('conference decision is wait when already tried for this host', () => {
        const state = makeState({ autoLoginServer: 'meet.example.com',
            logins: { 'meet.example.com': LOGIN } });

        expect(getAutoLoginDecision(state, 'conference')).toBe('wait');
    });

    it('connection decision is driven by the failed credentials, not autoLoginServer', () => {
        const state = makeState({ autoLoginServer: 'meet.example.com',
            logins: { 'meet.example.com': LOGIN } });

        expect(getAutoLoginDecision(state, 'connection')).toBe('attempt');
        expect(getAutoLoginDecision(state, 'connection', { ...LOGIN })).toBe('give-up');
        expect(getAutoLoginDecision(state, 'connection', { jid: LOGIN.jid,
            password: 'typed' })).toBe('none');
        expect(getAutoLoginDecision(state, 'connection', { jid: 'bob@meet.example.com',
            password: LOGIN.password })).toBe('none');
    });

    it('conference decision is attempt when tried for a different host', () => {
        const state = makeState({ autoLoginServer: 'other.example.com',
            logins: { 'meet.example.com': LOGIN } });

        expect(getAutoLoginDecision(state, 'conference')).toBe('attempt');
    });

    it('isConnectionForServer matches the lower-cased host incl. port', () => {
        expect(isConnectionForServer(new URL('https://Meet.Example.com/room'), 'meet.example.com')).toBe(true);
        expect(isConnectionForServer(new URL('https://meet.example.com:8443/r'), 'meet.example.com:8443')).toBe(true);
        expect(isConnectionForServer(new URL('https://meet.example.com:8443/r'), 'meet.example.com')).toBe(false);
        expect(isConnectionForServer(undefined, 'meet.example.com')).toBe(false);
    });

    it('isConnectionForServer rejects a stale connection of server A while B is current', () => {
        const stateB = makeState({ logins: { 'a.example.com': LOGIN,
            'b.example.com': LOGIN },
        url: 'https://b.example.com/room' });
        const connectionA = { [JITSI_CONNECTION_URL_KEY]: new URL('https://a.example.com/room') };

        expect(isConnectionForServer(getConnectionUrl(connectionA), getServerKey(stateB) as string)).toBe(false);
        expect(isConnectionForServer(getConnectionUrl({}), 'b.example.com')).toBe(false);
    });

    it('sanitizeAuthError never includes credentials', () => {
        const error = {
            authenticationError: 'not-authorized',
            credentials: { ...LOGIN },
            message: 'Authentication failed',
            name: 'connection.passwordRequired'
        };
        const logged = JSON.stringify(sanitizeAuthError(error));

        expect(logged).not.toContain(LOGIN.password);
        expect(logged).not.toContain(LOGIN.jid);
        expect(sanitizeAuthError(error)).toEqual({ authenticationError: 'not-authorized',
            message: 'Authentication failed',
            name: 'connection.passwordRequired' });
        expect(sanitizeAuthError('connection.otherError')).toBe('connection.otherError');
        expect(sanitizeAuthError(undefined)).toBeUndefined();
    });

    it('getLoginToSave returns the pending login for the same server and mode', () => {
        const state = makeState({ pending: { ...LOGIN,
            mode: 'connection',
            serverKey: 'meet.example.com' } });

        expect(getLoginToSave(state, 'connection')).toEqual({ login: LOGIN,
            serverKey: 'meet.example.com' });
    });

    it('getLoginToSave returns nothing when submitted for another server', () => {
        const state = makeState({ pending: { ...LOGIN,
            mode: 'connection',
            serverKey: 'a.example.com' },
        url: 'https://b.example.com/room' });

        expect(getLoginToSave(state, 'connection')).toBeUndefined();
    });

    it('getLoginToSave returns nothing on a mode mismatch or without pending', () => {
        const state = makeState({ pending: { ...LOGIN,
            mode: 'conference',
            serverKey: 'meet.example.com' } });

        expect(getLoginToSave(state, 'connection')).toBeUndefined();
        expect(getLoginToSave(makeState(), 'conference')).toBeUndefined();
    });
});
