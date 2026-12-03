import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

/** What the server shares when Reverb is on (HandleInertiaRequests `realtime`). */
export type Realtime = { key: string; port: number };

let echo: Echo<'reverb'> | null = null;

const xsrf = () =>
    decodeURIComponent(
        document.cookie
            .split('; ')
            .find((c) => c.startsWith('XSRF-TOKEN='))
            ?.slice('XSRF-TOKEN='.length) ?? '',
    );

/**
 * Listen on this person's private channel for App\Events\NoticesChanged and call `onNotice` each time. One
 * WebSocket per tab, to Reverb on the host Luna was opened on. Returns the cleanup.
 */
export function listenForNotices(
    userId: number,
    realtime: Realtime,
    onNotice: () => void,
): () => void {
    echo ??= new Echo({
        broadcaster: 'reverb',
        Pusher,
        key: realtime.key,
        wsHost: window.location.hostname,
        wsPort: realtime.port,
        wssPort: realtime.port,
        forceTLS: window.location.protocol === 'https:',
        enabledTransports: ['ws', 'wss'],
        auth: { headers: { 'X-XSRF-TOKEN': xsrf() } },
    });

    const channel = `App.Models.User.${userId}`;
    echo.private(channel).listen('.notices', onNotice);

    return () => echo?.leave(channel);
}
