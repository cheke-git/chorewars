import { Image } from 'react-native';

import { styles } from './BrandLogo.styles';

const fullLogoSource = require('@/assets/images/ct-logo-full.png');
const compactLogoSource = require('@/assets/images/ct-logo-compact.png');

export type BrandLogoVariant = 'full' | 'compact';
export type BrandLogoSize = 'sm' | 'md' | 'lg';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  size?: BrandLogoSize;
}

export function BrandLogo({ variant = 'full', size = 'md' }: BrandLogoProps) {
  const source = variant === 'compact' ? compactLogoSource : fullLogoSource;
  const sizeStyle =
    variant === 'compact'
      ? size === 'sm'
        ? styles.compactSm
        : size === 'lg'
          ? styles.compactLg
          : styles.compactMd
      : size === 'sm'
        ? styles.fullSm
        : size === 'lg'
          ? styles.fullLg
          : styles.fullMd;

  return (
    <Image
      source={source}
      style={[styles.base, sizeStyle]}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Chore Troopers logo"
    />
  );
}
