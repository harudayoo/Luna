<?php

namespace Tests\Feature\Items;

use App\Models\Item;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The item vault: work items people log. Personal items are their creator's alone; Company items are shared
 * with everyone, who can all move them through On Queue, In Progress, On Hold and Done.
 */
class ItemTest extends TestCase
{
    use RefreshDatabase;

    private User $ana;

    private User $ben;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-11-19 01:00:00');
        $this->ana = User::factory()->create(['name' => 'Ana Cruz']);
        $this->ben = User::factory()->create(['name' => 'Ben Santos']);
    }

    private function item(User $owner, string $scope, string $title = 'Fix login', string $status = 'queue'): Item
    {
        return $owner->items()->create(['scope' => $scope, 'title' => $title, 'status' => $status]);
    }

    public function test_anyone_logs_an_item_on_queue_by_default()
    {
        $this->actingAs($this->ana)
            ->post(route('items.store'), ['scope' => 'company', 'code' => '7937', 'title' => 'Portal user links', 'notes' => 'Copy on rewrite'])
            ->assertSessionHasNoErrors();

        $item = Item::query()->sole();
        $this->assertSame([$this->ana->id, 'company', '7937', 'Portal user links', 'queue'],
            [$item->user_id, $item->scope, $item->code, $item->title, $item->status]);

        $this->actingAs($this->ana)->post(route('items.store'), ['scope' => 'team', 'title' => ''])
            ->assertSessionHasErrors(['scope', 'title']);
    }

    public function test_the_list_shows_my_items_and_company_items_but_not_others_personal_ones()
    {
        $this->item($this->ana, 'personal', 'Ana private');
        $this->item($this->ben, 'personal', 'Ben private');
        $this->item($this->ben, 'company', 'Ben shared', 'progress');

        $this->actingAs($this->ana)->get(route('items.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('items/index')
                ->has('items', 2)
                ->where('counts.queue', 1)
                ->where('counts.progress', 1)
                ->where('counts.hold', 0)
                ->where('counts.done', 0));

        $this->actingAs($this->ana)->get(route('items.index', ['scope' => 'company', 'status' => 'progress']))
            ->assertInertia(fn ($page) => $page->has('items', 1)->where('items.0.title', 'Ben shared'));
    }

    public function test_the_vault_comes_eight_items_a_page()
    {
        foreach (range(1, 25) as $n) {
            $this->item($this->ana, 'personal', "Item {$n}", $n <= 3 ? 'done' : 'queue');
            $this->travel(1)->minutes();
        }

        $this->actingAs($this->ana)->get(route('items.index'))
            ->assertInertia(fn ($page) => $page
                ->has('items', 8)
                ->where('items.0.title', 'Item 25')
                ->where('pages', ['current' => 1, 'last' => 4, 'from' => 1, 'to' => 8, 'total' => 25])
                ->where('counts.queue', 22)
                ->where('counts.done', 3));

        $this->actingAs($this->ana)->get(route('items.index', ['page' => 4]))
            ->assertInertia(fn ($page) => $page
                ->has('items', 1)
                ->where('items.0.title', 'Item 1')
                ->where('pages', ['current' => 4, 'last' => 4, 'from' => 25, 'to' => 25, 'total' => 25]));

        $this->actingAs($this->ana)->get(route('items.index', ['status' => 'done']))
            ->assertInertia(fn ($page) => $page
                ->has('items', 3)
                ->where('pages', ['current' => 1, 'last' => 1, 'from' => 1, 'to' => 3, 'total' => 3]));
    }

    public function test_a_personal_item_is_closed_to_everyone_else()
    {
        $item = $this->item($this->ben, 'personal');

        $this->actingAs($this->ana)->get(route('items.show', $item))->assertForbidden();
        $this->actingAs($this->ana)->patch(route('items.status', $item), ['status' => 'done'])->assertForbidden();
        $this->actingAs($this->ben)->get(route('items.show', $item))->assertOk()
            ->assertInertia(fn ($page) => $page->component('items/show')->where('item.title', 'Fix login'));
    }

    public function test_anyone_moves_a_company_item_but_only_its_creator_or_hr_edits_or_deletes_it()
    {
        $item = $this->item($this->ben, 'company');

        $this->actingAs($this->ana)->patch(route('items.status', $item), ['status' => 'hold'])->assertSessionHasNoErrors();
        $this->assertSame('hold', $item->fresh()->status);
        $this->actingAs($this->ana)->patch(route('items.status', $item), ['status' => 'later'])->assertSessionHasErrors('status');

        $this->actingAs($this->ana)->put(route('items.update', $item), ['scope' => 'company', 'title' => 'Mine now'])->assertForbidden();
        $this->actingAs($this->ana)->delete(route('items.destroy', $item))->assertForbidden();

        $this->actingAs($this->ben)->put(route('items.update', $item), ['scope' => 'company', 'code' => 'A-1', 'title' => 'Renamed'])
            ->assertSessionHasNoErrors();
        $this->assertSame(['A-1', 'Renamed'], [$item->fresh()->code, $item->fresh()->title]);

        $this->actingAs(User::factory()->hr()->create())->delete(route('items.destroy', $item))->assertRedirect();
        $this->assertDatabaseCount('items', 0);
    }

    public function test_the_vault_searches_item_numbers_and_names()
    {
        $this->ana->items()->create(['scope' => 'personal', 'code' => '8371', 'title' => 'Schedules divider', 'status' => 'queue']);
        $this->item($this->ana, 'personal', 'Quote 837 addendum', 'done');
        $this->ana->items()->create(['scope' => 'personal', 'code' => '9000', 'title' => 'Payroll export', 'status' => 'queue']);

        $this->actingAs($this->ana)->get(route('items.index', ['q' => '837']))
            ->assertInertia(fn ($page) => $page
                ->has('items', 2)
                ->where('filters.q', '837')
                ->where('counts.queue', 1)
                ->where('counts.done', 1));

        $this->actingAs($this->ana)->get(route('items.index', ['q' => 'payroll']))
            ->assertInertia(fn ($page) => $page->has('items', 1)->where('items.0.code', '9000'));
    }

    public function test_the_vault_sorts_by_update_creation_title_or_number()
    {
        $b = $this->ana->items()->create(['scope' => 'personal', 'code' => '900', 'title' => 'Bravo', 'status' => 'queue']);
        $this->travel(1)->minutes();
        $c = $this->ana->items()->create(['scope' => 'personal', 'code' => '8371', 'title' => 'Charlie', 'status' => 'queue']);
        $this->travel(1)->minutes();
        $a = $this->item($this->ana, 'personal', 'alpha');
        $this->travel(1)->minutes();
        $b->update(['notes' => 'touched']);

        $titles = fn (?string $sort) => collect($this->actingAs($this->ana)
            ->get(route('items.index', array_filter(['sort' => $sort])))
            ->viewData('page')['props']['items'])->pluck('title')->all();

        $this->assertSame(['Bravo', 'alpha', 'Charlie'], $titles(null));
        $this->assertSame(['Bravo', 'alpha', 'Charlie'], $titles('recent'));
        $this->assertSame(['alpha', 'Charlie', 'Bravo'], $titles('newest'));
        $this->assertSame(['Bravo', 'Charlie', 'alpha'], $titles('oldest'));
        $this->assertSame(['alpha', 'Bravo', 'Charlie'], $titles('title'));
        $this->assertSame(['Bravo', 'Charlie', 'alpha'], $titles('code'));

        $this->actingAs($this->ana)->get(route('items.index', ['sort' => 'random']))->assertSessionHasErrors('sort');
    }

    public function test_the_board_pages_each_status_column_on_its_own()
    {
        foreach (range(1, 10) as $n) {
            $this->item($this->ana, 'personal', "Queued {$n}");
            $this->travel(1)->minutes();
        }
        $this->item($this->ana, 'personal', 'Shipped', 'done');

        $this->actingAs($this->ana)->get(route('items.index'))
            ->assertInertia(fn ($page) => $page
                ->has('board.queue.items', 8)
                ->where('board.queue.items.0.title', 'Queued 10')
                ->where('board.queue.pages', ['current' => 1, 'last' => 2, 'from' => 1, 'to' => 8, 'total' => 10])
                ->has('board.done.items', 1)
                ->where('board.progress.pages.total', 0));

        $this->actingAs($this->ana)->get(route('items.index', ['queue_page' => 2]))
            ->assertInertia(fn ($page) => $page
                ->has('board.queue.items', 2)
                ->where('board.queue.items.1.title', 'Queued 1')
                ->where('board.queue.pages.current', 2)
                ->where('board.done.pages.current', 1)
                ->has('board.done.items', 1));

        $this->actingAs($this->ana)->get(route('items.index', ['status' => 'queue']))
            ->assertInertia(fn ($page) => $page->where('board', null));
    }

    public function test_paging_keeps_the_search_and_sort()
    {
        foreach (range(1, 10) as $n) {
            $this->item($this->ana, 'personal', "Report {$n}");
        }

        $this->actingAs($this->ana)->get(route('items.index', ['q' => 'report', 'sort' => 'title', 'page' => 2]))
            ->assertInertia(fn ($page) => $page
                ->has('items', 2)
                ->where('filters', ['scope' => null, 'status' => null, 'q' => 'report', 'sort' => 'title']));
    }
}
