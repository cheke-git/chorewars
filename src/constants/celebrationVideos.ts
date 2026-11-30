import { normalizeAvatarKey, type CharacterArchetypeKey } from './characterArt';

const DEFAULT_MEDIA_BASE_URL = 'https://media.choretroopers.com';

export function getMediaBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_MEDIA_BASE_URL?.trim();
  return (configured || DEFAULT_MEDIA_BASE_URL).replace(/\/+$/, '');
}

type TierKey = 1 | 2 | 3;

const CELEBRATION_CLIPS: Record<CharacterArchetypeKey, Record<TierKey, readonly string[]>> = {
  'kid-female': {
    1: [
      'kid-female-t1-spin_moonwalk.mp4',
      'kid-female-t1-we_can_do_it.mp4',
      'kid-female-t1-wipe_sweat.mp4',
    ],
    2: ['kid-female-t2-fist_pump_yes.mp4'],
    3: ['kid-female-t3-theater_bow.mp4'],
  },
  'kid-male': {
    1: [
      'kid-male-t1-fist_up_jump.mp4',
      'kid-male-t1-spin_dab.mp4',
      'kid-male-t1-wipe_sweat.mp4',
    ],
    2: ['kid-male-t2-jumping_high_five.mp4'],
    3: ['kid-male-t3-crowd_point.mp4'],
  },
  'parent-female': {
    1: [
      'parent-female-t1-pom_pom_cheer.mp4',
      'parent-female-t1-snoop_dance_rap.mp4',
      'parent-female-t1-wipe_sweat.mp4',
    ],
    2: ['parent-female-t2-heart_hands_zoom.mp4'],
    3: ['parent-female-t3-recliner_spa_thumbs_up.mp4'],
  },
  'parent-male': {
    1: [
      'parent-male-t1-fist_pull_down.mp4',
      'parent-male-t1-knees_sky_point.mp4',
      'parent-male-t1-wipe_sweat.mp4',
    ],
    2: ['parent-male-t2-buddy_christ_point.mp4'],
    3: ['parent-male-t3-couch_coffee_toast.mp4'],
  },
};

/**
 * Picks a task-completion celebration video strictly for the player's current
 * equipped art tier (avoiding repeating the exact same clip twice in a row when
 * a tier has multiple clips). Served from Cloudflare R2.
 */
export function pickCelebrationVideoUrl(
  avatarKey: string | null | undefined,
  equippedTier: number,
  lastUrl?: string | null
): string | null {
  const archetype = normalizeAvatarKey(avatarKey ?? 'parent-male');
  const clampedTier = Math.max(1, Math.min(3, Math.floor(equippedTier || 1))) as TierKey;
  const filenames = CELEBRATION_CLIPS[archetype]?.[clampedTier];
  if (!filenames || filenames.length === 0) {
    return null;
  }

  const baseUrl = getMediaBaseUrl();
  const urls = filenames.map((file) => `${baseUrl}/videos/celebrations/${file}`);
  if (urls.length === 1) {
    return urls[0];
  }

  const pool = lastUrl ? urls.filter((u) => u !== lastUrl) : urls;
  const candidates = pool.length > 0 ? pool : urls;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
