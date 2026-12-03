<?php

namespace Tests\Feature\Wip;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * The office's WIP tiles on Home come from config/luna.php; an admin can change any tile's name, description and link from Home
 * without a code change. The attendance link is also what Time and Leave hand over after logging.
 */
class OfficeChannelTest extends TestCase
{
    use RefreshDatabase;

    private const LINK = 'https://wip.quicksilversystems.com/organizations/lgorg_x/servers/1/channels/new';

    private function save(string $key, string $url, User $as, array $input = []): TestResponse
    {
        return $this->actingAs($as)->put(route('wip-channels.update', $key), $input + [
            'name' => 'development', 'about' => 'Dev talk.', 'url' => $url,
        ]);
    }

    public function test_an_admins_link_shows_on_everyones_home()
    {
        $default = collect(config('luna.wip'))->firstWhere('key', 'qss-dev')['url'];

        $this->save('ocs-dev', self::LINK, User::factory()->admin()->create())->assertSessionHasNoErrors();

        $this->actingAs(User::factory()->create())->get(route('dashboard'))
            ->assertInertia(fn ($page) => $page
                ->has('wip', 4)
                ->where('wip.1.key', 'ocs-dev')
                ->where('wip.1.name', 'development')
                ->where('wip.1.url', self::LINK)
                ->where('wip.2.url', $default));
    }

    public function test_the_saved_attendance_link_is_handed_over_after_logging()
    {
        $this->save('attendance', self::LINK, User::factory()->admin()->create());
        $me = User::factory()->create();

        $this->actingAs($me)->get(route('leave.index'))->assertInertia(fn ($page) => $page->where('wip_attendance', self::LINK));
        $this->actingAs($me)->get(route('time.index'))->assertInertia(fn ($page) => $page->where('wip_attendance', self::LINK));
    }

    public function test_only_an_admin_changes_them()
    {
        $this->save('attendance', self::LINK, User::factory()->hr()->create())->assertForbidden();
        $this->save('attendance', self::LINK, User::factory()->create())->assertForbidden();
        $this->save('nope', self::LINK, User::factory()->admin()->create())->assertNotFound();
    }

    public function test_an_admin_renames_a_tile_and_its_description()
    {
        $admin = User::factory()->admin()->create();
        $this->save('ocs-dev', self::LINK, $admin, ['name' => ' dev-ph ', 'about' => 'The PH office dev talk.'])
            ->assertSessionHasNoErrors();
        $this->save('qss-dev', self::LINK, $admin, ['about' => ''])->assertSessionHasNoErrors();

        $this->actingAs(User::factory()->create())->get(route('dashboard'))
            ->assertInertia(fn ($page) => $page
                ->where('wip.1.name', 'dev-ph')
                ->where('wip.1.about', 'The PH office dev talk.')
                ->where('wip.1.server', 'OCS')
                ->where('wip.2.about', null)
                ->where('wip.3.name', 'internal-info'));
    }

    public function test_a_name_is_required_and_both_are_short()
    {
        $admin = User::factory()->admin()->create();

        $this->save('attendance', self::LINK, $admin, ['name' => ''])->assertSessionHasErrors('name');
        $this->save('attendance', self::LINK, $admin, ['name' => str_repeat('a', 41)])->assertSessionHasErrors('name');
        $this->save('attendance', self::LINK, $admin, ['about' => str_repeat('a', 81)])->assertSessionHasErrors('about');
    }

    public function test_only_wip_links()
    {
        $admin = User::factory()->admin()->create();

        $this->save('attendance', 'https://example.com/x', $admin)->assertSessionHasErrors('url');
        $this->save('attendance', 'http://wip.quicksilversystems.com/x', $admin)->assertSessionHasErrors('url');
        $this->save('attendance', '', $admin)->assertSessionHasErrors('url');
    }
}
