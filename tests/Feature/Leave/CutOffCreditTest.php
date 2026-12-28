<?php

namespace Tests\Feature\Leave;

use App\Models\Leave;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A cut-off's credit counts once the cut-off has passed: 7 h carried into Dec 16-31 stays 7 h
 * through Dec 31, is 10.5 h in Jan 1-15 and 14 h after it.
 */
class CutOffCreditTest extends TestCase
{
    use RefreshDatabase;

    private User $me;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::put('pto.accrual_hours', 3.5);
        Setting::put('pto.accrual_mode', 'full');
        $this->me = User::factory()->create(['pto_start' => '2026-12-16', 'pto_opening_hours' => 7]);
    }

    private function assertMyLeaveShows(string $on, float $hours): void
    {
        $this->travelTo("{$on} 09:00:00");
        $this->actingAs($this->me)
            ->get(route('leave.index'))
            ->assertInertia(fn ($page) => $page
                ->where('balance_hours', fn ($h) => (float) $h === $hours)
                ->where('current.balance', fn ($h) => (float) $h === $hours)
                ->where('current.accrued', 3.5));
    }

    public function test_my_leave_adds_the_credit_only_after_the_cut_off_passes()
    {
        $this->assertMyLeaveShows('2026-12-28', 7);
        $this->assertMyLeaveShows('2026-12-31', 7);
        $this->assertMyLeaveShows('2027-01-01', 10.5);
        $this->assertMyLeaveShows('2027-01-16', 14);
    }

    public function test_leave_in_the_current_cut_off_comes_off_the_carried_hours()
    {
        Leave::factory()->for($this->me)->create(['date' => '2026-12-17', 'days' => 0.5]);
        $this->travelTo('2026-12-28 09:00:00');

        $this->actingAs($this->me)
            ->get(route('leave.index'))
            ->assertInertia(fn ($page) => $page
                ->where('current.balance', 3)
                ->where('history.0.balance', 3));
    }

    public function test_hr_sees_the_credit_only_after_the_cut_off_passes()
    {
        $hr = User::factory()->hr()->create();

        foreach (['2026-12-28' => 7.0, '2027-01-01' => 10.5] as $on => $hours) {
            $this->travelTo("{$on} 09:00:00");
            $this->actingAs($hr)
                ->get(route('people.leave', ['cutoff' => '2026-12-16']))
                ->assertInertia(fn ($page) => $page
                    ->where('rows.0.balance', fn ($h) => (float) $h === $hours));
        }
    }
}
