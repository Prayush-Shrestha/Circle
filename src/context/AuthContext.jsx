import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSupabaseConfigError, isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [profileError, setProfileError] = useState(null);

  const loadOrCreateProfile = useCallback(async (authUser) => {
    if (!supabase || !authUser) {
      setProfile(null);
      return null;
    }

    setProfileError(null);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, created_at, updated_at')
      .eq('id', authUser.id)
      .maybeSingle();

    if (error) {
      setProfileError(error.message);
      return null;
    }

    if (data) {
      setProfile(data);
      return data;
    }

    // Fallback if trigger hasn't created the profile yet
    const fallbackName =
      authUser.user_metadata?.display_name?.trim() ||
      authUser.email?.split('@')[0] ||
      'Circle Friend';

    const { data: created, error: insertError } = await supabase
      .from('profiles')
      .insert({ id: authUser.id, display_name: fallbackName.slice(0, 80) })
      .select('id, display_name, created_at, updated_at')
      .single();

    if (insertError) {
      setProfileError(insertError.message);
      return null;
    }

    setProfile(created);
    return created;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    async function init() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!mounted) return;
        if (error) {
          setProfileError(error.message);
          setSession(null);
          setProfile(null);
        } else {
          setSession(data.session ?? null);
          if (data.session?.user) {
            await loadOrCreateProfile(data.session.user);
          } else {
            setProfile(null);
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    init();

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      if (nextSession?.user) {
        loadOrCreateProfile(nextSession.user);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscriptionData?.subscription?.unsubscribe();
    };
  }, [loadOrCreateProfile]);

  const signUp = useCallback(async ({ email, password, displayName }) => {
    if (!supabase) {
      return { error: new Error(getSupabaseConfigError()) };
    }

    const cleanName = displayName.trim();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: cleanName },
      },
    });

    if (error) return { data: null, error };

    if (data.session?.user) {
      setSession(data.session);
      await loadOrCreateProfile(data.session.user);
    }

    return { data, error: null };
  }, [loadOrCreateProfile]);

  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) {
      return { error: new Error(getSupabaseConfigError()) };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) return { data: null, error };

    if (data.session?.user) {
      setSession(data.session);
      await loadOrCreateProfile(data.session.user);
    }

    return { data, error: null };
  }, [loadOrCreateProfile]);

  const signOut = useCallback(async () => {
    if (!supabase) return { error: null };
    const { error } = await supabase.auth.signOut();
    if (!error) {
      setSession(null);
      setProfile(null);
    }
    return { error };
  }, []);

  const updateDisplayName = useCallback(async (displayName) => {
    if (!supabase || !session?.user) {
      return { error: new Error('You must be signed in to update your profile.') };
    }

    const cleanName = displayName.trim();
    if (!cleanName) {
      return { error: new Error('Display name cannot be empty.') };
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({ display_name: cleanName })
      .eq('id', session.user.id)
      .select('id, display_name, created_at, updated_at')
      .single();

    if (error) return { data: null, error };

    setProfile(data);
    return { data, error: null };
  }, [session]);

  const value = {
    isConfigured: isSupabaseConfigured,
    configError: getSupabaseConfigError(),
    session,
    user: session?.user ?? null,
    profile,
    profileError,
    loading,
    signUp,
    signIn,
    signOut,
    updateDisplayName,
    refreshProfile: () => loadOrCreateProfile(session?.user),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
