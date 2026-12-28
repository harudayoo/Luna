/*
 * Turns the short note on a late or a leave ("bank Errands") into what a person would say ("I had some bank
 * errands to run"), for the messages in wip-message.ts. Nothing is sent anywhere: it knows the usual reasons,
 * and keeps the person's own words, details included, for anything else.
 */

export type Reason = {
    /** A clause that can start or end a sentence: "I have a dentist appointment". */
    clause: string;
    /** "bank errands and a haircut", when there's no natural clause for it: used as "because of ...". */
    thing: string;
    /** A note of several sentences, kept as it is. */
    own: string;
};

/** `past`: the day is over. `done`: the reason already happened, as with coming in late. */
export type When = { past: boolean; done: boolean };

const NONE: Reason = { clause: '', thing: '', own: '' };

const pick = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
export const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const article = (t: string) => `${/^[aeiou]/i.test(t) ? 'an' : 'a'} ${t}`;

const NAMES =
    /\b(christmas|easter|holy week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|april|june|july|august|september|october|november|december)\b/gi;
// Everyday words people capitalise in a note ("bank Errands"); names of people and places are left alone.
const EVERYDAY =
    /\b(Errands?|Appointment|Visit|Family|Bank|Personal|Matters?|Reasons?|Emergency|Traffic|Heavy|Doctor|Dentist|Dental|Medical|Hospital|Clinic|Check-?up|Sick|Leave|Fever|Vacation|Trip|Wedding|Birthday|Meeting|Interview|Renewal|Passport|License|School|House|Home|Car|Power|Outage|Internet|Rest|Day|And|At|For|With|My|To|The|Of|In|On)\b/g;

