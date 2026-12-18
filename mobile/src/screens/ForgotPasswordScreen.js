import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../auth/AuthContext';
import { TextField, PrimaryButton } from '../components/FormFields';

export default function ForgotPasswordScreen({ navigation }) {
  const { theme } = useTheme();
  const { resetPassword, sendPhoneOtp } = useAuth();

  const [mode, setMode] = useState('email'); // 'email' | 'phone'
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    setLoading(true);
    try {
      if (mode === 'email') {
        if (!email) return;
        await resetPassword(email);
        setSent(true);
      } else {
        const cleanPhone = phone.replace(/\s/g, '');
        if (!cleanPhone) return;
        await sendPhoneOtp(cleanPhone);
        navigation.navigate('PhoneOtp', {
          phone: cleanPhone,
          mode: 'reset_password',
        });
        return;
      }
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

      <View style={styles.modeToggle}>
        <TouchableOpacity
          style={[
            styles.modeButton,
            mode === 'email' && { backgroundColor: theme.accent, borderColor: theme.accent },
          ]}
          onPress={() => setMode('email')}
        >
          <Text style={[styles.modeLabel, mode === 'email' && styles.modeLabelActive]}>
            Email
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.modeButton,
            mode === 'phone' && { backgroundColor: theme.accent, borderColor: theme.accent },
          ]}
          onPress={() => setMode('phone')}
        >
          <Text style={[styles.modeLabel, mode === 'phone' && styles.modeLabelActive]}>
            Phone
          </Text>
        </TouchableOpacity>
      </View>

      {!sent ? (
        <>
          <Text style={[styles.heading, { color: theme.textPrimary }]}>
            {mode === 'email' ? 'Forgot your password?' : 'Reset with phone'}
          </Text>
          <Text style={[styles.subheading, { color: theme.textSecondary }]}>
            {mode === 'email'
              ? 'Enter your email and we’ll send a reset link.'
              : 'Enter your phone number and we’ll send a 6-digit code.'}
          </Text>

          {mode === 'email' ? (
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
          ) : (
            <TextField
              label="Phone number"
              value={phone}
              onChangeText={setPhone}
              placeholder="+234 801 234 5678"
              keyboardType="phone-number"
            />
          )}

          <PrimaryButton
            label={mode === 'email' ? 'Send reset link' : 'Send code'}
            onPress={handleReset}
            disabled={
              mode === 'email'
                ? !email || loading
                : !phone || loading
            }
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
  modeToggle: { flexDirection: 'row', marginBottom: 16 },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  modeLabel: { fontSize: 13, fontWeight: '600' },
  modeLabelActive: { color: '#FFFFFF', fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
});
