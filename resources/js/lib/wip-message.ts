/*
 * The message Luna prepares for WIP's OCS Attendance channel after someone logs a late or a leave. Pure (no UI), so it's
 * unit-tested in tests/js/wip-message.test.ts.
 */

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

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Lower-cases a note's first letter for use mid-sentence, but not "I", "EDSA", "Mom's" or "Christmas". */
const midSentence = (t: string) => {
    const first = t.split(/\s/)[0];
    const keep =
        /^I\b/.test(first) ||
        /['’]s$/.test(first) ||
        /[A-Z]/.test(first.slice(1)) ||
        /^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|^(Christmas|Easter|Holy|New|January|February|March|April|June|July|August|September|October|November|December)\b/.test(
            first,
        );

    return keep ? t : t.charAt(0).toLowerCase() + t.slice(1);
};

// Things you go to or do: "for a dentist appointment" reads better than "due to".
const EVENT =
    /(appointment|check-?up|wedding|meeting|interview|trip|reunion|party|birthday|graduation|errand|errands|seminar|exam|baptism|funeral|vacation|holiday|procedure|surgery|class|flight)$/i;
// Singular things that need "a" or "an" in front.
const COUNTABLE =
    /(appointment|check-?up|wedding|meeting|interview|trip|reunion|party|graduation|errand|seminar|exam|baptism|funeral|procedure|flight|emergency|matter|event|fever|headache|migraine|toothache|cold|cough|stomachache|issue|problem|outage|interruption|brownout)$/i;
const NOT_DOING =
    /^(wedding|meeting|morning|evening|training|hearing|building|parking|screening|briefing|housing|plumbing|something|everything|nothing|during)\b/i;

/**
 * Works the note into the sentence as its reason: "Dentist appointment" -> "for a dentist appointment",
 * "Not feeling well" -> "because I'm not feeling well". A note of several sentences stands on its own
 * (`own`). `past`: the day is over; `done`: what the note says already happened ("I had to", not "I need to").
 */
function reasonFor(
    note: string,
    { past, done }: { past: boolean; done: boolean },
): { why: string; own: string } {
    const text = note
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/[.!]+$/, '');
    if (text === '') {
        return { why: '', own: '' };
    }
    if (/[.!?;] /.test(text) || text.endsWith('?') || text.length > 90) {
        return {
            why: '',
            own: capital(text) + (text.endsWith('?') ? '' : '.'),
        };
    }

    const t = midSentence(text);
    const am = past ? 'I was' : "I'm";
    const why = (() => {
        if (/^(for|because|due to|since|as)\b/i.test(t)) {
            return t;
        }
        const task = t.replace(/^to /i, '');
        if (
            task !== t ||
            /^(attend|go|get|pick|renew|process|accompany|bring|buy|fetch|pay|see|meet|take|finish|claim|apply|submit|visit(?! to)) /i.test(
                t,
            )
        ) {
            return `because I ${done ? 'had' : 'need'} to ${task}`;
        }
        if (
            /^not (?!enough)/i.test(t) ||
            /^(sick|ill|unwell|tired)( (today|with|and|from) .*| today)?$/i.test(
                t,
            ) ||
            (/^\w{2,}ing( |$)/i.test(t) && !NOT_DOING.test(t))
        ) {
            return `because ${am} ${t}`.replace('was not', "wasn't");
        }
        if (
            /^(overslept|woke|missed|forgot|got|had|have|lost|need|needed|can't|couldn't) ?/i.test(
                t,
            )
        ) {
            return `because I ${t}`;
        }
        if (
            /^(I|we|he|she|they|it|there)\b/i.test(t) ||
            /\b(is|are|was|were|has|have|had|got|broke|isn't|won't|needs|can't|couldn't|didn't|stopped|died)\b/i.test(
                t,
            )
        ) {
            return `because ${t}`;
        }

        // A thing: judged by its main word, the last one before "at", "with", "of"...
        const main = t.split(/ (?:at|on|in|with|for|of|to|and|from)\b/i)[0];
        const named =
            /^(a|an|the|my|our|some|his|her|their|this|\d+)\b/i.test(t) ||
            /['’]s\b/.test(main);
        const thing =
            !named && COUNTABLE.test(main)
                ? `${/^[aeiou]/i.test(t) ? 'an' : 'a'} ${t}`
                : t;
        if (/^(vacation|holiday|errands)$/i.test(main)) {
            return `for ${thing}`;
        }

        return pick([
            `due to ${thing}`,
            `because of ${thing}`,
            ...(EVENT.test(main) ? [`for ${thing}`, `for ${thing}`] : []),
        ]);
    })();

    return { why: ` ${why}`, own: '' };
}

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
    'I just wanted to let you know that',
    'just so you all know,',
    'I wanted to let you all know that',
    'just a quick update,',
    'letting you all know that',
    '',
    '',
    '',
    '',
];

