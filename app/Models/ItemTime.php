<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Time on an item (UTC). Running while ended_at is null: a stopwatch, or a countdown that ends itself at
 * started_at + target_minutes (plus any paused time). One running per person; it can pause. A record only.
 *
 * @property int $id
 * @property int $item_id
 * @property int $user_id
 * @property CarbonImmutable $started_at
 * @property CarbonImmutable|null $ended_at
 * @property int|null $target_minutes
 * @property CarbonImmutable|null $paused_at
 * @property int $paused_seconds
 */
class ItemTime extends Model
{
    protected $fillable = ['item_id', 'started_at', 'ended_at', 'target_minutes', 'paused_at', 'paused_seconds'];

    protected function casts(): array
    {
        return ['started_at' => 'immutable_datetime', 'ended_at' => 'immutable_datetime', 'target_minutes' => 'integer', 'paused_at' => 'immutable_datetime', 'paused_seconds' => 'integer'];
    }

    /** Whole minutes, up to now while running, without the paused time. */
    public function minutes(): int
    {
        $seconds = (int) $this->started_at->diffInSeconds($this->ended_at ?? $this->paused_at ?? CarbonImmutable::now(), true);

        return intdiv(max(0, $seconds - $this->paused_seconds), 60);
    }

    /** Minutes as WIP takes them: 2h 35m, 45m, 2h. */
    public static function wip(int $minutes): string
    {
        $h = intdiv($minutes, 60);
        $m = $minutes % 60;

        return $h === 0 ? "{$m}m" : ($m === 0 ? "{$h}h" : "{$h}h {$m}m");
    }

    /** When a countdown runs out, later by the time it was paused; null for a stopwatch. */
    public function due(): ?CarbonImmutable
    {
        return $this->target_minutes ? $this->started_at->addMinutes($this->target_minutes)->addSeconds($this->paused_seconds) : null;
    }

    /** Stops this person's running time now (a paused one at its pause, a countdown never past its target). */
    public static function stopRunning(User $user): void
    {
        $user->itemTimes()->whereNull('ended_at')->get()->each(function (ItemTime $t) {
            $now = CarbonImmutable::now();
            $t->ended_at = $t->paused_at ?? ($t->due() !== null && $t->due()->lt($now) ? $t->due() : $now);
            $t->save();
        });
    }

    /** Pauses this person's running time. */
    public static function pauseRunning(User $user): void
    {
        $user->itemTimes()->whereNull('ended_at')->whereNull('paused_at')->update(['paused_at' => CarbonImmutable::now()]);
    }

    /** Resumes this person's paused time, adding the pause to paused_seconds. */
    public static function resumeRunning(User $user): void
    {
        $user->itemTimes()->whereNull('ended_at')->whereNotNull('paused_at')->get()->each(function (ItemTime $t) {
            $t->paused_seconds += (int) $t->paused_at->diffInSeconds(CarbonImmutable::now(), true);
            $t->paused_at = null;
            $t->save();
        });
    }

    /** Closes this person's countdowns that ran out while nobody was looking (the tab was closed); paused ones wait. */
    public static function closeOverdue(User $user): void
    {
        $user->itemTimes()->whereNull('ended_at')->whereNull('paused_at')->whereNotNull('target_minutes')->get()
            ->filter(fn (ItemTime $t) => $t->due()->lte(CarbonImmutable::now()))
            ->each(fn (ItemTime $t) => $t->forceFill(['ended_at' => $t->due()])->save());
    }

    /** @return BelongsTo<Item, $this> */
    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
