import { StyleSheet } from 'react-native';

import { Colors, Radius, Spacing, Typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 26, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    aspectRatio: 9 / 16,
    maxHeight: '78%',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: '#000020',
    borderWidth: 2,
    borderColor: Colors.brandOrange,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  topOverlay: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  xpPill: {
    backgroundColor: Colors.brandOrange,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  xpPillRankUp: {
    backgroundColor: '#F59E0B',
  },
  xpPillText: {
    color: Colors.textPrimary,
    fontSize: Typography.label,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  xpPillTextRankUp: {
    color: '#1E1B4B',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(0, 0, 35, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 35, 0.76)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  taskTitle: {
    color: Colors.textPrimary,
    fontSize: Typography.body,
    fontWeight: '800',
    textAlign: 'center',
  },
  skipHint: {
    color: Colors.textSecondary,
    fontSize: Typography.caption,
    fontWeight: '600',
  },
});
