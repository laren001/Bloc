import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

const DISPLAY_NAME_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 1 day
const USERNAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const USERNAME_PATTERN = /^[a-zA-Z0-9]+$/;

// How long until a cooldown clears, in a short human-readable form.
function formatRemaining(msRemaining) {
  const hours = Math.ceil(msRemaining / (60 * 60 * 1000));
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.ceil(hours / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}

function msSinceOrInfinity(dateString) {
  return dateString ? Date.now() - new Date(dateString).getTime() : Infinity;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setProfile(null);
      return;
    }
    loadProfile(session.user.id);
  }, [session]);

  async function loadProfile(userId) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error) setProfile(data);
  }

  // Returns true if the username is free, false if it's already taken.
  // Debounced by the caller so we don't hit Supabase on every keystroke.
  async function checkUsernameAvailable(username) {
    if (!USERNAME_PATTERN.test(username)) return false;
    const { data: existing, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', username)
      .maybeSingle();
    if (error) return false;
    return !existing;
  }

  async function signUp({ email, password, username }) {
    if (!USERNAME_PATTERN.test(username)) {
      throw new Error('Usernames can only contain letters and numbers.');
    }

    // Pre-check: no two accounts can share the same username. The profiles
    // table has a UNIQUE constraint on username as a backstop, but catching
    // it here gives a friendly message and avoids creating an orphan auth
    // user whose profile insert then fails.
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', username)
      .maybeSingle();
    if (existing) {
      throw new Error('Username is already taken. Please choose another.');
    }

    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      // Supabase enforces unique email at the auth level — surface a clear
      // message instead of a raw auth error when the email is already registered.
      if (error.message && /already (registered|exists)/i.test(error.message)) {
        throw new Error('An account with this email already exists.');
      }
      throw error;
    }

    if (data.user) {
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({ id: data.user.id, username });
      if (profileError) {
        // Backstop: username race condition or other constraint violation.
        if (profileError.code === '23505') {
          throw new Error('Username is already taken. Please choose another.');
        }
        throw profileError;
      }
    }

    return data;
  }

  // Phone authentication — sends an OTP via SMS. Requires an SMS provider
  // (e.g. Twilio) configured in Supabase → Authentication → Settings → SMS Provider.
  async function sendPhoneOtp(phone) {
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) throw error;
  }

  async function verifyPhoneOtp({ phone, token }) {
    const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
    if (error) throw error;
    return data;
  }

  // Sign up with phone number. Pre-checks username/phone uniqueness, sends an
  // OTP, and returns the pending credentials so the caller can verify the OTP
  // and create the profile in a follow-up step.
  async function signUpWithPhone({ phone, password, username }) {
    if (!USERNAME_PATTERN.test(username)) {
      throw new Error('Usernames can only contain letters and numbers.');
    }

    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', username)
      .maybeSingle();
    if (existing) {
      throw new Error('Username is already taken. Please choose another.');
    }

    const { data: existingPhone } = await supabase
      .from('profiles')
      .select('id')
      .eq('phone', phone)
      .maybeSingle();
    if (existingPhone) {
      throw new Error('Phone number is already registered.');
    }

    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) throw error;

    return { phone, password, username };
  }

  // Create a profile after phone OTP verification (phone sign-up flow).
  // Password lives in Supabase Auth, not in profiles.
  async function createProfileWithPhone({ id, phone, username }) {
    const { data, error } = await supabase
      .from('profiles')
      .insert({ id, username, phone })
      .select()
      .single();
    if (error) {
      if (error.code === '23505') {
        throw new Error('Username or phone number is already taken.');
      }
      throw error;
    }
    setProfile(data);
    return data;
  }

  async function signIn({ email, password }) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }

  async function updateProfile(updates) {
    if (!session?.user) throw new Error('No active session');
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', session.user.id)
      .select()
      .single();
    if (error) throw error;
    setProfile(data);
    return data;
  }

  // Display name: once every 24 hours.
  async function updateDisplayName(newDisplayName) {
    if (!session?.user) throw new Error('No active session');

    const elapsed = msSinceOrInfinity(profile?.display_name_updated_at);
    if (elapsed < DISPLAY_NAME_COOLDOWN_MS) {
      throw new Error(`You can change your display name again in ${formatRemaining(DISPLAY_NAME_COOLDOWN_MS - elapsed)}.`);
    }

    return updateProfile({
      display_name: newDisplayName,
      display_name_updated_at: new Date().toISOString(),
    });
  }

  // Username: once every 7 days, letters and numbers only.
  async function updateUsername(newUsername) {
    if (!session?.user) throw new Error('No active session');
    if (!USERNAME_PATTERN.test(newUsername)) {
      throw new Error('Usernames can only contain letters and numbers.');
    }

    const elapsed = msSinceOrInfinity(profile?.username_updated_at);
    if (elapsed < USERNAME_COOLDOWN_MS) {
      throw new Error(`You can change your username again in ${formatRemaining(USERNAME_COOLDOWN_MS - elapsed)}.`);
    }

    return updateProfile({
      username: newUsername,
      username_updated_at: new Date().toISOString(),
    });
  }

  async function updateEmail(newEmail) {
    if (!session?.user) throw new Error('No active session');
    const { data, error } = await supabase.auth.updateUser({ email: newEmail });
    if (error) throw error;
    return data;
  }

  async function updatePassword(newPassword) {
    if (!session?.user) throw new Error('No active session');
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return data;
  }

  // Sends a password-reset link to the given email. The link opens the app via
  // its deep-link scheme (see app.json) and lands on the ResetPassword screen.
  // Requires SMTP to be configured in Supabase (Authentication → Settings) and
  // the redirect URL to be listed under Authentication → URL Configuration.
  async function resetPassword(email) {
    const redirectTo = `${process.env.EXPO_PUBLIC_SCHEME ?? 'bloc'}://reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    if (error) throw error;
  }

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    loading,
    signUp,
    signIn,
    signOut,
    updateProfile,
    updateUsername,
    updateDisplayName,
    updateEmail,
    updatePassword,
    resetPassword,
    DISPLAY_NAME_COOLDOWN_MS,
    USERNAME_COOLDOWN_MS,
    checkUsernameAvailable,
    sendPhoneOtp,
    verifyPhoneOtp,
    signUpWithPhone,
    createProfileWithPhone,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}