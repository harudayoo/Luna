import { router, useForm } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    FileText,
    Image as ImageIcon,
    Link2,
    Music,
    Paperclip,
    Plus,
    Trash2,
    Video,
} from 'lucide-react';
import { useRef, useState } from 'react';
import ItemAttachmentController from '@/actions/App/Http/Controllers/ItemAttachmentController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

export type Attachment = {
    id: number;
    type: 'image' | 'video' | 'audio' | 'doc' | 'link';
    name: string;
    url: string;
    size: number | null;
    who: string;
    can_remove: boolean;
};

/** Same list and cap as ItemAttachment::MIMES / MAX_KB; the server checks again. */
const ACCEPT =
    '.jpg,.jpeg,.png,.gif,.webp,.mp4,.webm,.mov,.mp3,.m4a,.wav,.ogg,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip';
const MAX_BYTES = 25 * 1024 * 1024;

const ICONS: Record<Attachment['type'], LucideIcon> = {
    image: ImageIcon,
    video: Video,
    audio: Music,
    doc: FileText,
    link: Link2,
};

const sizeOf = (b: number) =>
    b < 1024 * 1024
        ? `${Math.max(1, Math.round(b / 1024))} KB`
        : `${(b / 1024 / 1024).toFixed(1)} MB`;

/**
 * An item's references: screenshots and photos, screen recordings and voice notes (played right here),
 * documents and links (a Google Doc, a board). Anyone who sees the item adds them; whoever added one, or
 * the item's editor, removes it.
 */
export function ItemAttachments({
    itemId,
    attachments,
}: {
    itemId: number;
    attachments: Attachment[];
}) {
    const input = useRef<HTMLInputElement>(null);
    const [progress, setProgress] = useState<number | null>(null);
    const [error, setError] = useState<string>();

    const upload = (file: File | undefined) => {
        if (!file) {
            return;
        }

        if (file.size > MAX_BYTES) {
            setError(
                'Files can be up to 25 MB. For a longer video, add a link to it instead.',
            );

            return;
        }

        setError(undefined);
        router.post(
            ItemAttachmentController.store.url(itemId),
            { kind: 'file', file },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setProgress(0),
                onProgress: (e) => setProgress(e?.percentage ?? 0),
                onError: (errors) => setError(errors.file ?? errors.kind),
                onFinish: () => {
                    setProgress(null);

                    if (input.current) {
                        input.current.value = '';
                    }
                },
            },
        );
    };

    return (
        <section aria-labelledby="attachments-title" className="mb-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 id="attachments-title" className="ocs-eyebrow mb-0">
                    Files and links
                </h3>
                <div className="grid grid-cols-2 gap-2">
                    <input
                        ref={input}
                        type="file"
                        accept={ACCEPT}
                        className="sr-only"
                        id={`item-${itemId}-file`}
                        tabIndex={-1}
                        onChange={(e) => upload(e.target.files?.[0])}
                    />
                    <Button
                        variant="secondary"
                        className="min-h-11"
                        disabled={progress !== null}
                        onClick={() => input.current?.click()}
                    >
                        {progress !== null ? <Spinner /> : <Paperclip />}
                        {progress !== null ? `${progress}%` : 'Add file'}
                    </Button>
                    <LinkDialog itemId={itemId} />
                </div>
            </div>
            <InputError message={error} className="mb-3" />

            {attachments.length === 0 ? (
                <p className="bg-surface p-4 text-sm text-muted">
                    No files or links yet. Add screenshots, recordings, voice
                    notes, documents or a link to a Google Doc.
                </p>
            ) : (
                <ul className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-3">
                    {attachments.map((a) => (
                        <AttachmentCard key={a.id} a={a} />
                    ))}
                </ul>
            )}
        </section>
    );
}

