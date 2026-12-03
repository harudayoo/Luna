<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A reference on an item: a file someone uploaded (kept on the private disk, served only to people who see the
 * item) or a link (a Google Doc, a board). Whoever added it, or the item's editor, removes it.
 *
 * @property int $id
 * @property int $item_id
 * @property int $user_id
 * @property string $kind file | link
 * @property string $name
 * @property string|null $url a link's address
 * @property string|null $path a file's path on the local disk
 * @property string|null $mime
 * @property int|null $size bytes
 */
class ItemAttachment extends Model
{
    /** Largest upload, in kilobytes (25 MB). */
    public const MAX_KB = 25 * 1024;

    /** File types people may upload. No SVG or HTML: opened in the browser, they could run scripts. */
    public const MIMES = [
        'jpg', 'jpeg', 'png', 'gif', 'webp',
        'mp4', 'webm', 'mov',
        'mp3', 'm4a', 'wav', 'ogg',
        'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'zip',
    ];

    protected $fillable = ['user_id', 'kind', 'name', 'url', 'path', 'mime', 'size'];

    /** image | video | audio | doc | link: how the item page shows it. */
    public function type(): string
    {
        if ($this->kind === 'link') {
            return 'link';
        }

        return match (strtok((string) $this->mime, '/')) {
            'image' => 'image',
            'video' => 'video',
            'audio' => 'audio',
            default => 'doc',
        };
    }

    /** Opened in the browser rather than downloaded. */
    public function opensInline(): bool
    {
        return $this->type() !== 'doc' || $this->mime === 'application/pdf';
    }

    public function removableBy(User $user): bool
    {
        return $this->user_id === $user->id || $this->item->editableBy($user);
    }

    /** @return BelongsTo<Item, $this> */
    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
