import { usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PetBubble, useBubble } from '@/components/pet-bubble';
import { PetSprite } from '@/components/pet-sprite';
import { petIdle, petPet, petPoke } from '@/lib/ocs';
import type { MoodLevel, Pet } from '@/lib/pet';
import { usePetPlay } from '@/lib/pet-play';
import { peekLine } from '@/lib/pet-voice';

type Look = Pick<
    Pet,
    'name' | 'kind' | 'palette' | 'wear' | 'dyes' | 'stage' | 'crown'
> & { mood: MoodLevel };

/** How long it stays out after the last tap or stroke. */
const IDLE_MS = 6000;

/**
 * Off Home the moonling peeks from the bottom-right corner (spec 2026-12-03-luna-moonling-peek), above the dock on
 * phones. Tapping or stroking it brings it out to play (cosmetic, no XP), and a tap gets a line (spec
 * 2026-12-03-luna-peek-voice); left alone, it goes back to peeking.
 */
export function PetPeek() {
    const { pet_peek: pet } = usePage<{ pet_peek?: Look | null }>().props;

    return pet ? <Peek pet={pet} /> : null;
}

function Peek({ pet }: { pet: Look }) {
    const sprite = useRef<HTMLSpanElement>(null);
    const [out, setOut] = useState(false);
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
