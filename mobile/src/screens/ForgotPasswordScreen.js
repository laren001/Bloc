import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../auth/AuthContext';
import { TextField, PrimaryButton } from '../components/FormFields';

export default function ForgotPasswordScreen({ navigation }) {
  const { theme } = useTheme();
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    if (!email) return;
    setLoading(true);
    try {
      await resetPassword(email);
      setSent(true);
    } catch (err) {
      Alert.alert('Reset failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <View style={styles.logoBlock}>
        <Text style={[styles.wordmark, { color: theme.textPrimary }]}>BLOC</Text>
      </View>

      {!sent ? (
        <>
          <Text style={[styles.heading, { color: theme.textPrimary }]}>Forgot your password?</Text>
          <Text style={[styles.subheading, { color: theme.textSecondary }]}>
            Enter your email and we’ll send a reset link.
          </Text>

          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <PrimaryButton
            label="Send reset link"
            onPress={handleReset}
            disabled={!email || loading}
            loading={loading}
          />

          <View style={styles.footer}>
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>Remembered your password? </Text>
            <Text
              onPress={() => navigation.goBack()}
              style={{ color: theme.accent, fontSize: 13, fontWeight: '700' }}
            >
              Log in
            </Text>
          </View>
        </>
      ) : (
        <>
          <Text style={[styles.heading, { color: theme.textPrimary }]}>Check your inbox</Text>
          <Text style={[styles.subheading, { color: theme.textSecondary }]}>
            We sent a password-reset link to {email}. Open it on this device to set a new password.
          </Text>

          <PrimaryButton
            label="Back to log in"
            onPress={() => navigation.pop()}
            disabled={loading}
          />
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, paddingTop: 80 },
  logoBlock: { alignItems: 'center', marginBottom: 40 },
  wordmark: { fontWeight: '800', fontSize: 24, letterSpacing: 2, marginTop: 14 },
  heading: { fontSize: 22, fontWeight: '800', marginBottom: 6, textAlign: 'center' },
  subheading: {
    fontSize: 13,
    marginBottom: 26,
    textAlign: 'center',
  },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
});
