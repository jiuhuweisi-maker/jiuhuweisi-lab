import { StockSimMotionCover } from '../covers/StockSimMotionCover';

interface StockSimPreviewProps {
  playReveal: boolean;
  staticMode?: boolean;
}

export function StockSimPreview({
  playReveal,
  staticMode = false,
}: StockSimPreviewProps) {
  return <StockSimMotionCover playReveal={playReveal && !staticMode} />;
}
