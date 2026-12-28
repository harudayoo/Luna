<?php

namespace App\Http\Controllers;

use App\Http\Requests\WipTileRequest;
use App\Models\Setting;
use App\Models\WipTile;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * The WIP channels and links people pin on their own Home (under the office's tiles). Each person manages only theirs.
 */
class WipTileController extends Controller
{
    public function store(WipTileRequest $request): RedirectResponse
    {
        $tile = $request->user()->wipTiles()->create($request->tile());
        Inertia::flash('toast', ['type' => 'success', 'message' => self::label($tile).' pinned.']);

        return back();
    }

    /** Owner-only: WipTileRequest::authorize. */
    public function update(WipTileRequest $request, WipTile $tile): RedirectResponse
    {
        $tile->update($request->tile());
        Inertia::flash('toast', ['type' => 'success', 'message' => self::label($tile).' saved.']);

        return back();
    }

    public function destroy(Request $request, WipTile $tile): RedirectResponse
    {
        abort_unless($tile->user_id === $request->user()->id, 403);

        $tile->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => self::label($tile).' unpinned.']);

        return back();
    }

    /** Admin: change the name, description and link of one of the office's tiles (config luna.wip), kept in settings. */
    public function office(Request $request, string $key): RedirectResponse
    {
        abort_if(! in_array($key, array_column(config('luna.wip'), 'key'), true), 404);

        $request->merge([
            'name' => trim((string) $request->input('name')),
            'about' => trim((string) $request->input('about')),
            'url' => trim((string) $request->input('url')),
        ]);
        $tile = $request->validate([
            'name' => ['required', 'string', 'max:40'],
            'about' => ['nullable', 'string', 'max:80'],
            'url' => ['required', 'string', 'max:500', 'url:https', 'starts_with:'.WipTile::URL_PREFIX],
        ], [
            'url.url' => 'Paste the full WIP link (https://wip.quicksilversystems.com/…).',
            'url.starts_with' => 'Only WIP links: https://wip.quicksilversystems.com/…',
        ]);

        Setting::put("wip.{$key}.name", $tile['name']);
        Setting::put("wip.{$key}.about", $tile['about'] ?? '');
        Setting::put("wip.{$key}.url", $tile['url']);
        Inertia::flash('toast', ['type' => 'success', 'message' => "#{$tile['name']} saved."]);

        return back();
    }

    /** "#design" for a WIP channel, plain "Jira board" for a link. */
    private static function label(WipTile $tile): string
    {
        return $tile->kind === 'link' ? $tile->name : "#{$tile->name}";
    }
}
