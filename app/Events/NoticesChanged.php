<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/**
 * "Your bell has something new": sent straight to Reverb (no queue worker runs in production) on each person's
 * private channel. It carries nothing; the bell reloads its own `notifications` prop.
 */
class NoticesChanged implements ShouldBroadcastNow
{
    /** @param  list<int>  $userIds */
    public function __construct(public array $userIds) {}

    /** @return list<PrivateChannel> */
    public function broadcastOn(): array
    {
        return array_map(fn (int $id) => new PrivateChannel("App.Models.User.{$id}"), $this->userIds);
    }

    public function broadcastAs(): string
    {
        return 'notices';
    }

    /** @return array<string, never> */
    public function broadcastWith(): array
    {
        return [];
    }
}
