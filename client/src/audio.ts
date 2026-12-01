let context: AudioContext | undefined;

export function unlockAudio() {
  const Audio = window.AudioContext;
  if (!Audio) return;
  context ??= new Audio();
  if (context.state === 'suspended') void context.resume().catch(() => {});
}

export function playSound(kind: 'card' | 'bid' | 'deal' | 'end') {
  if (!context || context.state !== 'running') return;
  if (kind === 'bid') {
    const hit = context.createOscillator();
    const volume = context.createGain();
    const now = context.currentTime;
    hit.type = 'triangle';
    hit.frequency.setValueAtTime(145, now);
    hit.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    volume.gain.setValueAtTime(0.22, now);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    hit.connect(volume).connect(context.destination);
    hit.start(now);
    hit.stop(now + 0.26);
    return;
  }
  const notes = { card: [160], deal: [195, 220, 262], end: [262, 330, 392] }[kind];
  const output = context;
  notes.forEach((frequency, index) => {
    const oscillator = output.createOscillator();
    const volume = output.createGain();
    const time = output.currentTime + index * 0.09;
    oscillator.type = kind === 'card' ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(frequency, time);
    volume.gain.setValueAtTime(0.075, time);
    volume.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    oscillator.connect(volume).connect(output.destination);
    oscillator.start(time);
    oscillator.stop(time + 0.15);
  });
}
