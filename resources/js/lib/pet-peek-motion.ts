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