function AttachmentCard({ a }: { a: Attachment }) {
    const Icon = ICONS[a.type];
    const detail =
        a.type === 'link'
            ? `${hostOf(a.url)} · ${a.who}`
            : `${a.size ? `${sizeOf(a.size)} · ` : ''}${a.who}`;

    return (
        <li className="flex min-w-0 flex-col bg-surface">
            {a.type === 'image' && (
                <a href={a.url} target="_blank" rel="noopener noreferrer">
                    <img
                        src={a.url}
                        alt={a.name}
                        loading="lazy"
                        className="aspect-video w-full bg-surface-hover object-cover"
                    />
                </a>
            )}
            {a.type === 'video' && (
                <video
                    src={a.url}
                    controls
                    preload="metadata"
                    className="aspect-video w-full bg-black"
                />
            )}
            {a.type === 'audio' && (
                <audio
                    src={a.url}
                    controls
                    preload="metadata"
                    className="w-full px-2 pt-2"
                />
            )}
            <div className="flex min-h-16 items-center gap-3 py-2 pr-2 pl-4">
                <Icon aria-hidden className="size-5 shrink-0 text-muted" />
                <a
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 flex-1 py-1"
                >
                    <span className="block truncate font-semibold">
                        {a.name}
                    </span>
                    <span className="block truncate text-xs text-muted">
                        {detail}
                    </span>
                    <span className="sr-only">(opens in a new tab)</span>
                </a>
                {a.can_remove && <RemoveDialog a={a} />}
            </div>
        </li>
    );
}

function LinkDialog({ itemId }: { itemId: number }) {
    const [open, setOpen] = useState(false);
    const form = useForm({ kind: 'link', url: '', name: '' });
    const id = (f: string) => `item-${itemId}-link-${f}`;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.submit(ItemAttachmentController.store(itemId), {
            preserveScroll: true,
            onSuccess: () => {
                setOpen(false);
                form.reset();
            },
        });
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(o) => {
                setOpen(o);
                form.clearErrors();
            }}
        >
            <DialogTrigger asChild>
                <Button variant="secondary" className="min-h-11">
                    <Plus /> Add link
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogTitle>Add a link</DialogTitle>
                <DialogDescription>
                    A Google Doc, a board, a video: anything this item refers
                    to. Everyone who sees the item sees it.
                </DialogDescription>
                <form onSubmit={submit} className="grid gap-4">
                    <div className="grid gap-2">
                        <Label htmlFor={id('url')}>Link</Label>
                        <Input
                            id={id('url')}
                            type="url"
                            inputMode="url"
                            required
                            autoFocus
                            autoComplete="off"
                            placeholder="https://docs.google.com/…"
                            value={form.data.url}
                            onChange={(e) =>
                                form.setData('url', e.target.value)
                            }
                        />
                        <InputError message={form.errors.url} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor={id('name')}>Name (optional)</Label>
                        <Input
                            id={id('name')}
                            maxLength={160}
                            autoComplete="off"
                            placeholder="Spec, Figma, QA sheet…"
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                        />
                        <InputError message={form.errors.name} />
                    </div>
                    <Button className="min-h-11" disabled={form.processing}>
                        {form.processing && <Spinner />}
                        Add link
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function RemoveDialog({ a }: { a: Attachment }) {
    const [open, setOpen] = useState(false);
    const [removing, setRemoving] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    variant="secondary"
                    size="icon"
                    className="size-11 bg-surface-hover"
                    aria-label={`Remove ${a.name}`}
                >
                    <Trash2 />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogTitle>Remove {a.name}?</DialogTitle>
                <DialogDescription>
                    {a.type === 'link'
                        ? 'The link comes off this item. The page itself isn’t touched.'
                        : 'The file is deleted from Luna for everyone.'}
                </DialogDescription>
                <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" onClick={() => setOpen(false)}>
                        Keep it
                    </Button>
                    <Button
                        variant="destructive"
                        disabled={removing}
                        onClick={() =>
                            router.delete(
                                ItemAttachmentController.destroy.url(a.id),
                                {
                                    preserveScroll: true,
                                    onStart: () => setRemoving(true),
                                    onFinish: () => setRemoving(false),
                                    onSuccess: () => setOpen(false),
                                },
                            )
                        }
                    >
                        {removing && <Spinner />}
                        Remove
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function hostOf(url: string): string {
    try {
        return new URL(url).host;
    } catch {
        return url;
    }
}
