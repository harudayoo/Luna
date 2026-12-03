<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A running clock can pause: paused_at while paused, paused_seconds for the pauses already over.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('item_times', function (Blueprint $table) {
            $table->dateTime('paused_at')->nullable()->after('ended_at');
            $table->unsignedInteger('paused_seconds')->default(0)->after('paused_at');
        });
    }

    public function down(): void
    {
        Schema::table('item_times', function (Blueprint $table) {
            $table->dropColumn(['paused_at', 'paused_seconds']);
        });
    }
};
