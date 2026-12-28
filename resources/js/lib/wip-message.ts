/*
 * The message Luna prepares for WIP's OCS Attendance channel after someone logs a late or a leave. Pure (no UI), so it's
 * unit-tested in tests/js/wip-message.test.ts.
 */

import type { Reason } from '@/lib/wip-reason';
import { capital, reasonFor } from '@/lib/wip-reason';

export type LateKind = 'late_in' | 'lunch' | 'early_out' | 'errand';

export type LateDetails = {
    kind: LateKind;
    date: string;
    start_time: string;
    end_time: string;
    note: string;
};

/** "09:47" -> "9:47 AM". */
export const clock = (t: string) => {
    const [h, m] = t.split(':').map(Number);

    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** "2026-11-12" -> "Thu, Nov 12". */
export const longDay = (iso: string) =>
    new Intl.DateTimeFormat('en-PH', {
        timeZone: 'UTC',
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    }).format(new Date(`${iso}T00:00:00Z`));

const pick = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

/** The office hour now (Asia/Manila), for a good-morning or good-afternoon greeting. */
const officeHour = () =>
    Number(
        new Intl.DateTimeFormat('en-PH', {
            timeZone: 'Asia/Manila',
            hour: 'numeric',
            hourCycle: 'h23',
        }).format(new Date()),
    );

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', ...opts }).format(
        new Date(`${iso}T00:00:00Z`),
    );
const weekday = (iso: string) => fmt(iso, { weekday: 'long' });
const monthDay = (iso: string) => fmt(iso, { month: 'long', day: 'numeric' });
/** "2026-11-12" -> "Thursday, November 12": the messages never shorten a day or month. */
const fullDay = (iso: string) => `${weekday(iso)}, ${monthDay(iso)}`;

const greetings = () => [
    'Hi team!',
    'Hi team,',
    'Hello team!',
    'Hi everyone!',
    'Hello everyone,',
    'Hi all,',
    'Hey team!',
    'Hey everyone,',
    'Hello all!',
    'Good day, team!',
    officeHour() < 12 ? 'Good morning, team!' : 'Good afternoon, team!',
    officeHour() < 12 ? 'Good morning, everyone!' : 'Good afternoon, everyone!',
];

const LEADS = [
    'just a heads up,',
    'quick heads up,',
    'just letting you know that',
    '',
    '',
    '',
    '',
    '',
];

const LEADS_PAST = [
    'sorry for the late post.',
    'sorry, I forgot to post this earlier.',
    'just posting this for the record.',
    '',
    '',
    '',
    '',
];

const THANKS = [
    'Thank you!',
    'Thanks!',
    'Thanks, team!',
    'Thank you, everyone!',
    'Thanks for understanding!',
    'Thank you for understanding!',
    'Thanks, all!',
    'Thanks a lot!',
    'Thank you so much!',
    'Thanks, everyone!',
    'Salamat!',
];

/** The same news in two shapes: opening the message, or following the reason ("..., so I'm ..."). */
type News = { tell: string[]; so: string[] };

/**
 * Greeting, lead-in, the news told together with the reason, anything extra, and a thanks. With a reason it
 * reads "I had some errands to run, so I'm starting at 11:04 AM today.", "I'm starting late today, at
 * 11:04 AM. I had some errands to run." or "I'm starting at 11:04 AM today because I had some errands to run."
 */
function compose(
    { tell, so }: News,
    { clause, thing, own }: Reason,
    past: boolean,
    extra = '',
): string {
    // Nobody says "Hi team! ... Thanks, team!".
    const repeats = (a: string, b: string) =>
        ['team', 'all', 'everyone'].some((w) =>
            [a, b].every((t) => new RegExp(`\\b${w}\\b`, 'i').test(t)),
        );
    const greeting = pick(greetings().filter((g) => !repeats(g, extra)));
    const lead = pick(past ? LEADS_PAST : LEADS);
    const said = clause
        ? pick([
              `${clause}, so ${pick(so)}.`,
              `${clause}, so ${pick(so)}.`,
              // One sentence of news before the reason: three short ones in a row sound clipped.
              `${pick(tell.filter((t) => !/[.!] /.test(t)))}. ${capital(clause)}.`,
              `${pick(so)} because ${clause}.`,
          ])
        : thing
          ? `${pick(so)} because of ${thing}.`
          : `${pick(tell)}.`;
    const body = lead.endsWith('.')
        ? `${lead} ${capital(said)}`
        : [lead, said].filter(Boolean).join(' ');
    // A comma greeting runs on in lower case ("Hi team, just a heads up..."); after "!" a new sentence starts.
    const line = greeting.endsWith(',') ? body : capital(body);

    const thanks = THANKS.filter((t) => !repeats(t, `${greeting} ${extra}`));

    return [greeting, line, own, extra, pick(thanks)].filter(Boolean).join(' ');
}

