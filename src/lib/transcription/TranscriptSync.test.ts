import { describe, expect, it } from 'vitest';
import { reduceTranscriptUpdate, type TranscriptReceiverState, type TranscriptUpdate } from './TranscriptSync';

const update = (overrides: Partial<TranscriptUpdate> = {}): TranscriptUpdate => ({
    version: 1,
    type: 'transcript',
    sessionId: 'session-a',
    startedAt: 100,
    revision: 0,
    matureText: '',
    immatureText: '',
    status: 'live',
    ...overrides,
});

describe('reduceTranscriptUpdate', () => {
    it('replaces the entire immature region with the latest hypothesis', () => {
        const first = reduceTranscriptUpdate(null, update({
            immatureText: 'I I think this',
            revision: 1,
        }));
        const corrected = reduceTranscriptUpdate(first, update({
            immatureText: 'I think this works',
            revision: 2,
        }));

        expect(corrected?.immatureText).toBe('I think this works');
    });

    it('moves text to mature without requiring diff calculation', () => {
        const next = reduceTranscriptUpdate(null, update({
            revision: 4,
            matureText: 'I think this works.',
            immatureText: 'Now',
        }));

        expect(next?.matureText).toBe('I think this works.');
        expect(next?.immatureText).toBe('Now');
    });

    it('ignores stale revisions and malformed session transitions', () => {
        const state: TranscriptReceiverState = {
            sessionId: 'session-a',
            startedAt: 100,
            revision: 5,
            matureText: 'Current',
            immatureText: 'tail',
            status: 'live',
        };

        expect(reduceTranscriptUpdate(state, update({ revision: 4, immatureText: 'old' }))).toBe(state);
        expect(reduceTranscriptUpdate(state, update({
            sessionId: 'session-b',
            revision: 3,
            startedAt: 99,
        }))).toBe(state);
    });

    it('accepts a new session starting at revision zero', () => {
        const state: TranscriptReceiverState = {
            sessionId: 'session-a',
            startedAt: 100,
            revision: 5,
            matureText: 'Previous',
            immatureText: '',
            status: 'ended',
        };
        const next = reduceTranscriptUpdate(state, update({
            sessionId: 'session-b',
            startedAt: 101,
            revision: 3,
        }));

        expect(next?.sessionId).toBe('session-b');
        expect(next?.matureText).toBe('');
        expect(next?.revision).toBe(3);
    });
});
