import { usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PetSprite } from '@/components/pet-sprite';
import { petIdle, petPet, petPoke } from '@/lib/ocs';
import type { MoodLevel, Pet } from '@/lib/pet';
import { usePetPlay } from '@/lib/pet-play';

type Look = Pick<
    Pet,
    'name' | 'kind' | 'palette' | 'wear' | 'dyes' | 'stage' | 'crown'
> & { mood: MoodLevel };

/** How long it stays out after the last tap or stroke. */
const IDLE_MS = 6000;

/**
 * Off Home the moonling peeks from the bottom-right corner (spec 2026-12-03-luna-moonling-peek), above the dock on
 * phones. Tapping or stroking it brings it out to play (cosmetic, no XP); left alone, it goes back to peeking.
 */
export function PetPeek() {
    const { pet_peek: pet } = usePage<{ pet_peek?: Look | null }>().props;

    return pet ? <Peek pet={pet} /> : null;
}

function Peek({ pet }: { pet: Look }) {
    const sprite = useRef<HTMLSpanElement>(null);
    const [out, setOut] = useState(false);
    const timer = useRef(0);

    const stay = useCallback(() => {
        setOut(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setOut(false), IDLE_MS);
    }, []);
    useEffect(() => () => window.clearTimeout(timer.current), []);

    useEffect(() => {
        if (sprite.current) {
            return petIdle(sprite.current);
        }
    }, [pet.stage, pet.mood]);

    const tap = useCallback(() => {
        stay();
        if (sprite.current) {
            petPoke(sprite.current);
        }
    }, [stay]);
    const stroked = useCallback(() => {
        stay();
        if (sprite.current) {
            petPet(sprite.current);
        }
    }, [stay]);
    usePetPlay(sprite, { tug: true, onTap: tap, onPet: stroked });

    return (
        <button
            type="button"
            aria-label={`Play with ${pet.name ?? 'your moonling'}`}
            // Pointer taps come from usePetPlay; this is Enter or Space only (a click with no pointer).
            onClick={(e) => {
                if (e.detail === 0) {
                    tap();
                }
            }}
            className={`fixed right-0 bottom-22 z-40 cursor-pointer touch-none transition-transform duration-(--dur-slow) motion-reduce:transition-none sm:bottom-4 ${
                out ? '-translate-x-2 rotate-0' : 'translate-x-[35%] -rotate-12'
            }`}
        >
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