/** Tries again while the text is the one to avoid (the one on screen, for Reword). */
function fresh(write: () => string, avoid?: string): string {
    let message = write();
    for (let i = 0; i < 25 && message === avoid; i++) {
        message = write();
    }

    return message;
}

/**
 * Worded the way a person would write it, and different each time: a greeting, what happened (present
 * tense for today, past for an earlier day) told around the reason in the note, and a thanks. e.g.
 * "Hi team! I got stuck in traffic, so I'm starting at 9:47 AM today. Thank you!"
 * People can still edit it before copying. `avoid` is a text never to return.
 */
export function wipMessage(
    late: LateDetails,
    today: string,
    avoid?: string,
): string {
    return fresh(() => composeLate(late, today), avoid);
}

function composeLate(late: LateDetails, today: string): string {
    const from = clock(late.start_time);
    const to = clock(late.end_time);
    const when = `on ${fullDay(late.date)}`;
    const past = late.date !== today;

    const news: Record<LateKind, News> = past
        ? {
              late_in: {
                  tell: [
                      `I came in late ${when}, at ${to}`,
                      `I had a late start ${when}. I was in at ${to}`,
                      `I started late ${when}, at ${to}`,
                      `I was late ${when} and started at ${to}`,
                  ],
                  so: [
                      `I started at ${to} ${when}`,
                      `I only got in at ${to} ${when}`,
                      `I came in at ${to} ${when}`,
                      `I was late ${when} and started at ${to}`,
                  ],
              },
              lunch: {
                  tell: [
                      `I had a longer lunch ${when} and was back at ${to}`,
                      `my lunch ran long ${when}. I was back at ${to}`,
                      `I got back late from lunch ${when}, at ${to}`,
                      `I extended my lunch until ${to} ${when}`,
                  ],
                  so: [
                      `I was back from lunch at ${to} ${when}`,
                      `I extended my lunch until ${to} ${when}`,
                      `I took a longer lunch ${when} and was back at ${to}`,
                      `I only got back from lunch at ${to} ${when}`,
                  ],
              },
              early_out: {
                  tell: [
                      `I left early ${when}, at ${from}`,
                      `I logged off early ${when}, at ${from}`,
                      `I ended my day early ${when}. I logged off at ${from}`,
                      `I headed out early ${when}, at ${from}`,
                  ],
                  so: [
                      `I left at ${from} ${when}`,
                      `I logged off at ${from} ${when}`,
                      `I left early ${when} and logged off at ${from}`,
                      `I was only online until ${from} ${when}`,
                  ],
              },
              errand: {
                  tell: [
                      `I stepped out ${when} from ${from} to ${to}`,
                      `I was away from my desk from ${from} to ${to} ${when}`,
                      `I had to step out for a bit ${when}. I was gone from ${from} to ${to}`,
                      `I was offline from ${from} to ${to} ${when}`,
                  ],
                  so: [
                      `I was out from ${from} to ${to} ${when}`,
                      `I stepped out from ${from} to ${to} ${when}`,
                      `I was offline from ${from} to ${to} ${when}`,
                      `I was away from my desk from ${from} to ${to} ${when}`,
                  ],
              },
          }
        : {
              late_in: {
                  tell: [
                      `I'm running late today. I'm starting at ${to}`,
                      `I'm starting a bit late today, at ${to}`,
                      `I'm in a little late today and starting at ${to}`,
                      `I'm late today, sorry! I'm starting at ${to}`,
                      `I'm having a late start today. I'm in at ${to}`,
                      `my day is starting a little late, at ${to}`,
                  ],
                  so: [
                      `I'm starting at ${to} today`,
                      `I'm a bit late today and starting at ${to}`,
                      `I'm logging in at ${to} today`,
                      `my day is starting at ${to}`,
                      `I'm only getting started at ${to} today`,
                      `I'm starting my day at ${to}`,
                  ],
              },
              lunch: {
                  tell: [
                      `I'm taking a longer lunch today. I'll be back at ${to}`,
                      `I'll be back from lunch a little later than usual, at ${to}`,
                      `my lunch will run a bit long today, but I'll be back by ${to}`,
                      `I'm extending my lunch until ${to} today`,
                      `I need a bit more time for lunch today. I'll be back by ${to}`,
                  ],
                  so: [
                      `I'll be back from lunch at ${to} today`,
                      `I'm extending my lunch until ${to} today`,
                      `I'll be on a longer lunch until ${to}`,
                      `I'm taking a longer lunch today and will be back at ${to}`,
                      `I won't be back from lunch until ${to} today`,
                  ],
              },
              early_out: {
                  tell: [
                      `I'm leaving early today, at ${from}`,
                      `I'm logging off early today, at ${from}`,
                      `I'm heading out a bit early today, at ${from}`,
                      `I'll be ending my day early. I'm logging off at ${from}`,
                      `I'm only around until ${from} today`,
                      `I'm wrapping up early today and logging off at ${from}`,
                  ],
                  so: [
                      `I'll be logging off at ${from} today`,
                      `I'm leaving at ${from} today`,
                      `I'll only be online until ${from} today`,
                      `I'm heading out at ${from} today`,
                      `I'm ending my day early and logging off at ${from}`,
                      `I'll be out by ${from} today`,
                  ],
              },
              errand: {
                  tell: [
                      `I'm stepping out for a bit today. I'll be gone from ${from} to ${to}`,
                      `I'll be out for a while today, from ${from} to ${to}`,
                      `I'll be away from my desk from ${from} to ${to} today`,
                      `I'm stepping out at ${from} today and should be back by ${to}`,
                      `I'll be offline from ${from} to ${to} today`,
                  ],
                  so: [
                      `I'll be out from ${from} to ${to} today`,
                      `I'm stepping out at ${from} today and should be back by ${to}`,
                      `I'll be offline from ${from} to ${to} today`,
                      `I'll be away from my desk from ${from} to ${to} today`,
                      `I'll be stepping out from ${from} to ${to} today`,
                  ],
              },
          };

    return compose(
        news[late.kind],
        reasonFor(late.note, { past, done: past || late.kind === 'late_in' }),
        past,
    );
}

