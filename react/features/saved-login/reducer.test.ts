// @vitest-environment happy-dom

import { Reducer } from 'redux';
import { describe, expect, it } from 'vitest';

import PersistenceRegistry from '../base/redux/PersistenceRegistry';
import ReducerRegistry from '../base/redux/ReducerRegistry';

import { forgetSavedLogin, saveLogin, setAutoLoginServer } from './actions';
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
            logins: {},
            pending: { jid: 'a@x', password: 'p', mode: 'connection' }
        }, saveLogin('meet.example.com', { jid: 'a@x', password: 'p' }));

        expect(state).toEqual({ logins: { 'meet.example.com': { jid: 'a@x', password: 'p' } } });
        expect(state.pending).toBeUndefined();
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
                pending: { jid: 'b', password: 'q', mode: 'connection' },
                autoLoginServer: 'h'
            }
        })['features/saved-login']).toEqual({ logins: { h: { jid: 'a', password: 'p' } } });
    });
});
