import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton/PrimaryButton';
import { Colors } from '@/constants/theme';
import type { DeleteAccountFeedback, ExitSurveyReason } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';

import { styles } from './DeleteAccountCard.styles';

const SURVEY_OPTIONS: { key: ExitSurveyReason; label: string }[] = [
  { key: 'poor_engagement', label: 'Poor engagement' },
  { key: 'confusing_or_issues', label: 'Confusing usage or too many issues' },
  { key: 'other', label: 'Other' },
];

interface DeleteAccountCardProps {
  disabled?: boolean;
  compactTrigger?: boolean;
  onDelete: (password: string, feedback?: DeleteAccountFeedback) => Promise<void>;
}

export function DeleteAccountCard({
  disabled = false,
  compactTrigger = false,
  onDelete,
}: DeleteAccountCardProps) {
  const { showSuccess, showError } = useToast();
  const [open, setOpen] = useState(false);
  const [selectedReasons, setSelectedReasons] = useState<ExitSurveyReason[]>([]);
  const [comments, setComments] = useState('');
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const toggleReason = (key: ExitSurveyReason) => {
    setSelectedReasons((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const resetAndClose = () => {
    setOpen(false);
    setSelectedReasons([]);
    setComments('');
    setPassword('');
  };

  const handleConfirmDelete = async () => {
    if (!password.trim()) {
      showError('Enter your password to confirm account deletion.');
      return;
    }
    setDeleting(true);
    try {
      await onDelete(password, {
        reasons: selectedReasons,
        comments: comments.trim() || undefined,
      });
      showSuccess('Your account has been permanently deleted.');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setDeleting(false);
    }
  };

  if (!open) {
    if (compactTrigger) {
      return (
        <Pressable
          disabled={disabled}
          onPress={() => setOpen(true)}
          style={styles.compactTriggerBtn}
          accessibilityRole="button">
          <Text style={styles.compactTriggerText}>Delete account</Text>
        </Pressable>
      );
    }

    return (
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <Feather name="alert-triangle" size={17} color={Colors.error} />
          <Text style={styles.cardTitle}>Delete Account</Text>
        </View>
        <Text style={styles.helperText}>
          Permanently remove your account, XP, and supervised profiles from Chore Troopers.
        </Text>
        <Pressable
          disabled={disabled}
          onPress={() => setOpen(true)}
          style={styles.triggerBtn}
          accessibilityRole="button">
          <Feather name="trash-2" size={15} color={Colors.error} />
          <Text style={styles.triggerText}>Delete My Account</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <Feather name="alert-triangle" size={17} color={Colors.error} />
        <Text style={styles.cardTitle}>Delete Account</Text>
      </View>

      <Text style={styles.sorryTitle}>We&apos;re sorry to see you leave</Text>

      <View style={styles.surveyBox}>
        <Text style={styles.surveyPrompt}>
          Can you help us improve? What were we doing wrong? (Optional)
        </Text>
        <View style={styles.checkList}>
          {SURVEY_OPTIONS.map((opt) => {
            const checked = selectedReasons.includes(opt.key);
            return (
              <Pressable
                key={opt.key}
                disabled={deleting}
                onPress={() => toggleReason(opt.key)}
                style={[styles.checkRow, checked && styles.checkRowActive]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}>
                <Feather
                  name={checked ? 'check-square' : 'square'}
                  size={18}
                  color={checked ? Colors.brandOrange : Colors.textMuted}
                />
                <Text style={[styles.checkLabel, checked && styles.checkLabelActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Additional comments (optional)</Text>
        <TextInput
          value={comments}
          onChangeText={setComments}
          placeholder="Tell us what would make Chore Troopers better for your family..."
          placeholderTextColor={Colors.textMuted}
          multiline
          maxLength={600}
          editable={!deleting}
          style={styles.commentsInput}
        />
      </View>

      <Text style={styles.warningText}>
        This cannot be undone. Your profile, Career XP, supervised kids, and any solo Forts will be
        permanently deleted. Shared Forts with other adult accounts will stay active for them.
      </Text>

      <Text style={styles.label}>Confirm with your password</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Enter your password"
        placeholderTextColor={Colors.textMuted}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        editable={!deleting}
        style={styles.input}
      />

      <View style={styles.actionsRow}>
        <PrimaryButton
          label="Cancel"
          variant="secondary"
          disabled={deleting}
          onPress={resetAndClose}
        />
        <Pressable
          disabled={deleting || !password.trim()}
          onPress={() => {
            void handleConfirmDelete();
          }}
          style={[
            styles.deleteConfirmBtn,
            (deleting || !password.trim()) && styles.deleteConfirmBtnDisabled,
          ]}
          accessibilityRole="button">
          <Text style={styles.deleteConfirmBtnText}>
            {deleting ? 'Deleting...' : 'Delete Forever'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