export type LeavePart = 'full' | 'am' | 'pm' | 'hours';

export type LeaveDetails = {
    from: string;
    /** Empty for a single day. */
    to: string;
    part: LeavePart;
    /** Only read for part "hours". */
    start_time: string;
    end_time: string;
    note: string;
};

const addDays = (iso: string, n: number) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);

    return d.toISOString().slice(0, 10);
};
/** The first weekday after a date (holidays aren't known here; the text stays editable). */
const nextWeekday = (iso: string) => {
    let d = addDays(iso, 1);
    while ([0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())) {
        d = addDays(d, 1);
    }

    return d;
};

/**
 * The message for WIP's Attendance channel after you log your own leave, built like a late's: a greeting,
 * a lead-in, what and when (today, tomorrow, a day or a range, in the right tense) told around the reason, when you're back, and a thanks. `avoid` is a text never to return.
 */
export function wipLeaveMessage(
    leave: LeaveDetails,
    today: string,
    avoid?: string,
): string {
    return fresh(() => composeLeave(leave, today), avoid);
}

/** When the leave is, ready to follow "I'll be on leave". */
function leaveSpan(
    { from, part, start_time, end_time }: LeaveDetails,
    end: string,
    today: string,
): string {
    const near: Record<string, string> = {
        [today]: 'today',
        [addDays(today, 1)]: 'tomorrow',
        [addDays(today, -1)]: 'yesterday',
    };
    const name = (iso: string) => near[iso] ?? fullDay(iso);
    const hours = pick([
        `from ${clock(start_time)} to ${clock(end_time)}`,
        `between ${clock(start_time)} and ${clock(end_time)}`,
    ]);

    if (end !== from) {
        const days =
            from < today && end >= today
                ? pick([`until ${name(end)}`, `through ${name(end)}`])
                : pick([
                      `from ${name(from)} to ${name(end)}`,
                      `from ${name(from)} until ${name(end)}`,
                      `from ${name(from)} through ${name(end)}`,
                  ]);

        return {
            full: days,
            am: `in the mornings ${days}`,
            pm: `in the afternoons ${days}`,
            hours: `${hours} each day, ${days}`,
        }[part];
    }

    const word = near[from];
    if (part === 'am' || part === 'pm') {
        const half = part === 'am' ? 'morning' : 'afternoon';

        return word
            ? `${word === 'today' ? 'this' : word} ${half}`
            : pick([
                  `on ${weekday(from)} ${half}, ${monthDay(from)}`,
                  `on the ${half} of ${fullDay(from)}`,
              ]);
    }

    const day = word ?? `on ${fullDay(from)}`;

    return part === 'full' ? day : pick([`${hours} ${day}`, `${day} ${hours}`]);
}

