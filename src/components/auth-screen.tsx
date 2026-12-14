import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppSymbol } from '@/components/app-symbol';
import { PolicyLinks } from '@/components/policy-links';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { showAlert } from '@/lib/alert';
import {
  getAuthErrorMessageKey,
  isAppleSignInAvailable,
  signInWithApple,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '@/lib/api/auth';

// Google Cloud OAuth client + Supabase provider + redirect URL allowlist are
// all configured now (see README's "Google ile giriş" section for the setup
// steps, kept for reference/re-setup).
const GOOGLE_AUTH_ENABLED = true;

type Mode = 'signIn' | 'signUp';

export function AuthScreen() {
  const { t } = useTranslation();

  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const colorScheme = useColorScheme();
  const theme = useTheme();

  useEffect(() => {
    isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  const canSubmit = email.trim().length > 0 && password.length > 0 && !submitting;

  function changeMode(nextMode: Mode) {
    setMode(nextMode);
    setPasswordVisible(false);
  }

  async function handleSubmit() {
    setPasswordVisible(false);
    setSubmitting(true);
    try {
      if (mode === 'signIn') {
        await signInWithEmail(email.trim(), password);
      } else {
        await signUpWithEmail(email.trim(), password);
        showAlert(t('auth.checkEmailTitle'), t('auth.checkEmailBody'));
      }
    } catch (error) {
      showAlert(t(getAuthErrorMessageKey(error)));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApple() {
    setSubmitting(true);
    try {
      await signInWithApple();
    } catch (error) {
      showAlert(t(getAuthErrorMessageKey(error)));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      showAlert(t(getAuthErrorMessageKey(error)));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardAvoiding}
        >
          <ThemedView style={styles.header}>
            <Image
              source={require('../../assets/images/icon.png')}
              style={styles.brandIcon}
              accessible={false}
            />
            <ThemedText type="title" style={styles.title}>
              {t('auth.title')}
            </ThemedText>
          </ThemedView>

          <ThemedView style={styles.form}>
            <ThemedView type="backgroundElement" style={styles.modeSwitch}>
              <View style={styles.modeSwitchItem}>
                <PrimaryButton
                  label={t('auth.signIn')}
                  variant={mode === 'signIn' ? 'primary' : 'secondary'}
                  onPress={() => changeMode('signIn')}
                />
              </View>
              <View style={styles.modeSwitchItem}>
                <PrimaryButton
                  label={t('auth.signUp')}
                  variant={mode === 'signUp' ? 'primary' : 'secondary'}
                  onPress={() => changeMode('signUp')}
                />
              </View>
            </ThemedView>

            <TextField
              label={t('auth.emailLabel')}
              placeholder={t('auth.emailPlaceholder')}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <TextField
              label={t('auth.passwordLabel')}
              placeholder={t('auth.passwordPlaceholder')}
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              secureTextEntry={!passwordVisible}
              autoComplete="password"
              trailingAction={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(
                    passwordVisible ? 'auth.hidePassword' : 'auth.showPassword',
                  )}
                  onPress={() => setPasswordVisible((visible) => !visible)}
                  style={styles.passwordAction}
                >
                  <AppSymbol
                    name={
                      passwordVisible
                        ? { ios: 'eye.slash', android: 'visibility_off' }
                        : { ios: 'eye', android: 'visibility' }
                    }
                    size={20}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
              }
            />

            <PrimaryButton
              label={mode === 'signIn' ? t('auth.signIn') : t('auth.signUp')}
              disabled={!canSubmit}
              onPress={handleSubmit}
            />

            {(GOOGLE_AUTH_ENABLED || appleAvailable) && (
              <>
                <View style={styles.dividerRow}>
                  <ThemedView type="border" style={styles.dividerLine} />
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('auth.orDivider')}
                  </ThemedText>
                  <ThemedView type="border" style={styles.dividerLine} />
                </View>

                {appleAvailable && (
                  // Apple's HIG requires its own native button for Sign in with Apple.
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                    buttonStyle={
                      colorScheme === 'dark'
                        ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                        : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                    }
                    cornerRadius={Spacing.three}
                    style={styles.appleButton}
                    onPress={submitting ? () => {} : handleApple}
                  />
                )}

                {GOOGLE_AUTH_ENABLED && (
                  <PrimaryButton
                    label={t('auth.continueWithGoogle')}
                    variant="secondary"
                    disabled={submitting}
                    onPress={handleGoogle}
                  />
                )}
              </>
            )}
            <PolicyLinks />
          </ThemedView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  keyboardAvoiding: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.five,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandIcon: {
    width: 48,
    height: 48,
    borderRadius: 11,
  },
  title: {
    flexShrink: 1,
    letterSpacing: -1,
    fontSize: 32,
    lineHeight: 38,
  },
  form: {
    gap: Spacing.three,
  },
  modeSwitch: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.one,
    borderRadius: Spacing.three,
  },
  modeSwitchItem: {
    flex: 1,
  },
  passwordAction: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  appleButton: {
    // Matches PrimaryButton's height (16pt padding top/bottom + one text line).
    height: 52,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
});
