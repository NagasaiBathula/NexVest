import { User } from '../types';
import { supabase } from './supabaseClient';

export const login = async (email: string, password: string): Promise<User> => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!data.user) {
    throw new Error('No user returned from login');
  }

  return {
    id: data.user.id,
    username: data.user.user_metadata?.username || data.user.email?.split('@')[0] || '',
    email: data.user.email || '',
  };
};

export const register = async (username: string, email: string, password: string): Promise<User> => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        username,
      },
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!data.user) {
    throw new Error('Registration failed, no user returned');
  }

  return {
    id: data.user.id,
    username: username,
    email: data.user.email || '',
  };
};

export const logout = async (): Promise<void> => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
};

export const getCurrentUser = async (): Promise<User | null> => {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session || !session.user) {
    return null;
  }
  const user = session.user;
  return {
    id: user.id,
    username: user.user_metadata?.username || user.email?.split('@')[0] || '',
    email: user.email || '',
  };
};