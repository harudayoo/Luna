<?php

/*
 * Luna office defaults. HR can override the PTO policy in the app (stored as "pto.*" settings);
 * these values apply until then.
 */
return [

    'office' => [
        // When OCSPH office operations began: everyone's PTO accrues from here unless HR
        // gives them a later start date. Leave can't be logged before it.
        'started_on' => '2026-08-18',

        // Time logs are stamped in office time (the app itself runs on UTC).
        'timezone' => 'Asia/Manila',
    ],

    // WIP: the office's main channel to other offices, teams and clients (shown on Home). Attendance is
    // where people post leave and lates; Luna sends them there after logging one.
    'wip' => [
        ['key' => 'attendance', 'name' => 'attendance', 'server' => 'OCS', 'about' => 'Post your leave, lates, early outs and errands.',
            'url' => 'https://wip.quicksilversystems.com/organizations/lgorg_83ac35140eed1c2e90645abe0b6fdc/servers/1d2a17e2-6f7d-48b3-8b00-de9e39fd23b1/channels/a0b29c6f-4200-4817-9e2d-23b29f893cd2'],
        ['key' => 'ocs-dev', 'name' => 'development', 'server' => 'OCS', 'about' => 'The OCS team’s dev talk.',
            'url' => 'https://wip.quicksilversystems.com/organizations/lgorg_83ac35140eed1c2e90645abe0b6fdc/servers/1d2a17e2-6f7d-48b3-8b00-de9e39fd23b1/channels/8e678681-e8be-4fca-9b49-9bb111182da9'],
        ['key' => 'qss-dev', 'name' => 'development', 'server' => 'QSS', 'about' => 'Quick Silver Systems dev talk.',
            'url' => 'https://wip.quicksilversystems.com/organizations/lgorg_83ac35140eed1c2e90645abe0b6fdc/servers/0ff1cecb-9617-41c8-995c-45338bba79c2/channels/902628eb-b1a5-4329-ae06-11b66eaa4d77'],
        ['key' => 'qss-info', 'name' => 'internal-info', 'server' => 'QSS', 'about' => 'Client codebases, architecture, company policies.',
            'url' => 'https://wip.quicksilversystems.com/organizations/lgorg_83ac35140eed1c2e90645abe0b6fdc/servers/0ff1cecb-9617-41c8-995c-45338bba79c2/channels/8f633425-e963-48c3-bb50-a3a2279e576f/content-node/4f9f252e-c631-49d4-9f2f-22aca6da23da'],
    ],

    'pto' => [
        // Hours earned per semi-monthly cut-off (1st-15th, 16th-month end): exactly 10/3 a
        // cut-off, so 6.67 h a month and 80 h (10 days) a year (the accountant's 3.33, 6.67, 10.00 ...
        // over successive cut-offs). Kept unrounded.
        'accrual_hours' => 10 / 3,

        // Hours in a working day: a full day of leave takes this many hours.
        'hours_per_day' => 8,

        // full | unpaid | all | forfeit; see App\Services\Pto\AccrualMode. The office rule (accountant,
        // 2026-11-12) is forfeit: any leave in a cut-off loses that cut-off's accrual.
        'accrual_mode' => 'forfeit',

        // Most days off per person per calendar month (a half day counts 0.5).
        'monthly_cap_days' => 10,
    ],

    'pay' => [
        // The daily rate follows the month (user, 2026-11-13): monthly ÷ that month's working days
        // (every Mon-Fri; holidays are paid, so they count), or a fixed daily rate HR sets per person. See App\Services\Payroll\PayRate.

        // monthly | semi_monthly (App\Services\Payroll\PayFrequency). The office has been paid monthly
        // since August 2026; HR switches to per cut-off from a month they pick (People → Formulas).
        'frequency' => 'monthly',
    ],

    // The port browsers reach Reverb on (compose.yml publishes it); the host is whatever Luna was opened on.
    'reverb_public_port' => (int) env('REVERB_PUBLIC_PORT', 8002),

];
