<?php

namespace Tests\Feature\Notifications;

use App\Events\NoticesChanged;
use App\Models\User;
use App\Notifications\LunaNotice;
use App\Services\Notify;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

/**
 * The bell hears about a new notice the moment it's saved: Luna pings the person's private channel over Reverb
 * (WebSockets) and the bell reloads. If Reverb is down the notice is still saved; the bell's poll picks it up.
 */
class RealtimeNoticeTest extends TestCase
{
    use RefreshDatabase;

    private function notice(): LunaNotice
    {
        return new LunaNotice('holiday', 'New holiday', 'Dec 8 is a holiday.', '/calendar', 'calendar');
    }

    private function useReverb(string $host = '127.0.0.1', int $port = 1): void
    {
        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'luna-key',
            'broadcasting.connections.reverb.secret' => 'luna-secret',
            'broadcasting.connections.reverb.app_id' => '1',
            'broadcasting.connections.reverb.options.host' => $host,
            'broadcasting.connections.reverb.options.port' => $port,
            'broadcasting.connections.reverb.options.scheme' => 'http',
            'broadcasting.connections.reverb.options.useTLS' => false,
        ]);
        // As at boot with Reverb as the default: channels register on that broadcaster.
        require base_path('routes/channels.php');
    }

    public function test_each_new_notice_pings_its_peoples_channels()
    {
        Event::fake([NoticesChanged::class]);
        [$ana, $ben, $carl] = User::factory()->count(3)->create()->all();

        Notify::user($ben, $ana, $this->notice());
        Notify::everyone($ana, $this->notice());

        Event::assertDispatchedTimes(NoticesChanged::class, 2);
        Event::assertDispatched(NoticesChanged::class, fn (NoticesChanged $e) => collect($e->broadcastOn())
            ->map->name->all() === ["private-App.Models.User.{$ben->id}"]);
        Event::assertDispatched(NoticesChanged::class, fn (NoticesChanged $e) => collect($e->broadcastOn())
            ->map->name->sort()->values()->all() === ["private-App.Models.User.{$ben->id}", "private-App.Models.User.{$carl->id}"]);
    }

    public function test_a_notice_is_saved_even_when_reverb_is_down()
    {
        $this->useReverb();
        [$ana, $ben] = User::factory()->count(2)->create()->all();

        Notify::user($ben, $ana, $this->notice());

        $this->assertSame(1, $ben->notifications()->count());
    }

    public function test_people_listen_only_on_their_own_channel()
    {
        $this->useReverb();
        [$ana, $ben] = User::factory()->count(2)->create()->all();
        $auth = fn (User $who) => $this->actingAs($ana)->post('/broadcasting/auth', [
            'socket_id' => '1234.5678', 'channel_name' => "private-App.Models.User.{$who->id}",
        ]);

        $auth($ana)->assertOk()->assertJsonStructure(['auth']);
        $auth($ben)->assertForbidden();
    }

    public function test_the_page_tells_the_bell_where_to_listen_only_when_reverb_is_on()
    {
        $ana = User::factory()->create();

        $this->actingAs($ana)->get(route('dashboard'))
            ->assertInertia(fn ($page) => $page->where('realtime', null));

        $this->useReverb();
        config(['luna.reverb_public_port' => 8002]);
        $this->actingAs($ana)->get(route('dashboard'))
            ->assertInertia(fn ($page) => $page->where('realtime', ['key' => 'luna-key', 'port' => 8002]));
    }
}
