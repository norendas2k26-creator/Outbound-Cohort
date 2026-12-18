import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  isOAuthProviderEnabled,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import type { ProfileRow } from '../types/database';
import { AuthContext, type AuthResult } from './authStore';

const DEMO_USER_STORAGE_KEY = 'sprintpulse_demo_user';

function createDemoUser(email: string, fullName?: string): User {
  const now = new Date().toISOString();
  return {
    id: '00000000-0000-0000-0000-000000000001',
    aud: 'authenticated',
    role: 'authenticated',
    email,
    email_confirmed_at: now,
    phone: '',
    confirmed_at: now,
    last_sign_in_at: now,
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {
      full_name: fullName || email.split('@')[0] || 'Agency User',
    },
    identities: [],
    created_at: now,
    updated_at: now,
  };
}

function readStoredDemoUser(): User | null {
  try {
    const raw = localStorage.getItem(DEMO_USER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

function createDemoProfile(user: User): ProfileRow {
  const createdAt = user.created_at || new Date().toISOString();
  const trialEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: user.id,
    email: user.email ?? null,
    full_name: (user.user_metadata?.full_name as string | undefined) ?? null,
    subscription_status: 'trial',
    trial_ends_at: trialEnd,
    created_at: createdAt,
    updated_at: createdAt,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(() =>
    isSupabaseConfigured ? null : readStoredDemoUser()
  );
  const [fetchedProfile, setFetchedProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [passwordRecovery, setPasswordRecovery] = useState<boolean>(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return;
    }

    const client = supabase;
    let mounted = true;

    async function hydrateSession() {
      try {
        const { data, error } = await client.auth.getSession();
        if (!mounted) return;
        if (error || !data.session) {
          setSession(null);
          setUser(null);
          setLoading(false);
          return;
        }

        const { data: userData, error: userError } = await client.auth.getUser();
        if (!mounted) return;

        if (
          userError &&
          (userError.status === 401 || userError.status === 403)
        ) {
          await client.auth.signOut();
          if (!mounted) return;
          setSession(null);
          setUser(null);
          setLoading(false);
          return;
        }

        setSession(data.session);
        setUser(userData.user ?? data.session.user);
      } catch {
        // Keep loading complete even if network check fails
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void hydrateSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setPasswordRecovery(false);
        setFetchedProfile(null);
      }
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user) {
      return;
    }

    let cancelled = false;
    const userId = user.id;

    supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) {
          setFetchedProfile(data);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const profile = useMemo<ProfileRow | null>(() => {
    if (!user) return null;
    if (!isSupabaseConfigured) return createDemoProfile(user);
    return fetchedProfile ?? createDemoProfile(user);
  }, [user, fetchedProfile]);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        return { error: 'Email and password are required.' };
      }

      if (!isSupabaseConfigured || !supabase) {
        if (password.length < 6) {
          return { error: 'Password must be at least 6 characters.' };
        }
        const demoUser = createDemoUser(trimmedEmail);
        localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(demoUser));
        setUser(demoUser);
        return { error: null };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        return { error: error.message };
      }

      setPasswordRecovery(false);
      setSession(data.session);
      setUser(data.user);
      return { error: null };
    },
    []
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      fullName?: string
    ): Promise<AuthResult> => {
      const trimmedEmail = email.trim();
      const trimmedName = fullName?.trim();

      if (!trimmedEmail || !password) {
        return { error: 'Email and password are required.' };
      }
      if (password.length < 6) {
        return { error: 'Password must be at least 6 characters.' };
      }

      if (!isSupabaseConfigured || !supabase) {
        const demoUser = createDemoUser(trimmedEmail, trimmedName);
        localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(demoUser));
        setUser(demoUser);
        return { error: null, needsEmailConfirmation: false };
      }

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/queue`,
          data: trimmedName ? { full_name: trimmedName } : undefined,
        },
      });

      if (error) {
        return { error: error.message };
      }

      if (data.session) {
        setSession(data.session);
        setUser(data.user);
        return { error: null, needsEmailConfirmation: false };
      }

      return { error: null, needsEmailConfirmation: true };
    },
    []
  );

  const signInWithOAuth = useCallback(
    async (provider: 'google'): Promise<AuthResult> => {
      if (!isSupabaseConfigured || !supabase) {
        const demoUser = createDemoUser('alex@sprintpulse.io', 'Alex Rivera');
        localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(demoUser));
        setUser(demoUser);
        return { error: null };
      }

      const enabled = await isOAuthProviderEnabled(provider);
      if (enabled === false) {
        return {
          error:
            'Google sign-in is not enabled on this Supabase project yet. Use Work Email & Password below, or enable Google under Supabase Dashboard → Authentication → Providers.',
        };
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/queue`,
        },
      });

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    },
    []
  );

  const resetPasswordForEmail = useCallback(
    async (email: string): Promise<AuthResult> => {
      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        return { error: 'Enter your work email address.' };
      }

      if (!isSupabaseConfigured || !supabase) {
        return { error: 'Password reset emails require Supabase Auth.' };
      }

      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/login`,
      });

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    },
    []
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<AuthResult> => {
      if (newPassword.length < 6) {
        return { error: 'Password must be at least 6 characters.' };
      }

      if (!isSupabaseConfigured || !supabase) {
        setPasswordRecovery(false);
        return { error: null };
      }

      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        return { error: error.message };
      }

      setPasswordRecovery(false);
      if (data.user) {
        setUser(data.user);
      }
      return { error: null };
    },
    []
  );

  const signOut = useCallback(async (): Promise<void> => {
    if (!isSupabaseConfigured || !supabase) {
      localStorage.removeItem(DEMO_USER_STORAGE_KEY);
      setSession(null);
      setUser(null);
      setPasswordRecovery(false);
      return;
    }

    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setFetchedProfile(null);
    setPasswordRecovery(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        passwordRecovery,
        signInWithPassword,
        signUp,
        signInWithOAuth,
        resetPasswordForEmail,
        updatePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
