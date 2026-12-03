import { usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PetBubble, useBubble } from '@/components/pet-bubble';
import { PetSprite } from '@/components/pet-sprite';
import { ocs, petIdle, petPet, petPoke } from '@/lib/ocs';
import type { MoodLevel, Pet } from '@/lib/pet';
import { peekSpots, peekTransition } from '@/lib/pet-peek-motion';
import { usePetPlay } from '@/lib/pet-play';
import { peekLine } from '@/lib/pet-voice';

type Look = Pick<
    Pet,
    'name' | 'kind' | 'palette' | 'wear' | 'dyes' | 'stage' | 'crown'
> & { mood: MoodLevel };

/** How long it stays out after the last tap or stroke. */
const IDLE_MS = 6000;

/** The --dur-slow slide, and how long it shows just its eyes on the way in or out. */
const SLIDE_MS = 560;

/** The share of its box its usual peek shows (POSE.peek moves it 35% off the edge). */
const PEEK_SHOWS = 0.65;
const EYES_MS = 700;

/** Off the screen, just its eyes past the edge, its usual peek, and out to play. */
const POSE = {
    hidden: 'translate-x-[110%] -rotate-12',
    eyes: 'translate-x-[60%] -rotate-20',
    peek: 'translate-x-[35%] -rotate-12',
    // Something to tap sits behind its peek: it ducks to a sliver, still there to tap.
    tucked: 'translate-x-[88%] -rotate-12',
    out: '-translate-x-2 rotate-0',
};
type Phase = 'enter' | 'leave' | null;

/**
 * Off Home the moonling peeks from the bottom-right corner (spec 2026-12-03-luna-moonling-peek), above the dock on
 * phones. Tapping or stroking it brings it out to play (cosmetic, no XP), and a tap gets a line (spec
 * 2026-12-03-luna-peek-voice); left alone, it goes back to peeking. Leaving Home it shows its eyes first, then
 * settles in; going to Home it hides into the corner, then is gone (spec 2026-12-03-luna-peek-home-transitions).
 */
export function PetPeek() {
    const now = usePage<{ pet_peek?: Look | null }>().props.pet_peek ?? null;
    const [before, setBefore] = useState(now);
    const [shown, setShown] = useState(now);
    const [phase, setPhase] = useState<Phase>(null);

    // The layout stays mounted across pages, so this sees Home's null come and go.
    if (now !== before) {
        setBefore(now);
        const move = ocs().reduced() ? null : peekTransition(before, now);
        if (now) {
            setShown(now);
            // Between other pages it keeps its phase, so an entrance under way still lands.
            if (move === 'enter') {
                setPhase('enter');
            }
        } else if (move === 'leave') {
            setPhase('leave');
        } else {
            setShown(null);
        }
    }

    return shown ? (
        <Peek
            pet={shown}
            phase={phase}
            onGone={() => {
                setShown(null);
                setPhase(null);
            }}
        />
    ) : null;
}

