import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    wipLeaveMessage,
    wipMessage,
} from '../../resources/js/lib/wip-message';

/**
 * The message Luna prepares for WIP's Attendance channel after a late is logged: it should read like a person
 * wrote it (a greeting, what happened, the reason, thanks) and vary from one late to the next.
 */
const late = {
    kind: 'late_in' as const,
    date: '2026-11-13',
    start_time: '09:00',
    end_time: '09:47',
    note: '',
};
const TODAY = '2026-11-13';

afterEach(() => vi.restoreAllMocks());

describe('wipMessage', () => {
    it('runs on after a comma greeting and starts a sentence after "!"', () => {
        for (let i = 0; i < 200; i++) {
            const m = wipMessage({ ...late, note: 'Traffic' }, TODAY);

            expect(m).toMatch(
                /^(Hi|Hello|Hey|Good) [a-z, ]+(! [A-Z]|, (I\b|[a-z]))/,
            );
            expect(m).toContain('9:47 AM');
        }
    });

    it('varies the wording from one late to the next', () => {
        const seen = new Set(
            Array.from({ length: 40 }, () => wipMessage(late, TODAY)),
        );

        expect(seen.size).toBeGreaterThan(5);
    });

    it('uses the past tense and the day for an earlier date', () => {
        for (let i = 0; i < 20; i++) {
            const m = wipMessage({ ...late, date: '2026-11-12' }, TODAY);

            expect(m).toContain('November 12');
            expect(m).not.toContain('today');
            expect(m).toContain('9:47 AM');
        }
    });

    it('gives the note as the reason, without doubling its full stop', () => {
        for (let i = 0; i < 20; i++) {
            const m = wipMessage({ ...late, note: 'Traffic on EDSA.' }, TODAY);

            expect(m).toMatch(/traffic.* on EDSA/i);
            expect(m).not.toContain('EDSA..');
        }
    });

    it('names the right times for each kind', () => {
        for (let i = 0; i < 20; i++) {
            expect(
                wipMessage(
                    {
                        ...late,
                        kind: 'early_out',
                        start_time: '17:00',
                        end_time: '18:00',
                    },
                    TODAY,
                ),
            ).toContain('5:00 PM');
            const errand = wipMessage(
                {
                    ...late,
                    kind: 'errand',
                    start_time: '14:00',
                    end_time: '14:25',
                },
                TODAY,
            );
            expect(errand).toContain('2:00 PM');
            expect(errand).toContain('2:25 PM');
        }
    });
});

/**
 * The same, after you log your own leave: it should say when you're away (and back), the part of the day,
 * the reason, and never read the same way twice in a row.
 */
