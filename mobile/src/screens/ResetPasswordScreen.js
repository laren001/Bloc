import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../auth/AuthContext';
import { supabase } from '../lib/supabase';
import { TextField, PrimaryButton } from '../components/FormFields';

export default function ResetPasswordScreen({ navigation }) {
  const { theme } = useTheme();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    if (!password || !confirm) {
      Alert.alert('Missing fields', 'Please enter your new password twice.');
      return;
    }
    if (password !== confirm) {
      Alert.alert('Passwords don’t match', 'Please enter the same password in both fields.');
      return;
    }

    setLoading(true);
    try {
      // Works only within a Supabase password-recovery session (set when the user
      // clicks the reset link sent to their email).
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      Alert.alert('Password reset', 'Your password has been updated. You can log in now.');
      navigation.pop();
    } catch (err) {
      Alert.alert('Reset failed', err.message || 'Could not reset your password.');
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

      <Text style={[styles.heading, { color: theme.textPrimary }]}>Set a new password</Text>
      <Text style={[styles.subheading, { color: theme.textSecondary }]}>
        Choose a new password for your account.
      </Text>

      <TextField
        label="New password"
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
        secureTextEntry
      />
      <TextField
        label="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        placeholder="••••••••"
        secureTextEntry
      />

      <PrimaryButton
        label="Update password"
        onPress={handleReset}
        disabled={!(password && confirm && password === confirm) || loading}
        loading={loading}
      />

      <View style={styles.footer}>
        <Text style={{ color: theme.textSecondary, fontSize: 13 }}>Remembered your password? </Text>
        <Text
          onPress={() => navigation.pop()}
          style={{ color: theme.accent, fontSize: 13, fontWeight: '700' }}
        >
          Log in
        </Text>
      </View>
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
