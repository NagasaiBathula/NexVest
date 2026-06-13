import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import * as authService from '../services/authService';
import { supabase } from '../services/supabaseClient';
import { identifyUser, resetUser, trackEvent } from '../src/services/analyticsService';
import { logger } from '../src/utils/logger';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check active session on load
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const currentUser = {
          id: session.user.id,
          username: session.user.user_metadata?.username || session.user.email?.split('@')[0] || '',
          email: session.user.email || '',
        };
        setUser(currentUser);
        identifyUser(currentUser.id, currentUser.email);
        logger.info('Active session restored', { context: 'Auth', userId: currentUser.id });
      } else {
        setUser(null);
      }
      setIsLoading(false);
    }).catch((err) => {
      logger.error('Failed to load active session', { context: 'Auth', error: err });
      setIsLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const currentUser = {
          id: session.user.id,
          username: session.user.user_metadata?.username || session.user.email?.split('@')[0] || '',
          email: session.user.email || '',
        };
        setUser(currentUser);
        identifyUser(currentUser.id, currentUser.email);
      } else {
        setUser(null);
        resetUser();
      }
      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const userResult = await authService.login(email, password);
      setUser(userResult);
      identifyUser(userResult.id, userResult.email);
      trackEvent('user_logged_in', { userId: userResult.id });
      logger.info('User logged in', { context: 'Auth', userId: userResult.id });
    } catch (err) {
      logger.error('Login failure', { context: 'Auth', email, error: err });
      throw err;
    }
  };

  const register = async (username: string, email: string, password: string) => {
    try {
      const userResult = await authService.register(username, email, password);
      setUser(userResult);
      identifyUser(userResult.id, userResult.email);
      trackEvent('user_signed_up', { userId: userResult.id });
      logger.info('User registered and signed up', { context: 'Auth', userId: userResult.id });
    } catch (err) {
      logger.error('Registration failure', { context: 'Auth', email, username, error: err });
      throw err;
    }
  };

  const logout = async () => {
    try {
      const currentUserId = user?.id;
      await authService.logout();
      setUser(null);
      trackEvent('user_logged_out', { userId: currentUserId });
      resetUser();
      logger.info('User logged out successfully', { context: 'Auth', userId: currentUserId });
    } catch (err) {
      logger.error('Logout error', { context: 'Auth', error: err });
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};