describe('wipLeaveMessage', () => {
    // Fri, Nov 20 2026.
    const leave = {
        from: '2026-11-23',
        to: '',
        part: 'full' as const,
        start_time: '13:00',
        end_time: '15:00',
        note: '',
    };
    const DAY = '2026-11-20';
    const many = (l: typeof leave | Record<string, unknown>, n = 30) =>
        Array.from({ length: n }, () =>
            wipLeaveMessage({ ...leave, ...l }, DAY),
        );

    it('reads like a person: greeting, what and when, thanks', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0);

        expect(wipLeaveMessage(leave, DAY)).toMatch(
            /^Hi team! .*on leave.*November 23.*Thank you!$/,
        );
    });

    it('varies a lot, and never repeats the text it is asked to avoid', () => {
        expect(new Set(many({}, 60)).size).toBeGreaterThan(40);
        for (let i = 0; i < 30; i++) {
            const first = wipLeaveMessage(leave, DAY);
            expect(wipLeaveMessage(leave, DAY, first)).not.toBe(first);
        }
    });

    it('gives the note as the reason, without doubling its full stop', () => {
        for (const m of many({ note: 'Dentist appointment.' })) {
            expect(m).toContain('dentist appointment');
            expect(m).not.toContain('appointment..');
        }
    });

    it('says today, tomorrow, or the day, in the right tense', () => {
        for (const m of many({ from: DAY })) {
            expect(m).toMatch(/today|for the day/i);
            expect(m).not.toMatch(/\bwas\b|\btook\b/);
        }
        for (const m of many({ from: '2026-11-23' })) {
            expect(m).not.toMatch(/\btoday\b|tomorrow/);
            expect(m).toContain('November 23');
        }
        // From Monday the 23rd, Tuesday is tomorrow.
        for (let i = 0; i < 30; i++) {
            const m = wipLeaveMessage(
                { ...leave, from: '2026-11-24' },
                '2026-11-23',
            );
            expect(m).toMatch(/tomorrow/);
            expect(m).not.toMatch(/\btoday\b/);
        }
        // Thursday the 19th is yesterday: past tense, no promises.
        for (const m of many({ from: '2026-11-19' })) {
            expect(m).toMatch(/was|took|wasn't/);
            expect(m).not.toMatch(/I'll|I'm/);
            expect(m).toMatch(/yesterday|November 19/);
        }
        for (const m of many({ from: '2026-11-17' })) {
            expect(m).toContain('November 17');
        }
    });

    it('names both ends of a range', () => {
        for (const m of many({ from: '2026-11-23', to: '2026-11-27' })) {
            expect(m).toContain('November 23');
            expect(m).toContain('November 27');
        }
    });

    it('names the part of the day, or the hours', () => {
        for (const m of many({ part: 'am' })) {
            expect(m).toMatch(/morning|AM/i);
        }
        for (const m of many({ part: 'pm' })) {
            expect(m).toMatch(/afternoon|PM/i);
        }
        for (const m of many({ part: 'hours' })) {
            expect(m).toContain('1:00');
            expect(m).toContain('3:00 PM');
        }
    });

    it('a return day skips the weekend', () => {
        // Leave on Fri the 20th: back on Monday, never Saturday.
        for (const m of many({ from: DAY }, 60)) {
            expect(m).not.toContain('November 21');
            expect(m).not.toMatch(/back tomorrow/i);
        }
    });

    it('stays clean in every tense, part and span', () => {
        const froms = [
            '2026-11-17',
            '2026-11-19',
            DAY,
            '2026-11-23',
            '2026-11-24',
        ];
        const tos = ['', '2026-11-27'];
        const parts = ['full', 'am', 'pm', 'hours'] as const;
        for (const from of froms) {
            for (const to of tos) {
                for (const part of parts) {
                    for (const m of many(
                        { from, to, part, note: 'Family errand' },
                        15,
                    )) {
                        expect(m).not.toMatch(
                            / {2}| ,| \.|\.\.|undefined|NaN|\(\)/,
                        );
                        expect(m).toMatch(/[!.]$/);
                    }
                }
            }
        }
    });
});

