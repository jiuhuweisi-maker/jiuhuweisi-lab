import { PukeyMotionCover } from '../covers/PukeyMotionCover';

interface PukeyDesktopPreviewProps {
  playReveal: boolean;
  staticMode?: boolean;
}

export function PukeyDesktopPreview({
  playReveal,
  staticMode = false,
}: PukeyDesktopPreviewProps) {
  return <PukeyMotionCover playReveal={playReveal && !staticMode} />;
}