function Peek({
    pet,
    phase,
    onGone,
}: {
    pet: Look;
    phase: Phase;
    onGone: () => void;
}) {
    const sprite = useRef<HTMLSpanElement>(null);
    const [out, setOut] = useState(false);
    const [pose, setPose] = useState<keyof typeof POSE>(
        phase === 'enter' ? 'hidden' : 'peek',
    );
    const button = useRef<HTMLButtonElement>(null);
    const [tucked, setTucked] = useState(false);
    const { url: page } = usePage();

    // Is a link or button behind where it peeks? Checked on scroll, resize and page change.
    useEffect(() => {
        let frame = 0;
        const check = () => {
            const el = button.current;
            if (!el) {
                return;
            }
            const spots = peekSpots(
                { w: window.innerWidth, h: window.innerHeight },
                {
                    w: el.offsetWidth,
                    h: el.offsetHeight,
                    bottom: parseFloat(getComputedStyle(el).bottom) || 0,
                },
                PEEK_SHOWS,
            );
            setTucked(
                spots.some(({ x, y }) =>
                    document
                        .elementsFromPoint(x, y)
                        .some(
                            (hit) =>
                                !el.contains(hit) &&
                                hit.closest(
                                    'a, button, input, select, textarea, [role="button"]',
                                ) !== null,
                        ),
                ),
            );
        };
        const soon = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(check);
        };
        // After the page has drawn.
        const first = window.setTimeout(check, 300);
        window.addEventListener('scroll', soon, { passive: true });
        window.addEventListener('resize', soon);

        return () => {
            window.clearTimeout(first);
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', soon);
            window.removeEventListener('resize', soon);
        };
    }, [page]);
    const timer = useRef(0);
    const { url } = usePage();
    const [line, say] = useBubble();
    const last = useRef<string>(undefined);
    const speak = useRef(0);

    const stay = useCallback(() => {
        setOut(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setOut(false), IDLE_MS);
    }, []);
    useEffect(
        () => () => {
            window.clearTimeout(timer.current);
            window.clearTimeout(speak.current);
        },
        [],
    );

    useEffect(() => {
        if (sprite.current) {
            return petIdle(sprite.current);
        }
    }, [pet.stage, pet.mood]);

    // In: off the screen, then just its eyes, then its peek. Out: just its eyes, then off the screen, then gone.
    useEffect(() => {
        if (!phase) {
            return;
        }
        const steps =
            phase === 'enter'
                ? [
                      [40, () => setPose('eyes')],
                      [40 + SLIDE_MS + EYES_MS, () => setPose('peek')],
                  ]
                : [
                      [0, () => setOut(false)],
                      [0, () => setPose('eyes')],
                      [SLIDE_MS + 200, () => setPose('hidden')],
                      [2 * SLIDE_MS + 200, onGone],
                  ];
        const timers = (steps as [number, () => void][]).map(([ms, step]) =>
            window.setTimeout(step, ms),
        );

        return () => timers.forEach((t) => window.clearTimeout(t));
        // onGone is a new function each render; the steps only follow the phase.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase]);

    // It speaks once the hop lands.
    const tap = useCallback(() => {
        stay();
        const wait = sprite.current ? petPoke(sprite.current) : 0;
        const text = peekLine(
            pet.mood,
            pet.kind,
            url,
            Math.random,
            last.current,
        );
        last.current = text;
        window.clearTimeout(speak.current);
        speak.current = window.setTimeout(() => say(text), wait);
    }, [stay, say, pet.mood, pet.kind, url]);
    const stroked = useCallback(() => {
        stay();
        if (sprite.current) {
            petPet(sprite.current);
        }
    }, [stay]);
    usePetPlay(sprite, { tug: true, onTap: tap, onPet: stroked });

    return (
        <button
            ref={button}
            type="button"
            aria-label={`Play with ${pet.name ?? 'your moonling'}`}
            // Pointer taps come from usePetPlay; this is Enter or Space only (a click with no pointer).
            onClick={(e) => {
                if (e.detail === 0) {
                    tap();
                }
            }}
            className={`fixed right-0 bottom-22 z-40 cursor-pointer touch-none transition-transform duration-(--dur-slow) motion-reduce:transition-none sm:bottom-4 ${
                out && phase !== 'leave'
                    ? POSE.out
                    : pose === 'peek' && tucked
                      ? POSE.tucked
                      : POSE[pose]
            }`}
        >
            <PetBubble text={line} place="corner" />
            <span ref={sprite} className="inline-block">
                <PetSprite
                    stage={pet.stage}
                    kind={pet.kind}
                    palette={pet.palette}
                    wear={pet.wear}
                    dyes={pet.dyes}
                    crown={pet.crown}
                    mood={pet.mood}
                    title={pet.name ?? 'Your moonling'}
                    className="size-16 sm:size-24 lg:size-32"
                />
            </span>
        </button>
    );
}
