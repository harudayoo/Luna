import { describe, expect, it } from 'vitest';

import {
    peekSpots,
    peekTransition,
} from '../../resources/js/lib/pet-peek-motion';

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

describe('peekSpots (spec 2026-12-03-luna-peek-dodge-and-lint)', () => {
    it('covers where its peek shows, at the right edge above its bottom offset', () => {
        const spots = peekSpots(
            { w: 1280, h: 800 },
            { w: 128, h: 128, bottom: 16 },
            0.65,
        );
        expect(spots.length).toBeGreaterThanOrEqual(4);
        for (const p of spots) {
            expect(p.x).toBeGreaterThanOrEqual(1280 - 128 * 0.65);
            expect(p.x).toBeLessThan(1280);
            expect(p.y).toBeGreaterThanOrEqual(800 - 16 - 128);
            expect(p.y).toBeLessThan(800 - 16);
        }
        const ys = spots.map((p) => p.y);
        expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(128 / 2);
    });

    it('follows a phone’s smaller box above the dock', () => {
        for (const p of peekSpots(
            { w: 360, h: 740 },
            { w: 64, h: 64, bottom: 88 },
            0.65,
        )) {
            expect(p.x).toBeGreaterThanOrEqual(360 - 64 * 0.65);
            expect(p.y).toBeGreaterThanOrEqual(740 - 88 - 64);
            expect(p.y).toBeLessThan(740 - 88);
        }
    });
});
