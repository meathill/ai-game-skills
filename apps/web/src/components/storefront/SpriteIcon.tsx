export const SPRITE_ICON_NAMES = [
  'arrow-right',
  'arrow-up-right',
  'book-open-text',
  'check',
  'coins',
  'copy',
  'cpu',
  'cube',
  'download-simple',
  'game-controller',
  'globe',
  'key',
  'lightning',
  'magnifying-glass',
  'music-notes',
  'palette',
  'scales',
  'shield-check',
  'shuffle',
  'sparkle',
  'terminal-window',
] as const;

export type SpriteIconName = (typeof SPRITE_ICON_NAMES)[number];

interface SpriteIconProps {
  name: SpriteIconName;
  size?: number;
  className?: string;
}

export function SpriteIcon({ name, size = 16, className }: SpriteIconProps) {
  return (
    <svg width={size} height={size} fill="currentColor" aria-hidden="true" className={className}>
      <use href={`/icons.svg#${name}`} />
    </svg>
  );
}
