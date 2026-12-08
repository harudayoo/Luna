<?php

namespace App\Services\Pto;

use Carbon\CarbonImmutable;

/**
 * The PTO ledger: a port of the old single-file planner's engine (index.html: startPeriod,
 * horizon, workHours, settle, buildSemi); tests/Unit/PtoLedgerTest pins its figures.
 * Additions the planner didn't have: public holidays aren't work hours, and leave dated on
 * one isn't charged; the settle order below.
 *
 * Each cut-off (HR, 2026-12-08): leave comes off the carried balance first; hours beyond it are unpaid
 * (deducted on that cut-off's payslip). The cut-off's credit is added after. Balances are
 * carried unrounded, so 10/3 h a cut-off reaches 10.00 rather than 9.99; each CutOff reports
 * them to 2 decimals.
 */
final class Ledger
{
    /** Safety stop, as in the planner. */
    private const MAX_CUT_OFFS = 2400;

    /**
     * @param  iterable<array{date: string, days: float|int|string}>  $leaves
     * @param  iterable<string>  $holidays  Y-m-d dates
     * @return list<CutOff>
     */
    public static function build(Policy $policy, CarbonImmutable $start, float $openingHours, iterable $leaves, CarbonImmutable $today, iterable $holidays = []): array
    {
        $off = [];
        foreach ($holidays as $date) {
            $off[substr((string) $date, 0, 10)] = true;
        }

        $sorted = [];
        foreach ($leaves as $leave) {
            $date = substr((string) $leave['date'], 0, 10);
            if (! isset($off[$date])) {
                $sorted[] = ['date' => $date, 'days' => (float) $leave['days']];
            }
        }
        usort($sorted, fn ($a, $b) => strcmp($a['date'], $b['date']));

        [$period] = self::cutOffFor($start);
        $horizon = self::horizon($period, $today, $sorted);

        $out = [];
        $carry = $openingHours;
        $i = 0;
        $n = count($sorted);
        while ($i < $n && $sorted[$i]['date'] < $period->toDateString()) {
            $i++;
        }

        while ($period->lessThanOrEqualTo($horizon) && count($out) < self::MAX_CUT_OFFS) {
            [, $end] = self::cutOffFor($period);
            $inside = [];
            while ($i < $n && $sorted[$i]['date'] <= $end->toDateString()) {
                $inside[] = $sorted[$i];
                $i++;
            }

            $taken = self::r2(array_sum(array_map(fn ($l) => $l['days'] * $policy->hoursPerDay, $inside)));
            [$accrued, $balance, $unpaid] = self::settle($policy, $carry, $taken, self::workHours($policy, $period, $end, $off));

            $out[] = new CutOff(
                $period, $end, self::r2($carry), self::r2($accrued), $taken, self::r2($balance),
                self::r2($unpaid), $inside, $unpaid,
            );

            $carry = $balance;
            $period = $end->addDay();
        }

        return $out;
    }

    /**
     * The cut-off containing a date: the 1st-15th or the 16th-month end.
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    public static function cutOffFor(CarbonImmutable $date): array
    {
        $date = $date->startOfDay();

        return $date->day <= 15
            ? [$date->startOfMonth(), $date->setDay(15)]
            : [$date->setDay(16), $date->endOfMonth()->startOfDay()];
    }

    /** Hours due in a cut-off: returns [accrued, balance, unpaid], unrounded. */
    private static function settle(Policy $policy, float $carry, float $taken, float $workHours): array
    {
        $full = $policy->accrualHours;
        $accrued = $full;

        if ($policy->mode === AccrualMode::Forfeit && $taken > 0) {
            $accrued = 0.0;
        }

        if ($policy->mode === AccrualMode::All && $workHours > 0) {
            $accrued = max(0, $full * (1 - min($taken, $workHours) / $workHours));
        }

        $unpaid = max($taken - $carry, 0.0);
        if ($policy->mode === AccrualMode::Unpaid && $unpaid > 0 && $workHours > 0) {
            $accrued = max(0, $full * (1 - min($unpaid, $workHours) / $workHours));
        }

        return [$accrued, max($carry - $taken, 0.0) + $accrued, $unpaid];
    }

    /**
     * Weekday hours in [a, b], less public holidays.
     *
     * @param  array<string, true>  $off  holidays keyed by Y-m-d
     */
    private static function workHours(Policy $policy, CarbonImmutable $a, CarbonImmutable $b, array $off): float
    {
        $days = 0;
        for ($d = $a; $d->lessThanOrEqualTo($b); $d = $d->addDay()) {
            if (! $d->isWeekend() && ! isset($off[$d->toDateString()])) {
                $days++;
            }
        }

        return $days * $policy->hoursPerDay;
    }

    /** Through the end of the year of today, the start, or the last leave, whichever is latest. */
    private static function horizon(CarbonImmutable $start, CarbonImmutable $today, array $sorted): CarbonImmutable
    {
        $last = $today->startOfDay()->max($start);
        if ($sorted !== []) {
            $last = $last->max(CarbonImmutable::parse(end($sorted)['date']));
        }

        return $last->endOfYear()->startOfDay();
    }

    private static function r2(float $x): float
    {
        // Math.round(x*100)/100 as in JS (half up, toward +infinity).
        return floor($x * 100 + 0.5) / 100;
    }
}
