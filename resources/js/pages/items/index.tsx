import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    Columns3,
    List,
    Play,
    Plus,
    Search,
    Square,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import ItemTimeController from '@/actions/App/Http/Controllers/ItemTimeController';
import type {
    Channel,
    ItemRow,
    Running,
    Scope,
    Status,
} from '@/components/item-parts';
import {
    boardColumns,
    hm,
    ItemDialog,
    LoggedStep,
    RunningClock,
    STATUSES,
    StartTime,
    StatusBadge,
    statusOf,
    useFreshItems,
} from '@/components/item-parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { index as itemsIndex, show as itemShow } from '@/routes/items';

/** The vault's orders (ItemController::SORTS); recent is the default. */
const SORTS = [
    ['recent', 'Updated'],
    ['newest', 'Newest'],
    ['oldest', 'Oldest'],
    ['title', 'Name A–Z'],
    ['code', 'Number'],
] as const;
type Sort = (typeof SORTS)[number][0];

type Props = {
    items: ItemRow[];
    counts: Record<Status, number>;
    filters: {
        scope: Scope | null;
        status: Status | null;
        q: string | null;
        sort: Sort | null;
    };
    pages: Pages;
    board: Board | null;
    running: Running;
    channels: Channel[];
};

/** The board's columns, each paged on its own (null under a status filter). */
type Board = Record<Status, { items: ItemRow[]; pages: Pages }>;

type Pages = {
    current: number;
    last: number;
    from: number;
    to: number;
    total: number;
};

type View = 'list' | 'board';

const SCOPES: { key: Scope | null; label: string }[] = [
    { key: null, label: 'All' },
    { key: 'personal', label: 'Personal' },
    { key: 'company', label: 'Company' },
];

const VIEW_KEY = 'luna-items-view';

/**
 * Items: the vault of work items (yours and the company's) by status, with the time on each, as a list or
 * a board (a column per status). The running clock sits on top, so what you're timing is seen first.
 */
