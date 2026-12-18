import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Alert, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../auth/AuthContext';
import { TextField, PrimaryButton } from '../components/FormFields';

export default function SignupScreen({ navigation }) {
  const { theme } = useTheme();
  const { signUp, checkUsernameAvailable, signUpWithPhone } = useAuth();

  const [mode, setMode] = useState('email'); // 'email' | 'phone'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState('idle'); // idle | checking | available | taken | invalid
  const debounceTimer = useRef(null);

  const filled = mode === 'email' ? Boolean(email && password && username) : Boolean(phone && password && username);

  // Debounced username availability check (email mode only).
  useEffect(() => {
    if (mode !== 'email') {
      setUsernameStatus('idle');
      return;
    }
    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    if (!username) {
      setUsernameStatus('idle');
      return;
    }

    const clean = username.replace(/[^a-zA-Z0-9]/g, '');
    if (!clean || clean.length < 3) {
      setUsernameStatus('invalid');
      return;
    }

    setUsernameStatus('checking');
    debounceTimer.current = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailable(clean);
        if (username.replace(/[^a-zA-Z0-9]/g, '') === clean) {
          setUsernameStatus(available ? 'available' : 'taken');
        }
      } catch {
        setUsernameStatus('idle');
      }
    }, 400);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [username, mode, checkUsernameAvailable]);

  const handleSignup = async () => {
    setLoading(true);
    try {
      if (mode === 'email') {
        await signUp({ email, password, username });
      } else {
        const cleanPhone = phone.replace(/\s/g, '');
        await signUpWithPhone({ phone: cleanPhone, password, username });
        navigation.navigate('PhoneOtp', {
          phone: cleanPhone,
          mode: 'signup',
          username,
        });
        return; // OTP screen handles the rest
      }
      navigation.navigate('ProfileSetup');
    } catch (err) {
      Alert.alert('Signup failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
        <Ionicons name="arrow-back" size={18} color={theme.textSecondary} />
        <Text style={{ color: theme.textSecondary, fontSize: 13, marginLeft: 6 }}>Back</Text>
      </TouchableOpacity>

      <Text style={[styles.heading, { color: theme.textPrimary }]}>Create your account</Text>
      <Text style={[styles.subheading, { color: theme.textSecondary }]}>
        Join Bloc — starting at FUT Minna, open to anyone.
      </Text>

      <View style={styles.modeToggle}>
        <TouchableOpacity
          style={[
            styles.modeButton,
            mode === 'email' && {
              backgroundColor: theme.accent,
              borderColor: theme.accent,
            },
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
            mode === 'phone' && {
              backgroundColor: theme.accent,
              borderColor: theme.accent,
            },
          ]}
          onPress={() => setMode('phone')}
        >
          <Text style={[styles.modeLabel, mode === 'phone' && styles.modeLabelActive]}>
            Phone
          </Text>
        </TouchableOpacity>
      </View>

      <TextField
        label="Username"
        value={username}
        onChangeText={(v) => setUsername(v.replace(/[^a-zA-Z0-9]/g, ''))}
        placeholder="username"
      />
      {mode === 'email' && (
        <>
          {usernameStatus === 'checking' && (
            <Text style={[styles.usernameStatus, { color: theme.textSecondary }]}>Checking…</Text>
          )}
          {usernameStatus === 'available' && (
            <Text style={[styles.usernameStatus, { color: '#2E7D32', fontWeight: '700' }]}>✓ Username available</Text>
          )}
          {usernameStatus === 'taken' && (
            <Text style={[styles.usernameStatus, { color: '#C62828', fontWeight: '700' }]}>✗ Username already taken</Text>
          )}
          {usernameStatus === 'invalid' && (
            <Text style={[styles.usernameStatus, { color: theme.textSecondary }]}>Letters and numbers only (3+ chars)</Text>
          )}
        </>
      )}
      {mode === 'email' ? (
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@email.com"
          keyboardType="email-address"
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
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
        secureTextEntry
      />

      <PrimaryButton label="Continue" onPress={handleSignup} disabled={!filled || loading} loading={loading} />

      <View style={styles.footer}>
        <Text style={{ color: theme.textSecondary, fontSize: 13 }}>Already have an account? </Text>
        <Text
          onPress={() => navigation.goBack()}
          style={{ color: theme.accent, fontSize: 13, fontWeight: '700' }}
        >
          Log in
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, paddingTop: 70 },
  usernameStatus: { fontSize: 11, marginTop: 4, marginLeft: 2 },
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
  modeActive: {
  },
  modeLabel: { fontSize: 13, fontWeight: '600' },
  modeLabelActive: { fontWeight: '700' },
  backButton: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  heading: { fontSize: 22, fontWeight: '800', marginBottom: 6 },
  subheading: { fontSize: 13, marginBottom: 26 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
});
