<?php

namespace Tests\Feature\Items;

use App\Models\Item;
use App\Models\ItemAttachment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Items carry references: files (images, video, audio, documents, up to 25 MB) and links (a Google Doc, a
 * board). Anyone who sees the item adds them; whoever added one, or the item's editor, removes it.
 */
class ItemAttachmentTest extends TestCase
{
    use RefreshDatabase;

    private User $ana;

    private User $ben;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->ana = User::factory()->create(['name' => 'Ana Cruz']);
        $this->ben = User::factory()->create(['name' => 'Ben Santos']);
    }

    private function item(User $owner, string $scope = 'company'): Item
    {
        return $owner->items()->create(['scope' => $scope, 'title' => 'Fix login', 'status' => 'queue']);
    }

    public function test_anyone_who_sees_an_item_adds_files_and_links_and_the_page_lists_them()
    {
        $item = $this->item($this->ana);

        $this->actingAs($this->ben)->post(route('items.attachments.store', $item), [
            'kind' => 'file', 'file' => UploadedFile::fake()->image('screen.png', 800, 600),
        ])->assertSessionHasNoErrors();
        $this->actingAs($this->ana)->post(route('items.attachments.store', $item), [
            'kind' => 'link', 'url' => 'https://docs.google.com/document/d/abc/edit', 'name' => 'Spec',
        ])->assertSessionHasNoErrors();
        $this->actingAs($this->ana)->post(route('items.attachments.store', $item), [
            'kind' => 'link', 'url' => 'https://drive.google.com/file/d/xyz',
        ])->assertSessionHasNoErrors();

        $file = ItemAttachment::query()->where('kind', 'file')->sole();
        Storage::disk('local')->assertExists($file->path);

        $this->actingAs($this->ana)->get(route('items.show', $item))
            ->assertInertia(fn ($page) => $page
                ->has('attachments', 3)
                ->where('attachments.0.type', 'image')
                ->where('attachments.0.name', 'screen.png')
                ->where('attachments.0.who', 'Ben Santos')
                ->where('attachments.0.can_remove', true)
                ->where('attachments.0.url', route('items.attachments.show', $file))
                ->where('attachments.1.type', 'link')
                ->where('attachments.1.name', 'Spec')
                ->where('attachments.1.url', 'https://docs.google.com/document/d/abc/edit')
                ->where('attachments.2.name', 'drive.google.com'));
    }

    public function test_files_are_capped_at_25_mb_and_kept_to_safe_types()
    {
        $item = $this->item($this->ana);
        $post = fn (UploadedFile $f) => $this->actingAs($this->ana)
            ->post(route('items.attachments.store', $item), ['kind' => 'file', 'file' => $f]);

        $post(UploadedFile::fake()->create('clip.mp4', 25 * 1024, 'video/mp4'))->assertSessionHasNoErrors();
        $post(UploadedFile::fake()->create('notes.docx', 100, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))->assertSessionHasNoErrors();
        $post(UploadedFile::fake()->create('voice.mp3', 100, 'audio/mpeg'))->assertSessionHasNoErrors();
        $post(UploadedFile::fake()->create('big.mp4', 25 * 1024 + 1, 'video/mp4'))->assertSessionHasErrors('file');
        $post(UploadedFile::fake()->create('page.html', 1, 'text/html'))->assertSessionHasErrors('file');
        $post(UploadedFile::fake()->create('icon.svg', 1, 'image/svg+xml'))->assertSessionHasErrors('file');

        $this->actingAs($this->ana)->post(route('items.attachments.store', $item), ['kind' => 'link', 'url' => 'javascript:alert(1)'])
            ->assertSessionHasErrors('url');
        $this->assertSame(3, ItemAttachment::query()->count());
    }

    public function test_a_personal_items_files_stay_with_its_owner()
    {
        $item = $this->item($this->ana, 'personal');
        $this->actingAs($this->ana)->post(route('items.attachments.store', $item), [
            'kind' => 'file', 'file' => UploadedFile::fake()->create('plan.pdf', 10, 'application/pdf'),
        ]);
        $file = ItemAttachment::query()->sole();

        $this->actingAs($this->ana)->get(route('items.attachments.show', $file))->assertOk()
            ->assertHeader('content-disposition', 'inline; filename=plan.pdf');
        $this->actingAs($this->ben)->get(route('items.attachments.show', $file))->assertForbidden();
        $this->actingAs($this->ben)->post(route('items.attachments.store', $item), ['kind' => 'link', 'url' => 'https://x.test'])
            ->assertForbidden();
    }

    public function test_the_adder_or_the_items_editor_removes_one_and_deleting_the_item_clears_its_files()
    {
        $item = $this->item($this->ana);
        $add = fn (User $who) => $this->actingAs($who)->post(route('items.attachments.store', $item), [
            'kind' => 'file', 'file' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf'),
        ]);
        $add($this->ben);
        $add($this->ana);
        [$bens, $anas] = ItemAttachment::query()->orderBy('id')->get()->all();
        $carl = User::factory()->create();

        $this->actingAs($carl)->delete(route('items.attachments.destroy', $bens))->assertForbidden();
        $this->actingAs($this->ben)->delete(route('items.attachments.destroy', $anas))->assertForbidden();
        $this->actingAs($this->ben)->delete(route('items.attachments.destroy', $bens))->assertRedirect();
        Storage::disk('local')->assertMissing($bens->path);

        $this->actingAs($this->ana)->delete(route('items.destroy', $item));
        $this->assertSame(0, ItemAttachment::query()->count());
        Storage::disk('local')->assertMissing($anas->path);
    }
}
