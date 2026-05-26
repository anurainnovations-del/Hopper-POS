/**
 * Notification sound utility using Web Audio API.
 * Generates short synthesised alert tones so no external audio files are needed.
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    }
    return audioCtx;
}

/**
 * Play a short notification beep.
 * @param type  'warning' for low stock (gentle double-beep) or 'critical' for out of stock (urgent triple-beep)
 */
export function playNotificationSound(type: 'warning' | 'critical' = 'warning') {
    try {
        const ctx = getAudioContext();

        if (type === 'critical') {
            // Urgent triple-beep for out-of-stock
            playCriticalBeep(ctx);
        } else {
            // Gentle double-beep for low stock
            playWarningBeep(ctx);
        }
    } catch (err) {
        // Silently fail — audio is a nice-to-have, not a requirement
        console.warn('Could not play notification sound:', err);
    }
}

function playWarningBeep(ctx: AudioContext) {
    const now = ctx.currentTime;

    // Two soft ascending tones
    [0, 0.15].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.value = i === 0 ? 587.33 : 783.99; // D5 → G5

        gain.gain.setValueAtTime(0, now + offset);
        gain.gain.linearRampToValueAtTime(0.15, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.12);
    });
}

function playCriticalBeep(ctx: AudioContext) {
    const now = ctx.currentTime;

    // Three urgent descending tones
    [0, 0.12, 0.24].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.value = [880, 698.46, 587.33][i]; // A5 → F5 → D5

        gain.gain.setValueAtTime(0, now + offset);
        gain.gain.linearRampToValueAtTime(0.2, now + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.1);
    });
}
