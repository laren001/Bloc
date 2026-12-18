import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../auth/AuthContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import { TextField, PrimaryButton } from '../components/FormFields';

const OTP_LENGTH = 6;

export default function PhoneOtpScreen() {
  const { theme } = useTheme();
  const { sendPhoneOtp, verifyPhoneOtp, createProfileWithPhone } = useAuth();
  const navigation = useNavigation();
  const route = useRoute();

  const { phone, mode, username } = route.params ?? {};

  const [otpInputs, setOtpInputs] = useState(Array(OTP_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);

  const otpValue = otpInputs.join('');

  const sendOtp = async () => {
    setLoading(true);
    try {
      await sendPhoneOtp(phone);
    } catch (err) {
      Alert.alert('Could not send code', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const next = [...otpInputs];
    next[index] = value;
    setOtpInputs(next);
  };

  const handleVerify = async () => {
    if (otpValue.length !== OTP_LENGTH) return;
    setLoading(true);
    try {
      const { data } = await verifyPhoneOtp({ phone, token: otpValue });

      if (mode === 'signup') {
        // Phone sign-up: create the profile now that the OTP is verified.
        await createProfileWithPhone({ id: data.user?.id, phone, username });
        navigation.navigate('ProfileSetup');
      } else if (mode === 'reset_password') {
        navigation.navigate('ResetPassword');
      } else {
        // login — session is already active, app switches to main tabs
      }
    } catch (err) {
      Alert.alert('Invalid code', err.message);
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    await sendOtp();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <View style={styles.logoBlock}>
        <Text style={[styles.wordmark, { color: theme.textPrimary }]}>BLOC</Text>
      </View>

      <Text style={[styles.heading, { color: theme.textPrimary }]}>Verify your phone</Text>
      <Text style={[styles.subheading, { color: theme.textSecondary }]}>
        We sent a 6-digit code to {phone}. Enter it below.
      </Text>

      <View style={styles.otpRow}>
        {otpInputs.map((digit, i) => (
          <View
            key={i}
            style={[
              styles.otpBox,
              { borderColor: theme.border, backgroundColor: theme.surface },
            ]}
          >
            <TextField
              value={digit}
              onChangeText={(v) => handleOtpChange(i, v)}
              keyboardType="numeric"
              maxLength={1}
              autoCapitalize="none"
              autoFocus={i === 0}
              style={styles.otpText}
              placeholder=""
            />
          </View>
        ))}
      </View>

      {loading ? (
        <Text style={[styles.subheading, { color: theme.textSecondary }]}>Verifying…</Text>
      ) : (
        <PrimaryButton
          label="Verify code"
          onPress={handleVerify}
          disabled={otpValue.length !== OTP_LENGTH}
          loading={loading}
        />
      )}

      <View style={styles.footer}>
        <Text style={{ color: theme.textSecondary, fontSize: 13 }}>Didn't receive a code? </Text>
        <Text
          onPress={resendOtp}
          disabled={loading}
          style={{ color: theme.accent, fontSize: 13, fontWeight: '700' }}
        >
          Resend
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
  otpRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 24 },
  otpBox: { width: 50, height: 56, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  otpText: { fontSize: 20, fontWeight: '700', textAlign: 'center', color: theme.textPrimary },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
});
