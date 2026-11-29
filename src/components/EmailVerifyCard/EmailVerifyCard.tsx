import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton/PrimaryButton';
import { Colors } from '@/constants/theme';
import { useToast } from '@/context/ToastContext';

import { styles } from './EmailVerifyCard.styles';

interface EmailVerifyCardProps {
  email: string;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<{ sent?: boolean; skipped?: boolean; alreadyVerified?: boolean }>;
}

export function EmailVerifyCard({ email, onVerify, onResend }: EmailVerifyCardProps) {
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState<'verify' | 'resend' | null>(null);
  const { showSuccess, showError } = useToast();

  const handleVerify = async () => {
    const clean = code.trim();
    if (!/^\d{6}$/.test(clean)) {
      showError('Enter the 6-digit verification code from your email.');
      return;
    }
    setSubmitting('verify');
    try {
      await onVerify(clean);
      setCode('');
      showSuccess('Email verified!');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleResend = async () => {
    setSubmitting('resend');
    try {
      const result = await onResend();
      if (result.alreadyVerified) {
        showSuccess('Your email is already verified!');
      } else if (result.skipped) {
        showSuccess('Dev mode: verification code logged to server console.');
      } else {
        showSuccess(`Fresh 6-digit code sent to ${email}!`);
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not resend code.');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Feather name="mail" size={18} color={Colors.brandOrange} />
        <Text style={styles.title}>Verify Your Email</Text>
      </View>
      <Text style={styles.desc}>
        Enter the 6-digit code we sent to <Text style={styles.emailHighlight}>{email}</Text> so you
        can recover your password and receive Fort updates.
      </Text>
      <TextInput
        value={code}
        onChangeText={(value) => setCode(value.replace(/[^0-9]/g, '').slice(0, 6))}
        placeholder="000000"
        placeholderTextColor={Colors.textMuted}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        returnKeyType="done"
        onSubmitEditing={() => {
          if (code.length === 6 && submitting === null) {
            void handleVerify();
          }
        }}
        style={styles.codeInput}
      />
      <View style={styles.actionsRow}>
        <PrimaryButton
          label={submitting === 'resend' ? 'Sending...' : 'Resend Code'}
          variant="secondary"
          disabled={submitting !== null}
          onPress={() => {
            void handleResend();
          }}
        />
        <PrimaryButton
          label={submitting === 'verify' ? 'Verifying...' : 'Verify'}
          variant="primary"
          disabled={submitting !== null || code.length < 6}
          onPress={() => {
            void handleVerify();
          }}
        />
      </View>
    </View>
  );
}
