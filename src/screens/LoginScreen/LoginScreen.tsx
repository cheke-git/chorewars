import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import { FortBackground } from '@/components/FortBackground/FortBackground';
import { PrimaryButton } from '@/components/PrimaryButton/PrimaryButton';
import { Colors } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { buildApiUrl } from '@/lib/api';

import { styles } from './LoginScreen.styles';

type ApiStatus =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ok'; message: string }
  | { state: 'error'; message: string };

type AuthMode = 'auth' | 'forgot-request' | 'forgot-confirm';

export function LoginScreen() {
  const { login, register, requestPasswordReset, resetPassword } = useApp();
  const { showSuccess, showError } = useToast();

  const [mode, setMode] = useState<AuthMode>('auth');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState<
    'login' | 'register' | 'request-reset' | 'confirm-reset' | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [apiStatus, setApiStatus] = useState<ApiStatus>({ state: 'idle' });

  const handleAuthAction = async (action: 'login' | 'register') => {
    if (!email.trim() || !password.trim()) {
      setError('Enter an email and password to continue.');
      return;
    }

    setSubmitting(action);
    setError(null);
    try {
      if (action === 'login') {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), password);
        showSuccess('Account created! Check your email for your 6-digit verification code.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleSendResetCode = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Enter your Commander email address.');
      return;
    }

    setSubmitting('request-reset');
    setError(null);
    try {
      await requestPasswordReset(cleanEmail);
      setMode('forgot-confirm');
      showSuccess('If an account matches that email, a 6-digit reset code is on its way.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send reset code.';
      setError(msg);
      showError(msg);
    } finally {
      setSubmitting(null);
    }
  };

  const handleConfirmReset = async () => {
    const cleanEmail = email.trim();
    const cleanCode = resetCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Enter the 6-digit reset code from your email.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setSubmitting('confirm-reset');
    setError(null);
    try {
      await resetPassword(cleanEmail, cleanCode, newPassword);
      showSuccess('Password updated! Welcome back.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setSubmitting(null);
    }
  };

  const checkApiHealth = async () => {
    setApiStatus({ state: 'loading' });
    try {
      const response = await fetch(buildApiUrl('/api/health'));
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as { status?: string; timestamp?: string };
      setApiStatus({
        state: 'ok',
        message: `API ${data.status ?? 'ok'} (${data.timestamp ?? 'reachable'})`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach /api/health';
      setApiStatus({ state: 'error', message });
    }
  };

  return (
    <FortBackground>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.card}>
            <View style={styles.header}>
              <BrandLogo />
              <Text style={styles.tagline}>Claim chores. Earn XP. Win the Fort.</Text>
            </View>

            {mode === 'auth' ? (
              <View style={styles.form}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Commander Email</Text>
                  <TextInput
                    value={email}
                    onChangeText={(value) => {
                      setEmail(value);
                      setError(null);
                    }}
                    placeholder="you@example.com"
                    placeholderTextColor={Colors.textMuted}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    style={styles.input}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Password</Text>
                  <TextInput
                    value={password}
                    onChangeText={(value) => {
                      setPassword(value);
                      setError(null);
                    }}
                    placeholder="At least 6 characters"
                    placeholderTextColor={Colors.textMuted}
                    secureTextEntry
                    autoComplete="password"
                    textContentType="password"
                    style={styles.input}
                  />
                  <Pressable
                    onPress={() => {
                      setError(null);
                      setResetCode('');
                      setNewPassword('');
                      setMode('forgot-request');
                    }}
                    style={styles.forgotLinkBtn}
                    hitSlop={6}
                    accessibilityRole="button">
                    <Text style={styles.forgotLinkText}>Forgot password?</Text>
                  </Pressable>
                </View>

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                <View style={styles.actionsRow}>
                  <PrimaryButton
                    label={submitting === 'register' ? 'Creating...' : 'Register'}
                    variant="secondary"
                    disabled={submitting !== null}
                    onPress={() => handleAuthAction('register')}
                  />
                  <PrimaryButton
                    label={submitting === 'login' ? 'Signing in...' : 'Login'}
                    variant="primary"
                    disabled={submitting !== null}
                    onPress={() => handleAuthAction('login')}
                  />
                </View>
              </View>
            ) : mode === 'forgot-request' ? (
              <View style={styles.form}>
                <View style={styles.resetHeader}>
                  <Text style={styles.resetTitle}>Reset Password</Text>
                  <Text style={styles.resetDesc}>
                    Enter your Commander email and we&apos;ll send you a 6-digit reset code.
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Commander Email</Text>
                  <TextInput
                    value={email}
                    onChangeText={(value) => {
                      setEmail(value);
                      setError(null);
                    }}
                    placeholder="you@example.com"
                    placeholderTextColor={Colors.textMuted}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    style={styles.input}
                  />
                </View>

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                <View style={styles.actionsRow}>
                  <PrimaryButton
                    label="Back"
                    variant="secondary"
                    disabled={submitting !== null}
                    onPress={() => {
                      setError(null);
                      setMode('auth');
                    }}
                  />
                  <PrimaryButton
                    label={submitting === 'request-reset' ? 'Sending...' : 'Send Code'}
                    variant="primary"
                    disabled={submitting !== null}
                    onPress={() => {
                      void handleSendResetCode();
                    }}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.form}>
                <View style={styles.resetHeader}>
                  <Text style={styles.resetTitle}>Enter Reset Code</Text>
                  <Text style={styles.resetDesc}>
                    Check {email.trim()} for your 6-digit code and choose a new password.
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>6-Digit Code</Text>
                  <TextInput
                    value={resetCode}
                    onChangeText={(value) => {
                      setResetCode(value.replace(/[^0-9]/g, '').slice(0, 6));
                      setError(null);
                    }}
                    placeholder="000000"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    style={styles.codeInput}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>New Password</Text>
                  <TextInput
                    value={newPassword}
                    onChangeText={(value) => {
                      setNewPassword(value);
                      setError(null);
                    }}
                    placeholder="At least 6 characters"
                    placeholderTextColor={Colors.textMuted}
                    secureTextEntry
                    autoComplete="new-password"
                    textContentType="newPassword"
                    style={styles.input}
                  />
                </View>

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                <View style={styles.actionsRow}>
                  <PrimaryButton
                    label="Back"
                    variant="secondary"
                    disabled={submitting !== null}
                    onPress={() => {
                      setError(null);
                      setMode('forgot-request');
                    }}
                  />
                  <PrimaryButton
                    label={submitting === 'confirm-reset' ? 'Updating...' : 'Reset & Sign In'}
                    variant="primary"
                    disabled={submitting !== null}
                    onPress={() => {
                      void handleConfirmReset();
                    }}
                  />
                </View>

                <Pressable
                  disabled={submitting !== null}
                  onPress={() => {
                    void handleSendResetCode();
                  }}
                  style={styles.resendBtn}
                  hitSlop={6}
                  accessibilityRole="button">
                  <Text style={styles.resendText}>Didn&apos;t get it? Send a fresh code</Text>
                </Pressable>
              </View>
            )}

            <View style={styles.apiFooter}>
              <Pressable onPress={checkApiHealth} style={styles.apiPill} accessibilityRole="button">
                <Text style={styles.apiPillText}>
                  {apiStatus.state === 'loading' ? 'Checking /api/health...' : 'Test /api/health'}
                </Text>
              </Pressable>
              {apiStatus.state === 'ok' ? (
                <Text style={styles.apiSuccess}>{apiStatus.message}</Text>
              ) : null}
              {apiStatus.state === 'error' ? (
                <Text style={styles.apiError}>{apiStatus.message}</Text>
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </FortBackground>
  );
}
