let context: AudioContext | undefined;

export function unlockAudio() {
  const Audio = window.AudioContext;
  if (!Audio) return;
  context ??= new Audio();
  if (context.state === 'suspended') void context.resume().catch(() => {});
}

export function playSound(kind: 'card' | 'bid' | 'deal' | 'end') {
  if (!context || context.state !== 'running') return;
  const notes = { card: [160], bid: [330, 495], deal: [195, 220, 262], end: [262, 330, 392] }[kind];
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
