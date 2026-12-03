<?php

namespace App\Http\Controllers;

use App\Models\Item;
use App\Models\ItemAttachment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Files and links on an item. Anyone who sees the item adds them; files are served only to the same people.
 */
class ItemAttachmentController extends Controller
{
    public function store(Request $request, Item $item): RedirectResponse
    {
        abort_unless($item->visibleTo($request->user()), 403);

        $input = $request->validate([
            'kind' => ['required', Rule::in(['file', 'link'])],
            'file' => ['exclude_unless:kind,file', 'required', 'file', 'max:'.ItemAttachment::MAX_KB, 'mimes:'.implode(',', ItemAttachment::MIMES)],
            'url' => ['exclude_unless:kind,link', 'required', 'string', 'max:1000', 'url:http,https'],
            'name' => ['nullable', 'string', 'max:160'],
        ], [
            'file.max' => 'Files can be up to 25 MB. For a longer video, add a link to it instead.',
            'file.mimes' => 'That file type isn’t allowed. Images, video, audio, PDF, Office files, text, CSV or ZIP.',
            'url.url' => 'Paste the full link, starting with https://',
        ]);
        $name = trim((string) ($input['name'] ?? ''));

        if ($input['kind'] === 'file') {
            $file = $input['file'];
            $item->attachments()->create([
                'user_id' => $request->user()->id,
                'kind' => 'file',
                'name' => Str::limit($name ?: $file->getClientOriginalName(), 160, ''),
                'path' => $file->store("items/{$item->id}", 'local'),
                'mime' => $file->getMimeType(),
                'size' => $file->getSize(),
            ]);
        } else {
            $item->attachments()->create([
                'user_id' => $request->user()->id,
                'kind' => 'link',
                'name' => Str::limit($name ?: (string) parse_url($input['url'], PHP_URL_HOST), 160, ''),
                'url' => $input['url'],
            ]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $input['kind'] === 'file' ? 'File added.' : 'Link added.']);

        return back();
    }

    /** The file itself: images, video, audio and PDFs open in the browser (with seeking), the rest download. */
    public function show(Request $request, ItemAttachment $attachment): BinaryFileResponse
    {
        abort_unless($attachment->kind === 'file' && $attachment->item->visibleTo($request->user()), 403);
        $disk = Storage::disk('local');
        abort_unless($disk->exists($attachment->path), 404);

        return response()->file($disk->path($attachment->path), [
            'Content-Type' => $attachment->opensInline() ? $attachment->mime : 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
        ])->setContentDisposition(
            $attachment->opensInline() ? 'inline' : 'attachment',
            $attachment->name,
            Str::ascii($attachment->name) ?: 'file',
        );
    }

    public function destroy(Request $request, ItemAttachment $attachment): RedirectResponse
    {
        abort_unless($attachment->removableBy($request->user()), 403);
        if ($attachment->path) {
            Storage::disk('local')->delete($attachment->path);
        }
        $attachment->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => "\"{$attachment->name}\" removed."]);

        return back();
    }
}