/** Every kind of message: whole words, and the note worked into the sentence rather than labelled. */
describe('sounds like a person', () => {
    const kinds = ['late_in', 'lunch', 'early_out', 'errand'] as const;
    const lates = (note: string, date = TODAY, n = 60) =>
        kinds.flatMap((kind) =>
            Array.from({ length: n }, () =>
                wipMessage({ ...late, kind, date, note }, TODAY),
            ),
        );
    const leaves = (note: string, n = 60) =>
        ['2026-11-11', '2026-11-12', TODAY, '2026-11-16'].flatMap((from) =>
            ['', '2026-11-18'].flatMap((to) =>
                (['full', 'am', 'pm', 'hours'] as const).flatMap((part) =>
                    Array.from({ length: n }, () =>
                        wipLeaveMessage(
                            {
                                from,
                                to,
                                part,
                                start_time: '13:00',
                                end_time: '15:00',
                                note,
                            },
                            TODAY,
                        ),
                    ),
                ),
            ),
        );

    it('never shortens a day or month, and never labels the note', () => {
        for (const m of [
            ...lates('Family errand'),
            ...lates('Family errand', '2026-11-12'),
            ...leaves('Family errand'),
        ]) {
            expect(m).not.toMatch(
                /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Nov|FYI|PTO|info)\b/,
            );
            expect(m).not.toMatch(/(reason|context|details|note)( being)?:/i);
            expect(m).not.toMatch(/ {2}| ,| \.|\.\.|undefined|NaN|\{|\}/);
            expect(m).toMatch(/family errand\b/);
            expect(m).not.toMatch(/due to|because of/);
        }
    });

    // What people type, and what a person would say instead.
    it.each([
        [
            'bank Errands',
            /I (have|had) (some bank errands|some errands) to run|I (need|had) to run some errands at the bank/,
        ],
        [
            'family visit during new year:',
            /(I'm|I was) (visiting family for the New Year|spending the New Year with family)/,
        ],
        ['Dentist appointment', /I (have|had) a dentist appointment/],
        ['Emergency', /I (have|had) an emergency/],
        [
            'Heavy traffic on EDSA',
            /traffic on EDSA (is|was) heavy|stuck in heavy traffic on EDSA/i,
        ],
        ['Vacation', /(I'm|I was) (going )?on vacation/],
        ["Mom's birthday", /it('s| was) my mom's birthday/i],
        [
            'sick',
            /I('m not| wasn't) feeling well|I('m| was) (feeling )?(a bit )?under the weather/,
        ],
        [
            'Not feeling well since last night',
            /(feeling well|under the weather) since last night/,
        ],
        ['High fever', /I (have|had) a high fever/],
        ['Attending a wedding', /I('m| was) attending a wedding/],
        [
            'Wedding of my sister',
            /I('m| was) attending the wedding of my sister/,
        ],
        ['My son is sick', /my son is sick/i],
        ['I have a fever', /I have a fever/],
        ['Overslept', /I (overslept|woke up late)/],
        ['To renew my passport', /I (need|had) to renew my passport/],
        ['Passport renewal', /I (need|had) to renew my passport/],
        [
            'pick up my son from school',
            /I (need|had) to pick up my son from school/,
        ],
        ['car wont start', /my car won't start/i],
        [
            'laundry',
            /I (have|had) some laundry to do|I (need|had) to do some laundry/,
        ],
        ['no ride', /I (can't|couldn't) get a ride/],
        ['new year', /celebrating the New Year/],
        ['family lunch', /having a family lunch/],
        ['my son has a checkup', /my son has a checkup/i],
        ['Car broke down', /my car broke down/i],
        ['No internet', /my internet (is|was) down|trouble with my internet/i],
        [
            'Personal matters',
            /I (have|had) a personal matter to attend to|I (need|had) to take care of something personal/,
        ],
        ['Due to flooding', /there('s| was) flooding/i],
        [
            'Car broke down. Waiting for a tow',
            /[.!] Car broke down\. Waiting for a tow\./,
        ],
        ['Costs $& more', /costs \$& more/],
        ['visit to the dentist', /I (need|had) to (see|go to) the dentist/],
        [
            'quick personal agenda',
            /I (have|had) (a quick personal matter|something personal) to (take care of|attend to)/,
        ],
        [
            'Quick trip to the bank',
            /I (need|had) to make a quick trip to the bank/,
        ],
        ['renewal of passport', /I (need|had) to renew my passport/],
        ['payment of bills', /I (need|had) to pay (my|some) bills/],
        ['transport strike', /there('s| was) a transport strike/i],
        ['car repair', /I (need|had) to get my car (fixed|repaired)/],
        ['heavy rain and traffic', /there('s| was) heavy rain and traffic/i],
        ['something came up', /something came up/i],
        ['family', /spending time with family/],
        ['church', /going to church/],
        ['May sakit ako', /[.!] May sakit ako\./],
        ['exhausted', /I('m| was) exhausted/],
        ['blood donation drive', /I (have|had) a blood donation drive/],
        ['house visitors', /I (have|had) some house visitors/],
    ])('says "%s" the way a person would', (note, expected) => {
        for (const m of [
            ...lates(note, TODAY, 15),
            ...lates(note, '2026-11-12', 15),
            ...leaves(note, 5),
        ]) {
            expect(m).toMatch(expected);
            expect(m).not.toMatch(/due to|because of|:\.|[:;,]$|Errands/);
        }
    });

    it('never drops a detail it does not understand', () => {
        for (const note of [
            'Dentist appointment at 3 in Makati',
            'bank errands and groceries',
            'quarterly blood donation drive',
        ]) {
            const last = note.split(' ').at(-1) as string;
            for (const m of [...lates(note, TODAY, 15), ...leaves(note, 3)]) {
                expect(m).toContain(last);
            }
        }
    });

    it('does not say "team" or "all" twice, or spell out what "today" is', () => {
        for (const m of [...lates('Traffic'), ...leaves('Family visit')]) {
            for (const word of [/\bteam\b/gi, /\ball\b/gi, /\beveryone\b/gi]) {
                expect((m.match(word) ?? []).length).toBeLessThan(2);
            }
            expect(m).not.toMatch(/(today|tomorrow|yesterday) \(/);
        }
    });

    it('has plenty of wordings for each kind, and Reword gives a new one', () => {
        for (const kind of kinds) {
            const l = { ...late, kind };
            const seen = new Set(
                Array.from({ length: 60 }, () => wipMessage(l, TODAY)),
            );
            expect(seen.size).toBeGreaterThan(45);
            const first = wipMessage(l, TODAY);
            expect(wipMessage(l, TODAY, first)).not.toBe(first);
        }
    });
});
