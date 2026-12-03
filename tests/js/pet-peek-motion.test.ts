import { describe, expect, it } from 'vitest';

import { peekTransition } from '../../resources/js/lib/pet-peek-motion';

describe('peekTransition (spec 2026-12-03-luna-peek-home-transitions)', () => {
    const look = { kind: 'moon' };

    it('enters when leaving Home and leaves when going to Home', () => {
        expect(peekTransition(null, look)).toBe('enter');
        expect(peekTransition(look, null)).toBe('leave');
    });

    it('has no transition on the first load or between other pages', () => {
        expect(peekTransition(undefined, look)).toBeNull();
        expect(peekTransition(undefined, null)).toBeNull();
        expect(peekTransition(look, { kind: 'star' })).toBeNull();
        expect(peekTransition(null, null)).toBeNull();
    });
});
