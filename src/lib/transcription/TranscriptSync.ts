export const TRANSCRIPT_CHANNEL_NAME = 'keet-transcription';

export interface TranscriptUpdate {
    version: 1;
    type: 'transcript';
    sessionId: string;
    startedAt: number;
    revision: number;
    matureText: string;
    immatureText: string;
    status: 'live' | 'ended';
}

export interface TranscriptReceiverState {
    sessionId: string;
    startedAt: number;
    revision: number;
    matureText: string;
    immatureText: string;
    status: 'live' | 'ended';
}

interface TranscriptRequest {
    version: 1;
    type: 'request-latest';
}

type TranscriptChannelMessage = TranscriptUpdate | TranscriptRequest;

export function reduceTranscriptUpdate(
    state: TranscriptReceiverState | null,
    update: TranscriptUpdate,
): TranscriptReceiverState | null {
    if (update.version !== 1 || update.type !== 'transcript') return state;
    if (!Number.isFinite(update.startedAt) || update.startedAt < 0) return state;
    if (!Number.isInteger(update.revision) || update.revision < 0) return state;
    if (
        state
        && state.sessionId === update.sessionId
        && update.revision <= state.revision
    ) {
        return state;
    }
    if (state && state.sessionId !== update.sessionId && update.startedAt <= state.startedAt) {
        return state;
    }

    return {
        sessionId: update.sessionId,
        startedAt: update.startedAt,
        revision: update.revision,
        matureText: update.matureText,
        immatureText: update.immatureText,
        status: update.status,
    };
}

function createSessionId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export class TranscriptPublisher {
    private channel: BroadcastChannel | null = null;
    private sessionId = '';
    private revision = -1;
    private startedAt = 0;
    private latest: TranscriptUpdate | null = null;

    constructor(channelName = TRANSCRIPT_CHANNEL_NAME) {
        if (typeof BroadcastChannel !== 'undefined') {
            this.channel = new BroadcastChannel(channelName);
            this.channel.addEventListener('message', this.handleMessage);
        }
    }

    beginSession(sessionId = createSessionId()): void {
        this.sessionId = sessionId;
        this.startedAt = Math.max(Date.now(), this.startedAt + 1);
        this.revision = -1;
        this.publish('', '', 'live');
    }

    publish(matureText: string, immatureText: string, status: 'live' | 'ended' = 'live'): void {
        if (!this.sessionId) this.beginSession();
        this.revision++;
        this.latest = {
            version: 1,
            type: 'transcript',
            sessionId: this.sessionId,
            startedAt: this.startedAt,
            revision: this.revision,
            matureText,
            immatureText,
            status,
        };
        this.channel?.postMessage(this.latest);
    }

    end(matureText: string): void {
        this.publish(matureText, '', 'ended');
    }

    close(): void {
        this.channel?.removeEventListener('message', this.handleMessage);
        this.channel?.close();
        this.channel = null;
    }

    private handleMessage = (event: MessageEvent<TranscriptChannelMessage>): void => {
        if (event.data?.version === 1 && event.data.type === 'request-latest' && this.latest) {
            this.channel?.postMessage(this.latest);
        }
    };
}

export class TranscriptReceiver {
    private channel: BroadcastChannel | null = null;
    private state: TranscriptReceiverState | null = null;

    constructor(
        private readonly onUpdate: (state: TranscriptReceiverState) => void,
        channelName = TRANSCRIPT_CHANNEL_NAME,
    ) {
        if (typeof BroadcastChannel !== 'undefined') {
            this.channel = new BroadcastChannel(channelName);
            this.channel.addEventListener('message', this.handleMessage);
            const request: TranscriptRequest = { version: 1, type: 'request-latest' };
            this.channel.postMessage(request);
        }
    }

    getState(): TranscriptReceiverState | null {
        return this.state ? { ...this.state } : null;
    }

    close(): void {
        this.channel?.removeEventListener('message', this.handleMessage);
        this.channel?.close();
        this.channel = null;
    }

    private handleMessage = (event: MessageEvent<TranscriptChannelMessage>): void => {
        const message = event.data;
        if (message?.version !== 1 || message.type !== 'transcript') return;
        const next = reduceTranscriptUpdate(this.state, message);
        if (!next || next === this.state) return;
        this.state = next;
        this.onUpdate({ ...next });
    };
}
