import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Zap } from 'lucide-react';
import { stakeNames } from '../../shared/protocol.js';
import type { Bid } from '../../shared/protocol.js';
import { playSound } from './audio.js';
import './bid-impact.css';

const duration = 1500;

export function useBidImpact(bid: Bid | null, muted: boolean) {
  const seen = useRef(sessionStorage.getItem('besties-last-bid'));
  const [impact, setImpact] = useState<Bid | null>(null);

  useEffect(() => {
    if (!bid?.id || seen.current === bid.id) return;
    seen.current = bid.id;
    sessionStorage.setItem('besties-last-bid', bid.id);
    if (bid.ageMs >= duration) return;
    setImpact(bid);
    if (!muted) playSound('bid');
  }, [bid, muted]);

  useEffect(() => {
    if (!impact) return;
    const timer = window.setTimeout(() => setImpact(null), duration - impact.ageMs);
    return () => window.clearTimeout(timer);
  }, [impact]);

  return impact;
}

export function BidImpact({ bid, player }: { bid: Bid; player: string }) {
  return <div className={`bid-impact bid-impact-${bid.value}`} style={{
    '--impact-offset': `-${bid.ageMs}ms`,
  } as CSSProperties} aria-hidden="true">
    <div className="impact-burst">
      {bid.value >= 9 && <div className="impact-bolts"><Zap /><Zap /><Zap /></div>}
      {bid.value === 12 && Array.from({ length: 16 }, (_, index) =>
        <i key={index} className="impact-particle" style={{ '--particle-angle': `${index * 22.5}deg` } as CSSProperties} />)}
      <strong>{stakeNames[bid.value]}!</strong>
      <span>{player}</span>
    </div>
  </div>;
}