export default function Items({
    items,
    counts,
    filters,
    pages,
    board,
    running,
    channels,
}: Props) {
    const [view, setView] = useState<View>('list');
    useFreshItems();

    useEffect(() => {
        if (localStorage.getItem(VIEW_KEY) === 'board') {
            setView('board');
        }
    }, []);

    const pick = (v: View) => {
        setView(v);
        localStorage.setItem(VIEW_KEY, v);
    };
    const go = (next: Partial<Props['filters']>) =>
        router.get(
            itemsIndex.url(),
            Object.fromEntries(
                Object.entries({ ...filters, ...next }).filter(([, v]) => v),
            ),
            { preserveScroll: true, preserveState: true, replace: true },
        );
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const paged = pages.last > 1 && !(view === 'board' && board);

    // The search runs once typing pauses, back on page 1.
    const [term, setTerm] = useState(filters.q ?? '');
    useEffect(() => {
        if (term.trim() === (filters.q ?? '')) {
            return;
        }
        const t = window.setTimeout(() => go({ q: term.trim() || null }), 300);

        return () => window.clearTimeout(t);
        // go follows the filters, which this only changes once the timer fires.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [term]);

    return (
        <>
            <Head title="Items" />
            <LoggedStep />
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="ocs-eyebrow">Items</p>
                    <h2 className="text-2xl font-semibold">Item vault</h2>
                </div>
                <ItemDialog
                    channels={channels}
                    trigger={
                        <Button className="min-h-11">
                            <Plus /> New item
                        </Button>
                    }
                />
            </div>

            {running && (
                <RunningClock
                    running={running}
                    link={
                        <Link
                            href={itemShow.url(running.item_id)}
                            className="text-ink underline-offset-4 hover:underline"
                        >
                            {running.title}
                        </Link>
                    }
                />
            )}

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="grid flex-1 grid-cols-3 gap-1 bg-surface p-1 sm:flex-none">
                    {SCOPES.map((s) => (
                        <button
                            key={s.label}
                            type="button"
                            aria-pressed={filters.scope === s.key}
                            onClick={() => go({ scope: s.key })}
                            className="min-h-10 px-4 text-sm font-semibold text-muted aria-pressed:bg-primary aria-pressed:text-on-primary"
                        >
                            {s.label}
                        </button>
                    ))}
                </div>
                <div
                    role="group"
                    aria-label="View"
                    className="grid grid-cols-2 gap-1 bg-surface p-1"
                >
                    {(
                        [
                            ['list', 'List', List],
                            ['board', 'Board', Columns3],
                        ] as const
                    ).map(([v, label, Icon]) => (
                        <button
                            key={v}
                            type="button"
                            aria-pressed={view === v}
                            aria-label={`${label} view`}
                            onClick={() => pick(v)}
                            className="flex size-10 items-center justify-center text-muted aria-pressed:bg-surface-hover aria-pressed:text-ink aria-pressed:shadow-lift sm:w-auto sm:gap-2 sm:px-3 sm:text-sm sm:font-semibold"
                        >
                            <Icon className="size-4" />
                            <span className="sr-only sm:not-sr-only">
                                {label}
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="mb-3 flex gap-2">
                <div className="relative min-w-0 flex-1">
                    <Search
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                    />
                    <Input
                        type="search"
                        value={term}
                        onChange={(e) => setTerm(e.target.value)}
                        placeholder="Number or name"
                        aria-label="Search items by number or name"
                        maxLength={100}
                        className="h-11 pl-9"
                    />
                </div>
                <select
                    value={filters.sort ?? 'recent'}
                    onChange={(e) =>
                        go({
                            sort:
                                e.target.value === 'recent'
                                    ? null
                                    : (e.target.value as Sort),
                        })
                    }
                    aria-label="Sort items"
                    className="h-11 w-32 shrink-0 rounded-sm bg-surface-hover px-3 text-base text-ink outline-none focus-visible:bg-surface focus-visible:shadow-lift sm:w-44 md:text-sm"
                >
                    {SORTS.map(([key, label]) => (
                        <option key={key} value={key}>
                            {label}
                        </option>
                    ))}
                </select>
            </div>

            <nav
                aria-label="Status"
                className="mb-4 flex [scrollbar-width:none] gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden"
            >
                <Chip
                    on={filters.status === null}
                    onClick={() => go({ status: null })}
                    label="All"
                    count={total}
                />
                {STATUSES.map((s) => (
                    <Chip
                        key={s.key}
                        on={filters.status === s.key}
                        onClick={() => go({ status: s.key })}
                        label={s.label}
                        count={counts[s.key]}
                        dot={s.dot}
                    />
                ))}
            </nav>

            {paged && (
                <Pager pages={pages} filters={filters} className="mb-3" />
            )}

            {total === 0 && !filters.q ? (
                <p className="bg-surface p-4 text-sm text-muted">
                    No items yet. Add one with New item.
                </p>
            ) : view === 'board' ? (
                <BoardView
                    items={items}
                    board={board}
                    only={filters.status}
                    running={running}
                />
            ) : items.length === 0 ? (
                <p className="bg-surface p-4 text-sm text-muted">
                    {filters.q
                        ? `Nothing matches “${filters.q}”.`
                        : 'Nothing here with this status.'}
                </p>
            ) : (
                <ul className="grid grid-cols-1 gap-2">
                    {items.map((i) => (
                        <li
                            key={i.id}
                            className="flex min-h-16 items-center gap-2 bg-surface py-2 pr-2 pl-4"
                        >
                            <ItemLink item={i} />
                            <ClockButton item={i} running={running} />
                        </li>
                    ))}
                </ul>
            )}

            {paged && (
                <Pager pages={pages} filters={filters} className="mt-4" />
            )}
        </>
    );
}

/** Page numbers around the current one, the first and the last; null is a gap. */
function pageNumbers(current: number, last: number): (number | null)[] {
    const shown = [1, current - 1, current, current + 1, last].filter(
        (n, i, all) => n >= 1 && n <= last && all.indexOf(n) === i,
    );

    return shown
        .sort((a, b) => a - b)
        .flatMap((n, i) => (i > 0 && n - shown[i - 1] > 1 ? [null, n] : [n]));
}

/**
 * Pages of the vault, 8 items a page (the list and the board alike), above and below the items so a page
 * is turned without scrolling. Phones get Previous / Next and "2 / 8"; sm+ the page numbers. Changing the
 * scope or status starts again from page 1.
 */
function Pager({
    pages,
    filters,
    className,
}: {
    pages: Pages;
    filters: Props['filters'];
    className: string;
}) {
    const href = (page: number) =>
        itemsIndex.url({
            query: {
                ...Object.fromEntries(
                    Object.entries(filters).filter(([, v]) => v),
                ),
                ...(page > 1 ? { page } : {}),
            },
        });
    const step =
        'flex min-h-11 min-w-11 items-center justify-center gap-1 bg-surface px-3 text-sm font-semibold text-ink hover:bg-surface-hover';

    return (
        <nav
            aria-label="Pages"
            className={`flex items-center justify-between gap-2 ${className}`}
        >
            <p className="text-sm text-muted">
                <span className="font-mono">
                    {pages.from}–{pages.to}
                </span>{' '}
                of <span className="font-mono">{pages.total}</span>
                <span className="sr-only">
                    {' '}
                    (page {pages.current} of {pages.last})
                </span>
            </p>
            <div className="flex items-center gap-1">
                {pages.current > 1 && (
                    <Link
                        href={href(pages.current - 1)}
                        aria-label="Previous page"
                        className={step}
                    >
                        <ChevronLeft aria-hidden className="size-4" />
                    </Link>
                )}
                <span
                    aria-hidden
                    className="px-2 font-mono text-sm text-muted sm:hidden"
                >
                    {pages.current} / {pages.last}
                </span>
                {pageNumbers(pages.current, pages.last).map((n, i) =>
                    n === null ? (
                        <span
                            key={`gap-${i}`}
                            aria-hidden
                            className="hidden px-1 text-sm text-muted sm:block"
                        >
                            …
                        </span>
                    ) : n === pages.current ? (
                        <span
                            key={n}
                            aria-current="page"
                            className="hidden min-h-11 min-w-11 items-center justify-center bg-primary px-3 font-mono text-sm font-semibold text-on-primary sm:flex"
                        >
                            {n}
                        </span>
                    ) : (
                        <Link
                            key={n}
                            href={href(n)}
                            aria-label={`Page ${n}`}
                            className={`${step} hidden font-mono sm:flex`}
                        >
                            {n}
                        </Link>
                    ),
                )}
                {pages.current < pages.last && (
                    <Link
                        href={href(pages.current + 1)}
                        aria-label="Next page"
                        className={step}
                    >
                        <ChevronRight aria-hidden className="size-4" />
                    </Link>
                )}
            </div>
        </nav>
    );
}

/**
 * The board: a column per status, each with its own pages. Phones swipe between columns (one ~85% wide,
 * snapping), so the page itself never scrolls sideways; lg+ shows all four. One status filtered: its tiles
 * in a grid, paged like the list.
 */
function BoardView({
    items,
    board,
    only,
    running,
}: {
    items: ItemRow[];
    board: Board | null;
    only: Status | null;
    running: Running;
}) {
    if (only || !board) {
        const [col] = boardColumns(items, only);

        return col.items.length === 0 ? (
            <p className="bg-surface p-4 text-sm text-muted">
                Nothing {col.status.label}.
            </p>
        ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {col.items.map((i) => (
                    <Tile key={i.id} item={i} running={running} />
                ))}
            </ul>
        );
    }

    return (
        <div className="-mx-4 flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
            {STATUSES.map((status) => {
                const { items: colItems, pages: colPages } = board[status.key];

                return (
                    <section
                        key={status.key}
                        aria-label={status.label}
                        className="w-[85%] max-w-sm shrink-0 snap-start bg-surface p-2 sm:w-[45%] lg:w-auto lg:max-w-none"
                    >
                        <div className="mb-2 flex min-h-11 items-center gap-2 pl-2">
                            <h3 className="flex items-center gap-2 text-sm font-semibold">
                                <span
                                    aria-hidden="true"
                                    className={`size-2.5 ${status.dot}`}
                                />
                                {status.label}
                            </h3>
                            {colPages.last > 1 ? (
                                <ColumnPager
                                    status={status.key}
                                    pages={colPages}
                                />
                            ) : (
                                <span className="ml-auto pr-2 font-mono text-xs text-muted">
                                    {colPages.total}
                                </span>
                            )}
                        </div>
                        {colItems.length === 0 ? (
                            <p className="px-2 pb-2 text-sm text-muted">
                                None.
                            </p>
                        ) : (
                            <ul className="grid grid-cols-1 gap-2">
                                {colItems.map((i) => (
                                    <Tile
                                        key={i.id}
                                        item={i}
                                        running={running}
                                    />
                                ))}
                            </ul>
                        )}
                    </section>
                );
            })}
        </div>
    );
}

/** A board column's own Previous / Next, in its header, keeping the other columns' pages and the filters. */
function ColumnPager({ status, pages }: { status: Status; pages: Pages }) {
    const { url } = usePage();
    const href = (page: number) => {
        const query = Object.fromEntries(
            new URLSearchParams(url.split('?')[1] ?? ''),
        );
        delete query[`${status}_page`];

        return itemsIndex.url({
            query: {
                ...query,
                ...(page > 1 ? { [`${status}_page`]: page } : {}),
            },
        });
    };
    const step =
        'flex min-h-11 min-w-11 items-center justify-center bg-bg text-ink hover:bg-surface-hover';
    const off =
        'flex min-h-11 min-w-11 items-center justify-center bg-bg text-muted opacity-40';

    return (
        <nav
            aria-label={`${statusOf(status).label} pages`}
            className="ml-auto flex items-center gap-2"
        >
            <p className="text-xs text-muted">
                <span className="font-mono">
                    {pages.from}–{pages.to}
                </span>{' '}
                of <span className="font-mono">{pages.total}</span>
            </p>
            <div className="flex gap-1">
                {pages.current > 1 ? (
                    <Link
                        href={href(pages.current - 1)}
                        only={['board']}
                        preserveScroll
                        preserveState
                        aria-label="Previous page"
                        className={step}
                    >
                        <ChevronLeft aria-hidden className="size-4" />
                    </Link>
                ) : (
                    <span aria-hidden className={off}>
                        <ChevronLeft className="size-4" />
                    </span>
                )}
                {pages.current < pages.last ? (
                    <Link
                        href={href(pages.current + 1)}
                        only={['board']}
                        preserveScroll
                        preserveState
                        aria-label="Next page"
                        className={step}
                    >
                        <ChevronRight aria-hidden className="size-4" />
                    </Link>
                ) : (
                    <span aria-hidden className={off}>
                        <ChevronRight className="size-4" />
                    </span>
                )}
            </div>
        </nav>
    );
}

function Tile({ item, running }: { item: ItemRow; running: Running }) {
    return (
        <li className="flex min-h-16 items-center gap-2 bg-bg py-2 pr-2 pl-3">
            <ItemLink item={item} />
            <ClockButton item={item} running={running} />
        </li>
    );
}

function ItemLink({ item: i }: { item: ItemRow }) {
    return (
        <Link
            href={itemShow.url(i.id)}
            prefetch
            className="min-w-0 flex-1 py-1"
        >
            <p className="truncate font-semibold">
                {i.code && (
                    <span className="mr-2 font-mono text-sm text-muted">
                        {i.code}
                    </span>
                )}
                {i.title}
            </p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                <StatusBadge status={i.status} />
                <span className="font-mono">{hm(i.total_minutes)}</span>
                {i.channel && (
                    <span className="ocs-badge text-ink">
                        {i.channel.label}
                    </span>
                )}
                <span className="text-xs">
                    {i.scope === 'company'
                        ? `Company · ${i.mine ? 'you' : i.owner}`
                        : 'Personal'}
                </span>
            </p>
        </Link>
    );
}

/** Stop the clock if it runs on this item, else start it (not on Done items). */
function ClockButton({
    item: i,
    running,
}: {
    item: ItemRow;
    running: Running;
}) {
    if (running?.item_id === i.id) {
        return (
            <Button
                variant="secondary"
                size="icon"
                className="size-11 bg-surface-hover"
                aria-label={`Stop the clock on ${i.title}`}
                onClick={() =>
                    router.post(
                        ItemTimeController.stop.url(),
                        {},
                        { preserveScroll: true },
                    )
                }
            >
                <Square />
            </Button>
        );
    }

    return i.status === 'done' ? null : (
        <StartTime
            itemId={i.id}
            trigger={
                <Button
                    variant="secondary"
                    size="icon"
                    className="size-11 bg-surface-hover"
                    aria-label={`Start the clock on ${i.title}`}
                >
                    <Play />
                </Button>
            }
        />
    );
}

function Chip({
    on,
    onClick,
    label,
    count,
    dot,
}: {
    on: boolean;
    onClick: () => void;
    label: string;
    count: number;
    dot?: string;
}) {
    return (
        <button
            type="button"
            aria-pressed={on}
            onClick={onClick}
            className="flex min-h-10 shrink-0 items-center gap-2 bg-surface px-3 text-sm font-semibold text-muted hover:bg-surface-hover aria-pressed:bg-surface-hover aria-pressed:text-ink aria-pressed:shadow-lift"
        >
            {dot && <span aria-hidden="true" className={`size-2.5 ${dot}`} />}
            {label}
            <span className="font-mono text-xs">{count}</span>
        </button>
    );
}

Items.layout = {
    breadcrumbs: [{ title: 'Items', href: itemsIndex() }],
};
