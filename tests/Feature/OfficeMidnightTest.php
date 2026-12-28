<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The app stores times in UTC, but a new day (and so a cut-off's credit) starts at midnight in Manila,
 * which is 16:00 UTC the day before.
 */
class OfficeMidnightTest extends TestCase
{
    use RefreshDatabase;

    private const LAST_MINUTE = '2026-12-31 15:59:00';

    private const MIDNIGHT = '2026-12-31 16:00:00';

    private User $hr;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::put('pto.accrual_hours', 3.5);
        Setting::put('pto.accrual_mode', 'full');
        $this->hr = User::factory()->hr()->create(['pto_start' => '2026-12-16', 'pto_opening_hours' => 7]);
    }

    public function test_the_cut_off_credit_lands_at_midnight_in_manila()
    {
        foreach ([self::LAST_MINUTE => 7.0, self::MIDNIGHT => 10.5] as $at => $hours) {
            $this->travelTo($at);
            $is = fn ($h) => (float) $h === $hours;

            $this->actingAs($this->hr)->get(route('leave.index'))
                ->assertInertia(fn ($page) => $page->where('balance_hours', $is)->where('current.balance', $is));
            $this->actingAs($this->hr)->get(route('dashboard'))
                ->assertInertia(fn ($page) => $page->where('pto.balance_hours', $is));
            $this->actingAs($this->hr)->get(route('people.leave', ['cutoff' => '2026-12-16']))
                ->assertInertia(fn ($page) => $page->where('rows.0.balance', $is));
        }
    }

    public function test_pages_open_on_the_manila_day()
    {
        $this->travelTo(self::MIDNIGHT);

        $this->actingAs($this->hr)->get(route('people.leave'))
            ->assertInertia(fn ($page) => $page->where('cutoff.start', '2027-01-01')->where('cutoff.is_current', true));
    }

    public function test_the_manila_date_can_be_used_to_release_payslips()
    {
        $this->travelTo(self::MIDNIGHT);

        $this->actingAs($this->hr)
            ->post(route('people.payroll.release.all'), ['cutoff' => '2026-12-01', 'released_on' => '2027-01-01'])
            ->assertSessionDoesntHaveErrors('released_on');
        $this->actingAs($this->hr)
            ->post(route('people.payroll.release.all'), ['cutoff' => '2026-12-01', 'released_on' => '2027-01-02'])
            ->assertSessionHasErrors('released_on');
    }

    public function test_saved_times_stay_in_utc()
    {
        $this->travelTo(self::MIDNIGHT);

        $this->assertSame('UTC', config('app.timezone'));
        $this->assertSame('2026-12-31 16:00:00', CarbonImmutable::now()->toDateTimeString());
    }
}