function composeLeave(leave: LeaveDetails, today: string): string {
    const { from, part } = leave;
    const end = leave.to && leave.to > from ? leave.to : from;
    const range = end !== from;
    const tense = end < today ? 'past' : from <= today ? 'now' : 'future';
    const past = tense === 'past';
    const span = leaveSpan(leave, end, today);
    // A whole single day also reads as "I'm taking tomorrow off".
    const dayOff = part === 'full' && !range ? span.replace(/^on /, '') : null;

    const said = {
        future: [
            `I'll be on leave ${span}`,
            `I'll be out ${span}`,
            `I'll be off ${span}`,
            `I'll be away ${span}`,
            `I'm taking a leave ${span}`,
            `I won't be in ${span}`,
            `I won't be online ${span}`,
            `I'll be off work ${span}`,
            ...(dayOff
                ? [`I'm taking ${dayOff} off`, `I'll be taking ${dayOff} off`]
                : []),
        ],
        now: [
            `I'm on leave ${span}`,
            `I'm out ${span}`,
            `I'm off ${span}`,
            `I'm away ${span}`,
            `I'm taking a leave ${span}`,
            `I won't be in ${span}`,
            `I won't be online ${span}`,
            `I'm off work ${span}`,
            ...(dayOff
                ? [`I'm taking ${dayOff} off`, "I'm taking the day off today"]
                : []),
        ],
        past: [
            `I was on leave ${span}`,
            `I was out ${span}`,
            `I was off ${span}`,
            `I was away ${span}`,
            `I took a leave ${span}`,
            `I wasn't in ${span}`,
            `I wasn't online ${span}`,
            ...(dayOff ? [`I took ${dayOff} off`] : []),
        ],
    }[tense];

    // When you're back: the next weekday after a day off; later the same day after a morning or some hours.
    const back = nextWeekday(end);
    const onBack =
        back === addDays(today, 1) ? 'tomorrow' : `on ${fullDay(back)}`;
    const e = clock(leave.end_time);
    const returns = past
        ? []
        : part === 'full' || part === 'pm'
          ? [
                `I'll be back ${onBack}.`,
                `I'll be back at work ${onBack}.`,
                `I'll be online again ${onBack}.`,
                `I'll catch up on messages when I'm back ${onBack}.`,
                `See you all ${onBack}!`,
            ]
          : range
            ? []
            : part === 'am'
              ? [
                    "I'll be back by 1:00 PM.",
                    "I'll be back after lunch.",
                    "I'll be online again by 1:00 PM.",
                    "I'll be in for the afternoon.",
                ]
              : leave.end_time < '18:00'
                ? [
                      `I'll be back by ${e}.`,
                      `I'll be back online at ${e}.`,
                      "I'll be back right after.",
                  ]
                : [];

    return compose(
        { tell: said, so: said },
        reasonFor(leave.note, { past, done: past }),
        past,
        returns.length ? pick([...returns, '', '']) : '',
    );
}
