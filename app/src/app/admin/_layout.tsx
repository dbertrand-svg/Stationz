import { Link, Stack } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { sendMagicLink, signInWithPassword, signOut } from '@/api/admin';
import { AdminField, adminStyles } from '@/components/AdminField';
import { GradientButton } from '@/components/GradientButton';
import { GradientHeaderBg } from '@/components/GradientHeaderBg';
import { Screen } from '@/components/Screen';
import { useAdminSession } from '@/hooks/useAdminSession';
import { colors } from '@/theme/theme';

function Message({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={adminStyles.card}>
          <Text style={adminStyles.h2} accessibilityRole="header">
            {title}
          </Text>
          {body ? <Text style={adminStyles.muted}>{body}</Text> : null}
          {children}
        </View>
        <Link href="/" style={styles.back}>
          {t('admin.backToApp')}
        </Link>
      </ScrollView>
    </Screen>
  );
}

function LoginForm() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());

  const run = async (fn: () => Promise<void>, okMsg?: string) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await fn();
      if (okMsg) setInfo(okMsg);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Message title={t('admin.login.title')} body={t('admin.login.intro')}>
      <AdminField
        label={t('admin.login.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <AdminField
        label={t('admin.login.password')}
        hint={t('admin.login.passwordHint')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={() => emailOk && password && void run(() => signInWithPassword(email, password))}
      />
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {info ? <Text style={styles.info}>{info}</Text> : null}
      <GradientButton
        label={t('admin.login.signIn')}
        disabled={!emailOk || !password}
        loading={busy}
        onPress={() => void run(() => signInWithPassword(email, password))}
      />
      <GradientButton
        label={t('admin.login.magicLink')}
        disabled={!emailOk}
        loading={busy}
        gradient={['#475569', '#334155']}
        onPress={() =>
          void run(
            () => sendMagicLink(email, Platform.OS === 'web' ? `${window.location.origin}/admin` : undefined),
            t('admin.login.magicSent'),
          )
        }
      />
      {Platform.OS !== 'web' ? <Text style={adminStyles.muted}>{t('admin.login.magicNativeNote')}</Text> : null}
    </Message>
  );
}

export default function AdminLayout() {
  const { t } = useTranslation();
  const { state, refresh } = useAdminSession();

  if (state.status === 'unconfigured') {
    return <Message title={t('admin.unconfigured.title')} body={t('admin.unconfigured.body')} />;
  }
  if (state.status === 'loading') {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </Screen>
    );
  }
  if (state.status === 'signed_out') return <LoginForm />;
  if (state.status === 'error') {
    return (
      <Message title={t('admin.error.title')} body={state.message}>
        <GradientButton label={t('common.retry')} onPress={refresh} />
      </Message>
    );
  }
  if (state.status === 'forbidden') {
    return (
      <Message title={t('admin.forbidden.title')} body={t('admin.forbidden.body', { email: state.email ?? '?' })}>
        <GradientButton label={t('admin.signOut')} onPress={() => void signOut()} />
      </Message>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerBackground: GradientHeaderBg,
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '900' },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="index" options={{ title: t('admin.title') }} />
      <Stack.Screen name="[id]" options={{ title: t('admin.edit.title') }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  back: { color: colors.primary, fontWeight: '800', textAlign: 'center' },
  error: { color: colors.danger, fontWeight: '700' },
  info: { color: '#14532D', fontWeight: '700' },
});
