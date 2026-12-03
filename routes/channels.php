<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

// Each person's bell listens on their own channel only (App\Events\NoticesChanged).
Broadcast::channel('App.Models.User.{id}', fn (User $user, int $id) => $user->id === $id);
