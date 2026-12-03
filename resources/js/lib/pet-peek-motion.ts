/**
 * The corner moonling's way on and off the screen (spec 2026-12-03-luna-peek-home-transitions): Home sends no look,
 * every other page does. Leaving Home it enters; going to Home it leaves. The first load (`before` undefined) and
 * moving between other pages have no transition.
 */
export function peekTransition(
    before: object | null | undefined,
    after: object | null,
): 'enter' | 'leave' | null {
    if (before === null && after) {
        return 'enter';
    }
    if (before && after === null) {
        return 'leave';
    }

    return null;
}

/**
 * Where its usual peek shows (spec 2026-12-03-luna-peek-dodge-and-lint): a grid of points over the `visible` share of
 * its box at the right edge, `bottom` px above the viewport's bottom. Taken from its untransformed box, so the check
 * reads the same whatever pose it is in now.
 */
export function peekSpots(
    view: { w: number; h: number },
    box: { w: number; h: number; bottom: number },
    visible: number,
): { x: number; y: number }[] {
    const left = view.w - box.w * visible;
    const top = view.h - box.bottom - box.h;
    const spots = [];
    for (const fx of [0.15, 0.5, 0.85]) {
        for (const fy of [0.15, 0.5, 0.85]) {
            spots.push({
                x: left + (view.w - left) * fx,
                y: top + box.h * fy,
            });
        }
    }

    return spots;
}