/** Tidies spacing, stray punctuation, capitals and holiday names. */
function tidy(note: string): string {
    let t = note
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/^(reason|note|context)\s*:\s*/i, '')
        .replace(/[\s.,:;!-]+$/, '');
    if (/ /.test(t) && t === t.toUpperCase()) {
        t = t.toLowerCase();
    }

    return t
        .replace(EVERYDAY, (w) => w.toLowerCase())
        .replace(
            /\b(wo|ca|do|did|does|is|was|could|have|has)nt\b/gi,
            (_, verb: string) => `${verb}n't`,
        )
        .replace(
            /\b(?:during|for|on|over|in|this) (?:the )?new year(?:['’]?s)?(?= |$)(?! (?:eve|day|party))/gi,
            'for the New Year',
        )
        .replace(
            /\bnew year['’]?s? (eve|day)\b/gi,
            (_, d: string) => `New Year's ${capital(d.toLowerCase())}`,
        )
        .replace(/\bnew year\b/gi, 'New Year')
        .replace(/\bduring (?:the )?christmas\b/gi, 'for Christmas')
        .replace(/\bduring (?:the )?holidays\b/gi, 'over the holidays')
        .replace(NAMES, (w) =>
            w.toLowerCase().replace(/(^| )\w/g, (c) => c.toUpperCase()),
        );
}

/** Lower-cases the first letter for use mid-sentence, but not "I", "EDSA", "John's" or "Christmas". */
function midSentence(t: string): string {
    const first = t.split(' ')[0];
    const keep =
        /^I\b/.test(first) ||
        /['’]s$/.test(first) ||
        /[A-Z]/.test(first.slice(1)) ||
        t.startsWith('New Year') ||
        first.search(NAMES) === 0;

    return keep ? t : t.charAt(0).toLowerCase() + t.slice(1);
}

const KIN =
    'mom|mother|mama|dad|father|papa|parents|sister|brother|siblings?|son|daughter|kids?|child|children|baby|wife|husband|partner|girlfriend|boyfriend|fiancee?|friend|cousin|aunt|uncle|niece|nephew|grandma|grandpa|grandmother|grandfather|lola|lolo|tita|tito|dog|cat|pet';
const MINE = `${KIN}|car|motorcycle|motor|bike|laptop|computer|pc|phone|internet|wifi|alarm|ride|bus`;
/** "mom's birthday" -> "my mom's birthday"; "car broke down" -> "my car broke down". */
const mine = (t: string) =>
    new RegExp(`^(${MINE})(['’]s)?\\b`, 'i').test(t)
        ? `my ${t.charAt(0).toLowerCase()}${t.slice(1)}`
        : t;

const DETERMINER =
    /^(a|an|the|my|our|some|his|her|their|this|\d+)\b|^\S+['’]s\b/i;
/** Puts "a" or "an" in front unless the words already say whose or which. */
const one = (t: string) => (DETERMINER.test(mine(t)) ? mine(t) : article(t));

/**
 * The usual reasons. `head` is the note's main words and `rest` whatever follows ("at 3 in Makati"), which
 * always stays in the sentence. Returns the ways to say it, or nothing if the head isn't fully understood.
 */
function usual(
    head: string,
    rest: string,
    { past, done }: When,
): string[] | null {
    const have = done ? 'had' : 'have';
    const need = done ? 'had to' : 'need to';
    const am = done ? 'I was' : "I'm";
    const is = done ? 'was' : 'is';
    const its = done ? 'it was' : "it's";
    const joined = /^ (and|&|,)/i.test(rest);
    const h = head.replace(/^(?:a|an|some|the) /i, '');
    let m: RegExpMatchArray | null;

    // Bodies: fevers and colds may come in pairs ("fever and cough").
    if (
        /^((slight|mild|bad|high|severe|terrible) )?(fever|headache|migraine|toothache|stomach ?ache|cough|cold|sore throat|allergy|rash)$/i.test(
            h,
        )
    ) {
        return [`I ${have} ${article(h)}${rest}`];
    }
    if (
        /^(the )?(flu|diarrhea|lbm|colds|vertigo|back pain|body pains?)$/i.test(
            h,
        )
    ) {
        const what = /^flu$/i.test(h) ? 'the flu' : h;

        return [`I ${have} ${what}${rest}`];
    }
    if (
        /^(i'?m )?(not feeling (so )?(well|good|great)|feeling (sick|unwell|ill|under the weather)|sick|sick leave|ill|unwell|not well|under the weather)$/i.test(
            h,
        ) &&
        !joined
    ) {
        if (/^ since\b/i.test(rest)) {
            return [
                `I ${past ? "hadn't" : "haven't"} been feeling well${rest}`,
            ];
        }

        return done
            ? [
                  `I wasn't feeling well${rest}`,
                  `I was feeling under the weather${rest}`,
              ]
            : [
                  `I'm not feeling well${rest}`,
                  `I'm feeling under the weather${rest}`,
                  `I'm a bit under the weather${rest}`,
              ];
    }

    m = h.match(
        /^((?:(?:bank|personal|family|government|quick|urgent|important|few|small|home|school|house|office|grocery) )*)errand(s?)$/i,
    );
    if (m) {
        const kind = m[1];
        if (joined) {
            return [`I ${need} take care of some ${h}${rest}`];
        }
        if (!m[2]) {
            return [
                `I ${have} ${article(h)} to run${rest}`,
                `I ${need} run ${article(h)}${rest}`,
                `I ${have} ${article(h)} to take care of${rest}`,
            ];
        }
        if (/^bank $/i.test(kind) && !rest) {
            return [
                `I ${have} some bank errands to run`,
                `I ${have} some errands to run at the bank`,
                `I ${need} run some errands at the bank`,
            ];
        }

        return [
            `I ${have} some ${h} to run${rest}`,
            `I ${need} run some ${h}${rest}`,
        ];
    }
    // Everything below is one thing; "x and y" keeps the person's own words.
    if (joined) {
        return null;
    }

    if (/^(bank|banking|bank (transactions?|matters?|stuff))$/i.test(h)) {
        return [
            `I ${need} take care of a few things at the bank${rest}`,
            `I ${need} go to the bank${rest}`,
        ];
    }

    if (/^(house(hold)? )?(laundry|chores)$/i.test(h)) {
        return [
            `I ${have} some ${h} to do${rest}`,
            `I ${need} do some ${h}${rest}`,
        ];
    }
    if (/^(grocer(y|ies)|grocery (shopping|run)|shopping)$/i.test(h)) {
        return /grocer/i.test(h)
            ? [
                  `I ${need} do some grocery shopping${rest}`,
                  `I ${need} get some groceries${rest}`,
              ]
            : [`I ${need} do some shopping${rest}`];
    }
    if (/^no (ride|grab|taxi|transport(ation)?|bus|jeep)$/i.test(h)) {
        return [`I ${done ? "couldn't" : "can't"} get a ride${rest}`];
    }
    m = h.match(
        /^(?:for )?(?:the )?(New Year|Christmas|holidays?|New Year's (?:Eve|Day))$/i,
    );
    if (m) {
        const feast = /^(New Year|holidays?)$/i.test(m[1])
            ? `the ${m[1]}`
            : m[1];

        return [`${am} celebrating ${feast}${rest}`];
    }

    m =
        h.match(/^(family|relatives|parents) (?:visit|time|bonding)$/i) ??
        h.match(
            /^visit(?:ing)? (?:to )?(?:(?:my|the|our) )?(family|relatives|parents|grandparents|in-laws)$/i,
        );
    if (m) {
        const who = /^(family|relatives)$/i.test(m[1])
            ? m[1].toLowerCase()
            : `my ${m[1].toLowerCase()}`;
        const feast = rest.match(
            /^ (?:for|over) (the New Year|Christmas|the holidays)$/,
        );

        return [
            `${am} visiting ${who}${rest}`,
            feast
                ? `${am} spending ${feast[1]} with ${who}`
                : `${am} visiting ${who}${rest}`,
        ];
    }

    m = h.match(
        /^((?:heavy|bad|terrible|crazy|slow|really bad) )?traffic( jam)?$/i,
    );
    if (m) {
        const how = (m[1] ?? '').trim();

        return m[2]
            ? [`${am} stuck in ${article(h)}${rest}`]
            : [
                  /^ (on|in|at|along|near)\b/i.test(rest)
                      ? `the traffic${rest} ${is} ${how || 'heavy'}`
                      : `the traffic ${is} ${how || 'heavy'}${rest}`,
                  `${done ? 'I got' : "I'm"} stuck in ${how ? `${how} ` : ''}traffic${rest}`,
              ];
    }
    if (/^((heavy|strong|hard) )?rains?$/i.test(h)) {
        return [`${its} raining hard${rest}`, `the rain ${is} heavy${rest}`];
    }
    if (/^((heavy|bad) )?(floods?|flooding)$/i.test(h)) {
        return [`there${done ? ' was' : "'s"} flooding${rest}`];
    }
    if (/^(typhoon|storm|bad weather)$/i.test(h)) {
        return [
            `the weather ${is} bad${/weather/i.test(h) ? '' : ` with the ${h}`}${rest}`,
        ];
    }
    if (
        /^(no (internet|wifi|connection|internet connection)|(internet|wifi|connection|internet connection) (outage|interruption|issues?|problems?|down))$/i.test(
            h,
        )
    ) {
        return [
            `my internet ${is} down${rest}`,
            `${done ? 'I had' : "I'm having"} trouble with my internet${rest}`,
        ];
    }
    if (
        /^(no (power|electricity)|(power|electricity) (outage|interruption|down)|brown-?out|black-?out)$/i.test(
            h,
        )
    ) {
        return [
            `there${done ? ' was' : "'s"} a power outage${rest}`,
            `we ${have} no power${rest}`,
        ];
    }
    if (
        /^(overslept|over ?sleeping|woke up late|waking up late|late wake up)$/i.test(
            h,
        )
    ) {
        return [`I overslept${rest}`, `I woke up late${rest}`];
    }

    if (/^((family|medical|personal|home|house) )?emergency$/i.test(h)) {
        return [
            `I ${have} ${article(h)}${rest}`,
            `I ${have} ${article(h)} to attend to${rest}`,
        ];
    }
    if (/^personal( (matters?|reasons?|stuff|things?|concerns?))?$/i.test(h)) {
        return [
            `I ${have} a personal matter to attend to${rest}`,
            `I ${need} take care of something personal${rest}`,
        ];
    }
    if (/^(family|urgent|important) (matters?|reasons?|concerns?)$/i.test(h)) {
        return [
            `I ${have} ${article(`${h.split(' ')[0]} matter`)} to attend to${rest}`,
        ];
    }

    // From here a head may have any words in front ("annual physical exam"), so leave whole sentences and
    // actions ("my son has a checkup", "attending a wedding") to spoken().
    if (spoken(head + rest, { past, done })) {
        return null;
    }

    m = h.match(/^((?:\S+ ){0,2})(vacation|getaway|trip|outing)$/i);
    if (m) {
        const going = past ? 'I was' : "I'm going";

        return /^vacation$/i.test(h)
            ? [`${going} on vacation${rest}`]
            : [`${going} on ${one(h)}${rest}`];
    }
    if (
        /^((need|needs) (a )?)?(rest|rest day|break|mental health|mental health day|burnout)$/i.test(
            h,
        )
    ) {
        return /mental|burnout/i.test(h)
            ? [`I ${need} take a mental health day${rest}`]
            : [`I ${need} get some rest${rest}`];
    }

    // "Passport renewal", "NBI renewal".
    m = h.match(/^((?:\S+ ){1,3})renewal$/i);
    if (m) {
        return [
            `I ${need} renew ${DETERMINER.test(m[1]) ? '' : 'my '}${m[1].trim()}${rest}`,
        ];
    }

    m = h.match(
        /^(?:(?:go to|visit) )?(?:the )?(dentist|doctor|hospital|clinic|vet)( visit)?$/i,
    );
    if (m) {
        const place = m[1].toLowerCase();

        return /hospital|clinic/.test(place)
            ? [`I ${need} go to the ${place}${rest}`]
            : [`I ${need} see the ${place}${rest}`];
    }

    // Occasions: a birthday simply is; the rest you attend.
    if (/^((\S+ ){0,3})(birthday|anniversary)$/i.test(h)) {
        const whose = /^ of\b/.test(rest)
            ? `the ${h}`
            : /^(birthday|anniversary)$/i.test(h)
              ? `my ${h}`
              : one(h);

        return [`${past ? 'it was' : "it's"} ${whose}${rest}`];
    }
    if (
        /^((\S+ ){0,3})(wedding|graduation|reunion|party|baptism|christening|binyag|funeral|wake|burial|recital|gathering|celebration|program|event|ceremony|mass|concert|seminar|training|conference|workshop)$/i.test(
            h,
        )
    ) {
        return [
            `${am} attending ${/^ of\b/.test(rest) ? `the ${h}` : one(h)}${rest}`,
        ];
    }
    if (/^((\S+ ){0,3})(lunch|dinner|breakfast)$/i.test(h)) {
        return [`${am} having ${/ /.test(h) ? one(h) : h}${rest}`];
    }
    if (
        /^((\S+ ){0,3})(appointment|check-?up|interview|meeting|exam|procedure|surgery|class|consultation|flight)$/i.test(
            h,
        )
    ) {
        return [`I ${have} ${one(h)}${rest}`];
    }

    return null;
}

/** Notes that are already an action or a sentence, just missing their start. */
function spoken(t: string, { done }: When): string {
    const task = t.replace(/^to /i, '');
    if (
        task !== t ||
        /^(attend|go|get|pick|renew|process|accompany|bring|buy|fetch|pay|see|meet|take|finish|claim|apply|submit|drop|fix|help|visit(?! to)) /i.test(
            t,
        )
    ) {
        return `I ${done ? 'had to' : 'need to'} ${task}`;
    }
    if (
        /^not (?!enough)/i.test(t) ||
        (/^\w{2,}ing( |$)/i.test(t) &&
            !/^(wedding|meeting|morning|evening|training|hearing|building|parking|screening|briefing|housing|plumbing|something|everything|nothing|during)\b/i.test(
                t,
            ))
    ) {
        return `${done ? 'I was' : "I'm"} ${t}`.replace('was not', "wasn't");
    }
    if (
        /^(overslept|woke|missed|forgot|got|had|have|lost|need|needed|can't|couldn't)\b/i.test(
            t,
        )
    ) {
        return `I ${t}`;
    }
    if (
        /^(I|we|he|she|they|it|there)\b/i.test(t) ||
        /\b(is|are|was|were|has|have|had|got|broke|\w+n't|needs|stopped|died)\b/i.test(
            t,
        )
    ) {
        return mine(t.replace(/^i\b/, 'I'));
    }

    return '';
}

/** What a person would say for this note. Words it doesn't know stay exactly as they were written. */
export function reasonFor(note: string, when: When): Reason {
    const text = tidy(note);
    if (text === '') {
        return NONE;
    }
    if (/[.!?;] /.test(text) || text.endsWith('?') || text.length > 90) {
        return {
            ...NONE,
            own: capital(text) + (text.endsWith('?') ? '' : '.'),
        };
    }

    const t = midSentence(text).replace(
        /^(due to|because of|because|since|as|for) /i,
        '',
    );
    const [, head, rest] = t.match(
        /^(.+?)((?:,| (?:at|in|on|with|for|during|near|of|this|over|from|until|before|after|since|to|and|&|today|tomorrow)\b| &).*)?$/i,
    ) ?? [t, t, ''];
    const ways =
        // "Visit to family" and "go to the bank" hold their own "to".
        usual(t, '', when) ?? usual(head, rest ?? '', when);
    const clause = ways ? pick(ways) : spoken(t, when);

    return clause ? { ...NONE, clause } : { ...NONE, thing: mine(t) };
}