const LEADS_PAST = [
    'sorry for the late post, but',
    'sorry for only posting this now, but',
    'I forgot to post this earlier, but',
    'I should have posted this sooner, but',
    'just letting you know that',
    'just for reference,',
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
    'Thank you for understanding.',
    'Thanks, all!',
    'Thanks a lot!',
    'Thank you all!',
    'Thanks, everyone!',
    'Salamat!',
];

/** Greeting, lead-in, the sentence with the reason in its {why} place, anything extra, and a thanks. */
function compose(
    said: string,
    reason: { why: string; own: string },
    past: boolean,
    extra = '',
): string {
    const greeting = pick(greetings());
    const lead = pick(past ? LEADS_PAST : LEADS);
    const body = [lead, said.replace('{why}', () => reason.why)]
        .filter(Boolean)
        .join(' ');
    // A comma greeting runs on in lower case ("Hi team, just a heads up..."); after "!" a new sentence starts.
    const line = greeting.endsWith(',') ? body : capital(body);

    return [greeting, line, reason.own, extra, pick(THANKS)]
        .filter(Boolean)
        .join(' ');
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
 * tense for today, past for an earlier day) with the note worked in as the reason, and a thanks. e.g.
 * "Hi team! I'm coming in late today, at 9:47 AM due to traffic. Thank you!"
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

    const said: Record<LateKind, string[]> = past
        ? {
              late_in: [
                  `I came in late ${when}, at ${to}{why}.`,
                  `I started late ${when}, at ${to}{why}.`,
                  `I was late ${when}{why}. I started at ${to}.`,
                  `I was running late ${when}{why}, so I started at ${to}.`,
                  `I only got to start at ${to} ${when}{why}.`,
                  `I had a late start ${when}{why}. I was in at ${to}.`,
                  `I got in later than usual ${when}, at ${to}{why}.`,
              ],
              lunch: [
                  `I had a longer lunch ${when}{why}. I was back at ${to}.`,
                  `I took an extended lunch ${when}, until ${to}{why}.`,
                  `my lunch ran long ${when}{why}, and I was back at ${to}.`,
                  `I got back from lunch late ${when}, at ${to}{why}.`,
                  `I extended my lunch ${when} until ${to}{why}.`,
                  `I needed more time for lunch ${when}{why}. I was back online at ${to}.`,
                  `I was on an extended lunch until ${to} ${when}{why}.`,
              ],
              early_out: [
                  `I left early ${when}, at ${from}{why}.`,
                  `I logged off early ${when}, at ${from}{why}.`,
                  `I ended my day early ${when}{why}. I logged off at ${from}.`,
                  `I headed out early ${when}, at ${from}{why}.`,
                  `I was only online until ${from} ${when}{why}.`,
                  `I wrapped up early ${when}{why}, so I was out by ${from}.`,
                  `I worked until ${from} ${when}{why}.`,
              ],
              errand: [
                  `I stepped out ${when} from ${from} to ${to}{why}.`,
                  `I was away from my desk ${when} from ${from} to ${to}{why}.`,
                  `I was offline from ${from} to ${to} ${when}{why}.`,
                  `I stepped out for a while ${when}{why}. I was gone from ${from} to ${to}.`,
                  `I was out from ${from} to ${to} ${when}{why}.`,
                  `I had to step away ${when}{why}. That was from ${from} to ${to}.`,
                  `I left at ${from} ${when}{why}, and I was back by ${to}.`,
              ],
          }
        : {
              late_in: [
                  `I'm running late today{why}. I'm starting at ${to}.`,
                  `I'm coming in late today, at ${to}{why}.`,
                  `I'm starting late today, at ${to}{why}.`,
                  `I'm a bit late today{why}, so I'm starting at ${to}.`,
                  `I'm having a late start today{why}. I'm in at ${to}.`,
                  `I'm starting my day a little later than usual, at ${to}{why}.`,
                  `I'm late today{why}. My day starts at ${to}.`,
                  `my start today is a little late, at ${to}{why}.`,
                  `I'm logging in late today, at ${to}{why}.`,
                  `I'm behind schedule today{why}, and I'm starting at ${to}.`,
              ],
              lunch: [
                  `I'll be extending my lunch until ${to} today{why}.`,
                  `I'm taking a longer lunch today{why}. I'll be back at ${to}.`,
                  `I'll be on an extended lunch until ${to}{why}.`,
                  `my lunch will run a little long today{why}, but I'll be back by ${to}.`,
                  `I'll be back from lunch a little later than usual, at ${to}{why}.`,
                  `I'll need a bit more time for lunch today{why}. I'll be back by ${to}.`,
                  `I'll be taking some extra time at lunch today{why}. I'll be online again at ${to}.`,
                  `I'm extending my lunch break today{why}, so I'll be back at ${to}.`,
                  `I won't be back from lunch until ${to} today{why}.`,
              ],
              early_out: [
                  `I'll be logging off early today, at ${from}{why}.`,
                  `I'll be leaving early today{why}. I'm logging off at ${from}.`,
                  `I'll be heading out early today, at ${from}{why}.`,
                  `I'll be ending my day early, at ${from}{why}.`,
                  `I'll only be online until ${from} today{why}.`,
                  `I'll be working until ${from} today{why}.`,
                  `I'll be wrapping up early today{why}, so I'm only around until ${from}.`,
                  `I'm heading out a little earlier than usual today, at ${from}{why}.`,
                  `I'll be out early today{why}. You can reach me until ${from}.`,
              ],
              errand: [
                  `I'll be stepping out from ${from} to ${to} today{why}.`,
                  `I'll be away from my desk from ${from} to ${to} today{why}.`,
                  `I'll be stepping out for a bit today{why}. I'll be gone from ${from} to ${to}.`,
                  `I'll be out for a while today, from ${from} to ${to}{why}.`,
                  `I'll be offline from ${from} to ${to} today{why}.`,
                  `I'm stepping out at ${from} today{why}, and I'll be back by ${to}.`,
                  `I'll be away for a short while today, from ${from} to ${to}{why}.`,
                  `I won't be at my desk from ${from} to ${to} today{why}.`,
                  `I'll be unavailable from ${from} to ${to} today{why}.`,
              ],
          };

    return compose(
        pick(said[late.kind]),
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
 * a lead-in, what and when (today, tomorrow, a day or a range, in the right tense) with the note worked in
 * as the reason, when you're back, and a thanks. `avoid` is a text never to return.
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

    const day = word
        ? pick([word, word, `${word} (${fullDay(from)})`])
        : `on ${fullDay(from)}`;

    return part === 'full'
        ? day
        : pick([`${hours} ${word ?? day}`, `${day} ${hours}`]);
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
            `I'll be on leave ${span}{why}.`,
            `I'll be out ${span}{why}.`,
            `I'll be off ${span}{why}.`,
            `I'll be away ${span}{why}.`,
            `I'll be taking leave ${span}{why}.`,
            `I'll be taking time off ${span}{why}.`,
            `I'm going on leave ${span}{why}.`,
            `I won't be in ${span}{why}.`,
            `I won't be online ${span}{why}.`,
            `I won't be available ${span}{why}.`,
            `I'll be out of the office ${span}{why}.`,
            ...(dayOff
                ? [
                      `I'm taking ${dayOff} off{why}.`,
                      `I'll be taking ${dayOff} off{why}.`,
                      `I've filed a leave for ${dayOff}{why}.`,
                  ]
                : []),
        ],
        now: [
            `I'm on leave ${span}{why}.`,
            `I'm out ${span}{why}.`,
            `I'm off ${span}{why}.`,
            `I'm away ${span}{why}.`,
            `I'm taking leave ${span}{why}.`,
            `I'm taking time off ${span}{why}.`,
            `I won't be in ${span}{why}.`,
            `I won't be online ${span}{why}.`,
            `I won't be available ${span}{why}.`,
            `I'm out of the office ${span}{why}.`,
            ...(dayOff
                ? [
                      `I'm taking ${dayOff} off{why}.`,
                      `I've filed a leave for ${dayOff}{why}.`,
                  ]
                : []),
        ],
        past: [
            `I was on leave ${span}{why}.`,
            `I was out ${span}{why}.`,
            `I was off ${span}{why}.`,
            `I was away ${span}{why}.`,
            `I took leave ${span}{why}.`,
            `I took time off ${span}{why}.`,
            `I wasn't in ${span}{why}.`,
            `I wasn't online ${span}{why}.`,
            `I was out of the office ${span}{why}.`,
            ...(dayOff ? [`I took ${dayOff} off{why}.`] : []),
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
        pick(said),
        reasonFor(leave.note, { past, done: past }),
        past,
        returns.length ? pick([...returns, '', '']) : '',
    );
}
