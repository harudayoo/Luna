<?php

namespace Tests\Feature\Pet;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Off Home the moonling peeks from the bottom-right corner (spec 2026-12-03-luna-moonling-peek): every other page
 * carries just what its sprite draws.
 */
class PetPeekTest extends TestCase
{
    use RefreshDatabase;

    public function test_other_pages_carry_the_peeking_moonling_and_home_does_not()
    {
        $this->travelTo('2026-11-19 02:00:00');
        $ana = User::factory()->create();

        $this->actingAs($ana)->get(route('items.index'))->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('pet_peek.kind', 'moon')
                ->where('pet_peek.stage', 0)
                ->where('pet_peek.palette', 'classic')
                ->has('pet_peek.wear')
                ->has('pet_peek.dyes')
                ->has('pet_peek.crown')
                ->has('pet_peek.mood')
                ->has('pet_peek.name')
                ->missing('pet_peek.today')
                ->missing('pet_peek.streak'));

        $this->actingAs($ana)->get(route('dashboard'))->assertOk()
            ->assertInertia(fn ($page) => $page->where('pet_peek', null));
    }
}
