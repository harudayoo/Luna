/*
 * Turns the short note on a late or a leave ("bank Errands") into what a person would say ("I had some bank
 * errands to run"), for the messages in wip-message.ts. Nothing is sent anywhere: people just type
 * the bare reason, so it knows the usual ones and makes a plain "I have a ..." of anything else.
 */

export type Reason = {
    /** A clause that can start or end a sentence: "I have a dentist appointment". */
    clause: string;
    /** A note of several sentences, or in Tagalog, kept as it is. */
    own: string;
};

/** `past`: the day is over. `done`: the reason already happened, as with coming in late. */
export type When = { past: boolean; done: boolean };

const NONE: Reason = { clause: '', own: '' };

const pick = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
export const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const article = (t: string) =>
    `${/^(?!uni|use|eu|one\b)[aeiou]|^(hour|honest|x-?ray|[fhlmnrsx][A-Z]+\b)/i.test(t) && !/^[fhlmnrsx][a-z]/.test(t.replace(/^(hour|honest|x-?ray)/i, 'A')) ? 'an' : 'a'} ${t}`;

const NAMES =
    /\b(christmas|easter|holy week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|april|june|july|august|september|october|november|december)\b/gi;
// Everyday words people capitalise in a note ("bank Errands"); names of people and places are left alone.
const EVERYDAY =
    /\b(Errands?|Appointment|Visit|Family|Bank|Personal|Matters?|Reasons?|Emergency|Traffic|Heavy|Doctor|Dentist|Dental|Medical|Hospital|Clinic|Check-?up|Sick|Leave|Fever|Vacation|Trip|Wedding|Birthday|Meeting|Interview|Renewal|Passport|License|School|House|Home|Car|Quick|Agenda|Repair|Payment|Bills?|Pick-?up|Lunch|Dinner|Exam|Physical|Annual|Attend|Attending|Program|Party|Power|Outage|Internet|Rest|Day|And|At|For|With|My|To|The|Of|In|On)\b/g;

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
        .replace(/\b(to|in|from) province\b/gi, '$1 the province')
        .replace(/\b(birthday|vacation) leave\b/gi, '$1')
        .replace(new RegExp(`\\bof sick (?=${KIN})`, 'gi'), 'of my sick ')
        .replace(
            /([a-z]) (\d{1,2}(?::\d\d)? ?[ap]m)$/i,
            (all, c: string, time: string, i: number, full: string) =>
                / (at|by|until|til|till|around|before|after|from|to)$/i.test(
                    full.slice(0, i + 1),
                )
                    ? all
                    : `${c} at ${time}`,
        )
        .replace(AGENCIES, (w) => w.toUpperCase())
        .replace(
            /\b(mom|dad|wife|husband|son|daughter|sister|brother|friend|cousin|lola|lolo)s (?=birthday|wedding|graduation|appointment|check|funeral|party)/gi,
            "$1's ",
        )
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

const AGENCIES =
    /\b(dfa|lto|bir|sss|nbi|psa|prc|gsis|atm|ape|mri|ecg|lbm|uti)\b/gi;

const KIN =
    'mom|mother|mama|dad|father|papa|parents|sister|brother|siblings?|son|daughter|kids?|child|children|baby|wife|husband|partner|girlfriend|boyfriend|fiancee?|friend|cousin|aunt|uncle|niece|nephew|grandma|grandpa|grandmother|grandfather|lola|lolo|tita|tito|nanny|yaya|boss';
const PETS = 'dog|cat|puppy|kitten|pet';
const MINE = `${KIN}|${PETS}|car|motorcycle|motor|bike|laptop|computer|pc|phone|internet|wifi|alarm|aircon|fridge|ride|bus`;
/** "mom's birthday" -> "my mom's birthday"; "car broke down" -> "my car broke down". */
const mine = (t: string) =>
    new RegExp(`^(${MINE})(['’]s)?\\b`, 'i').test(t)
        ? `my ${t.charAt(0).toLowerCase()}${t.slice(1)}`
        : t;

/** Only people: "kids school program" is my kids', but "car wash" and "pet emergency" are just things. */
const myPeople = (t: string) =>
    new RegExp(`^((${KIN})\\b|(${MINE})['’]s\\b)`, 'i').test(t) ? mine(t) : t;

