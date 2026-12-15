import { useCallback, useEffect, useRef, useState } from 'react';

export interface RecordedVoiceAudio {
    /** Normalized base MIME type without codec suffix, e.g. "audio/webm". */
    mimeType: string;
    /** Base64-encoded audio payload (no `data:` prefix). */
    data: string;
}

// Ordered by preference; first supported type wins.
const MIME_TYPE_CANDIDATES = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/aac',
];

const FALLBACK_MIME_TYPE = 'audio/webm';
const MAX_RECORDING_MS = 60_000;
const MIN_RECORDING_MS = 600;
const MIN_AUDIO_BYTES = 300;

const pickMimeType = (): string | undefined => {
    if (typeof MediaRecorder === 'undefined') return undefined;
    if (typeof MediaRecorder.isTypeSupported !== 'function') return undefined;
    return MIME_TYPE_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type));
};

const normalizeMimeType = (mimeType: string): string => {
    const base = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
    return base.startsWith('audio/') ? base : FALLBACK_MIME_TYPE;
};

const blobToBase64 = (blob: Blob): Promise<string | null> =>
    new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result;
            if (typeof result !== 'string') {
                resolve(null);
                return;
            }
            const commaIndex = result.indexOf(',');
            resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : null);
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
    });

const isRecordingSupported = (): boolean =>
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia;

interface UseVoiceRecordingResult {
    isSupported: boolean;
    isRecording: boolean;
    recordingSeconds: number;
    startRecording: () => Promise<void>;
    /** Stops recording and resolves with the audio, or null if it was too short/empty. */
    stopRecording: () => Promise<RecordedVoiceAudio | null>;
    /** Stops recording and discards the audio. */
    cancelRecording: () => void;
}

export const useVoiceRecording = (): UseVoiceRecordingResult => {
    const [isSupported] = useState<boolean>(isRecordingSupported);
    const [isRecording, setIsRecording] = useState(false);
    const [recordingSeconds, setRecordingSeconds] = useState(0);

    const recorderRef = useRef<MediaRecorder | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const startedAtRef = useRef(0);
    const stopResolverRef = useRef<((audio: RecordedVoiceAudio | null) => void) | null>(null);
    const discardRef = useRef(false);
    // Ref indirection so the auto-stop interval can call the latest stopRecording.
    const stopRecordingRef = useRef<() => Promise<RecordedVoiceAudio | null>>(() => Promise.resolve(null));

    const cleanupResources = useCallback(() => {
        if (timerRef.current !== null) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        chunksRef.current = [];
        setIsRecording(false);
        setRecordingSeconds(0);
    }, []);

    const handleRecorderStop = useCallback(() => {
        const recorder = recorderRef.current;
        const mimeType = recorder?.mimeType ?? '';
        const chunks = chunksRef.current;
        const durationMs = Date.now() - startedAtRef.current;
        const resolver = stopResolverRef.current;

        stopResolverRef.current = null;
        cleanupResources();

        if (!resolver || discardRef.current) {
            discardRef.current = false;
            return;
        }

        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < MIN_AUDIO_BYTES || durationMs < MIN_RECORDING_MS) {
            resolver(null);
            return;
        }

        const baseMimeType = normalizeMimeType(mimeType || blob.type);
        blobToBase64(blob)
            .then((data) => resolver(data ? { mimeType: baseMimeType, data } : null))
            .catch(() => resolver(null));
    }, [cleanupResources]);

    const startRecording = useCallback(async () => {
        if (recorderRef.current !== null || streamRef.current !== null) return;
        if (!isSupported) {
            throw new Error('Voice recording is not supported in this browser.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

        const mimeType = pickMimeType();
        let recorder: MediaRecorder;
        try {
            recorder = mimeType
                ? new MediaRecorder(stream, { mimeType })
                : new MediaRecorder(stream);
        } catch (error) {
            stream.getTracks().forEach((track) => track.stop());
            throw error;
        }

        chunksRef.current = [];
        discardRef.current = false;
        startedAtRef.current = Date.now();

        recorder.ondataavailable = (event: BlobEvent) => {
            if (event.data.size > 0) {
                chunksRef.current.push(event.data);
            }
        };
        recorder.onstop = handleRecorderStop;

        streamRef.current = stream;
        recorderRef.current = recorder;

        try {
            recorder.start();
        } catch (error) {
            cleanupResources();
            throw error;
        }

        setIsRecording(true);
        setRecordingSeconds(0);
        timerRef.current = setInterval(() => {
            const seconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
            setRecordingSeconds(seconds);
            if (seconds * 1000 >= MAX_RECORDING_MS) {
                void stopRecordingRef.current?.();
            }
        }, 500);
    }, [isSupported, handleRecorderStop, cleanupResources]);

    const stopRecording = useCallback((): Promise<RecordedVoiceAudio | null> => {
        const recorder = recorderRef.current;
        if (!recorder) return Promise.resolve(null);
        if (recorder.state === 'inactive') {
            handleRecorderStop();
            return Promise.resolve(null);
        }
        return new Promise<RecordedVoiceAudio | null>((resolve) => {
            stopResolverRef.current = resolve;
            try {
                recorder.stop();
            } catch {
                stopResolverRef.current = null;
                cleanupResources();
                resolve(null);
            }
        });
    }, [handleRecorderStop, cleanupResources]);

    stopRecordingRef.current = stopRecording;

    const cancelRecording = useCallback(() => {
        discardRef.current = true;
        stopResolverRef.current = null;
        const recorder = recorderRef.current;
        if (recorder && recorder.state !== 'inactive') {
            try {
                recorder.stop();
            } catch {
                cleanupResources();
            }
        } else {
            cleanupResources();
        }
    }, [cleanupResources]);

    // ======== CLEANUP ON UNMOUNT ========
    useEffect(() => {
        return () => {
            discardRef.current = true;
            stopResolverRef.current?.(null);
            stopResolverRef.current = null;
            const recorder = recorderRef.current;
            if (recorder && recorder.state !== 'inactive') {
                try {
                    recorder.stop();
                } catch {
                    // ignore - recorder may already be stopped
                }
            }
            cleanupResources();
        };
    }, [cleanupResources]);

    return { isSupported, isRecording, recordingSeconds, startRecording, stopRecording, cancelRecording };
};

export default useVoiceRecording;
