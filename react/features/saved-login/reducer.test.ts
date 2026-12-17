// @vitest-environment happy-dom

import { Reducer } from 'redux';
import { describe, expect, it } from 'vitest';

import PersistenceRegistry from '../base/redux/PersistenceRegistry';
import ReducerRegistry from '../base/redux/ReducerRegistry';

import { clearPendingLogin, forgetSavedLogin, saveLogin, setAutoLoginServer, setPendingLogin } from './actions';
import { DEFAULT_STATE, ISavedLoginState } from './reducer';

describe('SavedLogin Reducer Unit Tests', () => {
    const reducer: Reducer<ISavedLoginState> = ReducerRegistry._elements['features/saved-login'];

    it('is registered', () => {
        expect(reducer).toBeDefined();
    });

    it('returns default state', () => {
        const state = reducer(undefined, { type: 'UNKNOWN_ACTION' });

        expect(state).toEqual(DEFAULT_STATE);
        expect(state).toEqual({ logins: {} });
    });

    it('saveLogin stores per server and clears pending', () => {
        const state = reducer({
            logins: { 'other.example.com': { jid: 'o@x', password: 'o' } },
            pending: { jid: 'a@x', password: 'p', mode: 'connection', serverKey: 'x' }
        }, saveLogin('meet.example.com', { jid: 'a@x', password: 'p' }));

        expect(state).toEqual({ logins: {
            'meet.example.com': { jid: 'a@x', password: 'p' },
            'other.example.com': { jid: 'o@x', password: 'o' }
        } });
        expect(state.pending).toBeUndefined();
    });

    it('setPendingLogin and clearPendingLogin keep logins and autoLoginServer', () => {
        const initial: ISavedLoginState = {
            autoLoginServer: 'h',
            logins: { h: { jid: 'a', password: 'p' } }
        };
        const pending = { jid: 'b', password: 'q', mode: 'conference' as const, serverKey: 'x' };
        const withPending = reducer(initial, setPendingLogin(pending));

        expect(withPending).toEqual({ ...initial,
            pending });

        const cleared = reducer(withPending, clearPendingLogin());

        expect(cleared).toEqual(initial);
        expect(cleared.pending).toBeUndefined();
    });

    it('normalizes malformed persisted logins on any action', () => {
        // @ts-expect-error testing null persisted logins
        const state = reducer({ logins: null }, { type: 'UNKNOWN_ACTION' });

        expect(state).toEqual({ logins: {} });
    });

    it('drops invalid persisted login entries and keeps valid ones', () => {
        const state = reducer({
            logins: {
                good: { jid: 'a@x', password: 'p' },
                // @ts-expect-error testing malformed persisted entries
                nul: null,
                // @ts-expect-error testing malformed persisted entries
                noPassword: { jid: 'b@x' },
                // @ts-expect-error testing malformed persisted entries
                numeric: { jid: 1, password: 'q' }
            }
        }, { type: 'UNKNOWN_ACTION' });

        expect(state).toEqual({ logins: { good: { jid: 'a@x', password: 'p' } } });
    });

    it('keeps the state reference for valid input on unknown action', () => {
        const initial: ISavedLoginState = { logins: { h: { jid: 'a', password: 'p' } } };

        expect(reducer(initial, { type: 'UNKNOWN_ACTION' })).toBe(initial);
    });

    it('forgetSavedLogin removes only that server', () => {
        const state = reducer({
            logins: {
                a: { jid: 'a@x', password: 'p' },
                b: { jid: 'b@x', password: 'q' }
            }
        }, forgetSavedLogin('a'));

        expect(state).toEqual({ logins: { b: { jid: 'b@x', password: 'q' } } });
    });

    it('setAutoLoginServer sets and clears', () => {
        const set = reducer(DEFAULT_STATE, setAutoLoginServer('h'));

        expect(set.autoLoginServer).toBe('h');

        const cleared = reducer(set, setAutoLoginServer());

        expect(cleared.autoLoginServer).toBeUndefined();
    });

    it('handles null persisted logins', () => {
        // In case persistence has deserialized a null logins map
        // @ts-expect-error testing null persisted logins
        const state = reducer({ logins: null }, saveLogin('h', { jid: 'a', password: 'p' }));

        expect(state).toEqual({ logins: { h: { jid: 'a', password: 'p' } } });
    });

    it('persists only logins', () => {
        expect(PersistenceRegistry._getFilteredState({
            'features/saved-login': {
                logins: { h: { jid: 'a', password: 'p' } },
                pending: { jid: 'b', password: 'q', mode: 'connection', serverKey: 'x' },
                autoLoginServer: 'h'
            }
        })['features/saved-login']).toEqual({ logins: { h: { jid: 'a', password: 'p' } } });
    });
});