const DETERMINER =
    /^(a|an|the|my|our|some|his|her|their|this|\d+)\b|^(?!driver|doctor|dentist|teacher|student|new year)\S+['’]s\b/i;
/** Puts "a" or "an" in front unless the words already say whose or which. */
const one = (t: string) =>
    DETERMINER.test(myPeople(t)) ? myPeople(t) : article(t);

const PEOPLE =
    'dentist|doctor|ob|ob-gyn|pedia|pediatrician|derma|dermatologist|therapist|psychiatrist|orthodontist|optometrist|eye doctor|lawyer|notary|vet';
const PLACES =
    'bank|hospital|clinic|embassy|mall|market|supermarket|post office|pharmacy|drugstore|city hall|municipal hall|barangay hall|barangay|airport|gym|salon|barber|DFA|LTO|BIR|SSS|NBI|PSA|PRC|GSIS|ATM';
const startsWithOne = (words: string, t: string) =>
    new RegExp(`^(${words})\\b`, 'i').test(t);

/** "renewal of passport" -> renew: what you do with the thing named after it. */
const ACTIONS: Record<string, string> = {
    renewal: 'renew',
    payment: 'pay',
    processing: 'process',
    pickup: 'pick up',
    submission: 'submit',
    claiming: 'claim',
    application: 'apply for',
    repair: 'fix',
    cancellation: 'cancel',
    registration: 'register',
    enrollment: 'enroll',
    purchase: 'buy',
    filing: 'file',
    collection: 'collect',
};
const ownThing = (t: string) => (DETERMINER.test(t) ? t : `my ${t}`);

// Said without "a": "I have work", "I have physical therapy".
const UNCOUNTED =
    /\b(work|homework|paperwork|housework|research|therapy|treatment|dialysis|chemo|maintenance|practice|duty|laundry|asthma|hypertension|vertigo|diarrhea|dysmenorrhea|insomnia|poisoning|lbm|uti|covid|flu|training|babysitting|overtime|childcare|jet lag|sore eyes|allergies)$/i;
const isPlural = (t: string) =>
    /[^siu'’]s$/i.test(t) && !/(lens|tetanus)$/i.test(t);
/** A thing with the right small word in front: "a haircut", "some visitors", "work", "my mom's surgery". */
const some = (t: string, main = t) =>
    DETERMINER.test(myPeople(t))
        ? myPeople(t)
        : UNCOUNTED.test(main)
          ? t
          : isPlural(main)
            ? `some ${t}`
            : article(t);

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
    if (/^(the )?(flu|colds|((\S+ ){1,2}(pains?|cramps))|cramps)$/i.test(h)) {
        const what = /^flu$/i.test(h) ? 'the flu' : h;

        return [`I ${have} ${what}${rest}`];
    }
    if (
        /^(i'?m )?(not feeling (so )?(well|good|great)|feeling (sick|unwell|ill|under the weather)|sick|sick leave|sl|ill|unwell|not well|under the weather)$/i.test(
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

    if (/^(rainy|raining)$/i.test(h)) {
        return [`${its} raining${rest}`];
    }
    if (/^slow (internet|wifi|connection)$/i.test(h)) {
        return [`my internet ${is} slow${rest}`];
    }
    if (
        /^family( bonding| time| day)?$/i.test(h) &&
        !/^ (?:of|in)/i.test(rest)
    ) {
        return [`${am} spending time with family${rest}`];
    }
    if (/^((quality|some|family) )?time$/i.test(h) && / with /i.test(rest)) {
        return [
            `${am} spending ${/^quality/i.test(h) ? 'quality ' : ''}time${rest}`,
        ];
    }
    if (/^(church|mass|simbang gabi|misa de gallo)$/i.test(h)) {
        return [`${am} going to ${h}${rest}`];
    }
    if (/^province$/i.test(h)) {
        return [`${am} going to the province${rest}`];
    }
    if (/^(documents?|requirements?|papers|paperwork)$/i.test(h)) {
        return [`I ${need} take care of some ${h}${rest}`];
    }
    if (/^(medicines?|meds)$/i.test(h)) {
        return [`I ${need} buy some ${h}${rest}`];
    }
    if (/^(study|review|exercise|sleep)$/i.test(h)) {
        return [`I ${need} ${h}${rest}`];
    }

    if (/^(personal|me|alone) time$/i.test(h)) {
        return [`${am} taking some ${h}${rest}`];
    }
    if (/^long weekend$/i.test(h)) {
        return [`${am} taking a long weekend${rest}`];
    }
    m = h.match(new RegExp(`^sick (${KIN}|${PETS})$`, 'i'));
    if (m) {
        return [`my ${m[1]} ${is} sick${rest}`];
    }
    const phrase = / (of|for|to) /i.test(h) || spoken(head, { past, done });
    if (!phrase && /^(\S+ ){0,3}bills?$/i.test(h)) {
        return [`I ${need} pay ${ownThing(h)}${rest}`];
    }
    if (/^(dental|teeth) cleaning$/i.test(h)) {
        return [`I ${have} a ${h} appointment${rest}`];
    }
    if (
        !phrase &&
        /^(\S+ ){0,3}(clearance|certificate|permit|visa|passport)$/i.test(h)
    ) {
        return [`I ${need} get ${ownThing(h)}${rest}`];
    }

    // "Visit to the dentist", "quick trip to the bank", "dentist visit", or just "dentist".
    m =
        h.match(
            /^(?:(quick|short|brief) )?(visit|trip) (?:to|at) (?:(?:the|a) )?(.+)$/i,
        ) ?? h.match(/^(?:(quick|short|brief) )?(?:(visit|trip) )?(.+)$/i);
    if (m) {
        const [, quick, kind, where] = m;
        const spot = where.replace(/ (visit|trip|run)$/i, '');
        const person = startsWithOne(PEOPLE, spot);
        const place = startsWithOne(PLACES, spot);
        const bare = new RegExp(`^(${PEOPLE}|${PLACES})$`, 'i').test(spot);
        if (
            (person || place) &&
            (bare || / (?:to|at) /i.test(h)) &&
            !/(appointment|check-?up)/i.test(h)
        ) {
            const the = `the ${spot}${rest}`;

            return quick
                ? [`I ${need} make a quick ${kind ?? 'trip'} to ${the}`]
                : [person ? `I ${need} see ${the}` : `I ${need} go to ${the}`];
        }
        if (kind?.toLowerCase() === 'visit' && / to /i.test(h)) {
            return [`${am} visiting ${mine(where)}${rest}`];
        }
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
        h.match(/^(family|relatives|parents) visit$/i) ??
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

    if (
        /^((family|medical|personal|home|house) )?emergency( leave)?$/i.test(h)
    ) {
        return [
            `I ${have} ${article(h.replace(/ leave$/i, ''))}${rest}`,
            `I ${have} ${article(h.replace(/ leave$/i, ''))} to attend to${rest}`,
        ];
    }
    if (/^(vl|vacation leave)$/i.test(h)) {
        return [`${past ? 'I was' : "I'm going"} on vacation${rest}`];
    }
    if (/^(wfh|work from home)$/i.test(h)) {
        return [`${am} working from home${rest}`];
    }
    if (/^(maternity|paternity|parental|bereavement|study) leave$/i.test(h)) {
        return [`${am} on ${h}${rest}`];
    }
    if (/^(lack of sleep|no sleep|not enough sleep|insomnia)$/i.test(h)) {
        return [`I didn't get enough sleep${rest}`];
    }
    if (/^death$/i.test(h) && rest) {
        return [`there was a death${rest}`];
    }
    if (/^no \S/i.test(h)) {
        return [`I ${have} ${h}${rest}`];
    }
    if (
        /^((very|so|too|really) )?(exhausted|tired|busy|dizzy|hungover|burnt out|burned out|stressed|nauseous|injured|hospitalized|confined|stuck|stranded|unavailable|needed)$/i.test(
            h,
        )
    ) {
        return [`${am} ${h}${rest}`];
    }
    if (
        /^((\S+ ){0,2})(strike|accident|road closure|roadblock|rally|road construction|lockdown|earthquake|landslide|fire|water interruption|breakdown)$/i.test(
            h,
        )
    ) {
        return [`there${done ? ' was' : "'s"} ${article(h)}${rest}`];
    }

    if (
        /^personal( (matters?|reasons?|stuff|things?|concerns?|agenda|business))?$/i.test(
            h,
        )
    ) {
        return [
            `I ${have} a personal matter to attend to${rest}`,
            `I ${need} take care of something personal${rest}`,
        ];
    }
    m = h.match(
        /^((?:\S+ ){0,3})(agenda|matters?|things?|stuff|business|concerns?|reasons?|affairs?)$/i,
    );
    if (m) {
        const what = m[1] ? article(`${m[1]}matter`) : 'something';

        return [
            `I ${have} ${what} to take care of${rest}`,
            `I ${have} ${what} to attend to${rest}`,
        ];
    }
    m = h.match(/^((?:\S+ ){0,3})(issues?|problems?|trouble)$/i);
    if (m) {
        return [
            `${am} dealing with ${/(trouble|s)$/i.test(h) ? `some ${h}` : article(h)}${rest}`,
        ];
    }
    if (
        /^((?:\S+ ){0,3})(commitments?|obligations?|tasks?|transactions?|chores?)$/i.test(
            h,
        )
    ) {
        return [`I ${have} ${some(h)} to take care of${rest}`];
    }

    // "Payment of bills", "bills payment", "passport renewal", "car repair".
    m = h.match(
        /^(car|motorcycle|motor|bike|laptop|computer|pc|phone|aircon|ref) (repairs?|maintenance|service|servicing|tune-?up|check-?up)$/i,
    );
    if (m) {
        return /repair/i.test(m[2])
            ? [
                  `I ${need} get my ${m[1]} fixed${rest}`,
                  `I ${need} get my ${m[1]} repaired${rest}`,
              ]
            : [
                  `I ${need} bring my ${m[1]} in for ${/^(tune|check)/i.test(m[2]) ? 'a ' : ''}${m[2]}${rest}`,
              ];
    }
    m = h.match(
        /^(renewal|payment|processing|pick[- ]?up|submission|claiming|application|repair|cancellation|registration|enrollment|purchase|filing|collection) (?:of|for) (.+)$/i,
    );
    if (m) {
        const act = ACTIONS[m[1].toLowerCase().replace(/[- ]/, '')];

        return [
            `I ${need} ${act} ${act === 'apply for' ? one(m[2]) : ownThing(m[2])}${rest}`,
        ];
    }
    m = h.match(
        /^((?:\S+ ){0,2}\S+) (renewal|payments?|processing|pick[- ]?up|applications?|enrollment|registration)$/i,
    );
    if (m) {
        const [, what, action] = m;
        if (/^(renewal|payment|processing)/i.test(action)) {
            return [
                `I ${need} ${ACTIONS[action.toLowerCase().replace(/s$/, '')]} ${ownThing(what)}${rest}`,
            ];
        }
        if (/^pick/i.test(action)) {
            return /^(school|airport)$/i.test(what)
                ? [
                      `I ${need} do ${/^school$/i.test(what) ? 'the' : 'an'} ${what} pickup${rest}`,
                  ]
                : [`I ${need} pick up ${ownThing(what)}${rest}`];
        }

        return [`I ${need} take care of ${ownThing(h)}${rest}`];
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
        /^((need|needs) (a )?)?(rest|rest day|r&r|self[- ]?care|break|mental health|mental health day|burnout)$/i.test(
            h,
        )
    ) {
        return /mental|burnout/i.test(h)
            ? [`I ${need} take a mental health day${rest}`]
            : [`I ${need} get some rest${rest}`];
    }

    // Occasions: a birthday simply is; the rest you attend.
    if (/^((\S+ ){0,3})(birthday|anniversary|day)$/i.test(h)) {
        const whose = /^ of\b/.test(rest)
            ? `the ${h}`
            : /^((wedding|work) )?(birthday|anniversary)$/i.test(h)
              ? `my ${h}`
              : / day$/i.test(h)
                ? mine(h)
                : one(h);

        return [`${past ? 'it was' : "it's"} ${whose}${rest}`];
    }
    if (
        /^((\S+ ){0,3})(wedding|graduation|reunion|party|baptism|christening|binyag|funeral|wake|burial|recital|gathering|celebration|program|event|ceremony|mass|concert|rites|despedida|fiesta|webinar|orientation|tournament|seminar|training|conference|workshop)$/i.test(
            h,
        )
    ) {
        return [
            `${am} attending ${/^ of\b/.test(rest) || /[^s]s$/.test(h) ? `the ${h}` : one(h)}${rest}`,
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

    if (
        /^(\S+ ){1,2}\w{2,}ing$/i.test(h) &&
        !/(meeting|viewing|screening|briefing|hearing|building|opening|closing|fitting|blessing|signing|poisoning|babysitting|coming|arriving|moving|leaving)$/i.test(
            h,
        )
    ) {
        return [`I ${need} do some ${h}${rest}`];
    }

    return null;
}

/** Notes that are already an action or a sentence, just missing their start. */
function spoken(t: string, { done }: When): string {
    const task = t.replace(/^to /i, '');
    const gone = t.match(/^(lost|forgot|broke) (\S+)$/i);
    if (gone) {
        return `I ${gone[1]} ${ownThing(gone[2])}`;
    }
    if (
        task !== t ||
        /^(attend|go|get|pick(?! ?-?up of)|renew|process|accompany|bring|buy|fetch|pay|see|meet|take|finish|claim|apply|submit|drop|fix|help|assist|care for|clean|collect|cook|deposit|withdraw|do|eat|enroll|file|follow(?! ?-?up (?:check|consult|appointment|visit|meeting))|review|study|grab|look|make|move|pack|prepare|print|receive|register|secure|send|settle|sign|spend|take|transfer|travel|vote|use|gas|wait|watch|wash|check(?! ?-?up)|visit(?! to|ors?)) /i.test(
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
        /^(overslept|woke|missed|forgot|got|had|have|lost|need|can't|couldn't|didn't|won't|will|broke|worked|slept|stayed|went|came|left|hurt|fell|ate|sprained|twisted|attended|visited|picked|brought|took|met)\b/i.test(
            t,
        )
    ) {
        return `I ${t}`;
    }
    if (/^(out|on|in|at|away|under|with|off) /i.test(t)) {
        return `${done ? 'I was' : "I'm"} ${t}`;
    }
    if (
        /^(I|we|he|she|they|it|there|something|someone|nobody)\b/i.test(t) ||
        /\b(is|are|was|were|has|have|had|got|broke|came|crashed|passed|failed|fell|leaked|collapsed|will|\w+n't|needs|stopped|died)\b/i.test(
            t,
        )
    ) {
        return mine(t.replace(/^i\b/, 'I'));
    }

    return '';
}

// Tagalog and Taglish notes read best as they were written.
const TAGALOG =
    /\b(ako|ko|kami|namin|ng|sa|ang|mga|yung|lang|kasi|dahil|masakit|sakit|lagnat|sumakit|nagka\w+|pupunta|punta|puntahan|aasikasuhin|asikaso|lakad|bakasyon|walang|wala|nasira|sinundo|susunduin|bantay|magbabantay)\b/i;

/** Any other note: "haircut" -> "I have a haircut", "laundry and groceries" -> "... to take care of". */
function anything(t: string, head: string, { done }: When): string {
    const have = done ? 'I had' : 'I have';
    // Things that are simply there: "heavy rain and traffic", "long queue at the bank".
    if (
        /\b(rain|traffic|flood\w*|storm|typhoon|delays?|queues?|lines?)\b/i.test(
            t,
        )
    ) {
        const there = /\b(delay|queue|line|street|road)$/i.test(head);

        return `there${done ? ' was' : "'s"} ${there ? article(t) : t}`;
    }
    const m = t.match(new RegExp(`^(?:my )?(${MINE})$`, 'i'));
    if (m) {
        return new RegExp(`^(${KIN})$`, 'i').test(m[1])
            ? `I ${done ? 'had to' : 'need to'} be with my ${m[1]}`
            : `I${done ? ' had' : "'m having"} trouble with my ${m[1]}`;
    }

    return `${have} ${some(t, head)}${/ (and|&) /i.test(t) ? ' to take care of' : ''}`;
}

/** What a person would say for this note, whatever was typed; no detail is dropped. */
export function reasonFor(note: string, when: When): Reason {
    const text = tidy(note);
    if (text === '') {
        return NONE;
    }
    // Nothing to say beyond the leave or the late itself.
    if (
        /^(n\/?a|none|nothing|leave|pto|day off|half ?day|undertime|late|test)$/i.test(
            text,
        )
    ) {
        return NONE;
    }
    if (
        /(?<!\bno)[.!?;] /i.test(text) ||
        text.endsWith('?') ||
        text.length > 90 ||
        TAGALOG.test(text)
    ) {
        return {
            ...NONE,
            own: capital(text) + (text.endsWith('?') ? '' : '.'),
        };
    }

    const t = midSentence(text)
        .replace(/^(due to|because of|because|since|as|for) /i, '')
        .replace(/^(just|really|only) /i, '');
    const [, head, rest] = t.match(
        /^(.+?)((?:,| (?:at|in|on|with|for|during|near|of|this|over|from|until|before|after|since|to|and|&|today|tomorrow)\b| &).*)?$/i,
    ) ?? [t, t, ''];
    const ways =
        // "Visit to family" and "go to the bank" hold their own "to".
        usual(t, '', when) ?? usual(head, rest ?? '', when);
    const clause = ways
        ? pick(ways)
        : spoken(t, when) || anything(t, head, when);

    return { ...NONE, clause };
}
