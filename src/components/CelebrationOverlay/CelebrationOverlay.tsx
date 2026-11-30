import Feather from '@expo/vector-icons/Feather';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';

import { styles } from './CelebrationOverlay.styles';

export interface CelebrationSpec {
  id: string;
  videoUrl: string;
  taskTitle: string;
  xp: number;
  playerName: string;
  rankUpTitle?: string | null;
}

interface CelebrationOverlayProps {
  celebration: CelebrationSpec | null;
  onClose: () => void;
}

function CelebrationStage({
  celebration,
  onClose,
}: {
  celebration: CelebrationSpec;
  onClose: () => void;
}) {
  const hasEndedRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const player = useVideoPlayer(celebration.videoUrl, (p) => {
    p.loop = false;
    p.muted = false;
    p.play();
  });

  useEffect(() => {
    const startTimer = setTimeout(() => {
      if (!hasEndedRef.current) {
        player.play();
      }
    }, 60);

    return () => {
      clearTimeout(startTimer);
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, [player]);

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay' && !hasEndedRef.current) {
      player.play();
    }
    if (status === 'error') {
      // Fail silently if offline or media URL isn't reachable yet so chore flow never blocks.
      onClose();
    }
  });

  useEventListener(player, 'playToEnd', () => {
    hasEndedRef.current = true;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      onClose();
    }, 450);
  });

  const isRankUp = Boolean(celebration.rankUpTitle);

  return (
    <Pressable
      onPress={onClose}
      style={styles.backdrop}
      accessibilityRole="button"
      accessibilityLabel="Dismiss celebration animation">
      <View style={styles.card}>
        <VideoView
          player={player}
          style={styles.video}
          nativeControls={false}
          playsInline
          contentFit="cover"
        />

        <View style={styles.topOverlay}>
          <View style={[styles.xpPill, isRankUp && styles.xpPillRankUp]}>
            <Text style={[styles.xpPillText, isRankUp && styles.xpPillTextRankUp]}>
              {isRankUp ? `RANK UP! +${celebration.xp} XP` : `+${celebration.xp} XP`}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close celebration">
            <Feather name="x" size={16} color={Colors.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.bottomOverlay}>
          <Text style={styles.taskTitle} numberOfLines={1}>
            {celebration.rankUpTitle ?? celebration.taskTitle}
          </Text>
          <Text style={styles.skipHint}>Tap anywhere to continue</Text>
        </View>
      </View>
    </Pressable>
  );
}

export function CelebrationOverlay({ celebration, onClose }: CelebrationOverlayProps) {
  return (
    <Modal
      visible={Boolean(celebration)}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}>
      {celebration ? (
        <CelebrationStage key={celebration.id} celebration={celebration} onClose={onClose} />
      ) : null}
    </Modal>
  );
}
