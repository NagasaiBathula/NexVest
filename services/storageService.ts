import { AdvisorResult } from '../types';
import { supabase } from './supabaseClient';

const LOCAL_STORAGE_KEY_PREFIX = 'nexvest_advisor_history_';

const saveToLocalStorage = (userId: string, result: AdvisorResult): void => {
  try {
    const key = `${LOCAL_STORAGE_KEY_PREFIX}${userId}`;
    const existing = getFromLocalStorage(userId);
    const updated = [result, ...existing.filter(item => item.id !== result.id)];
    localStorage.setItem(key, JSON.stringify(updated));
  } catch (e) {
    console.warn('LocalStorage save fallback failed:', e);
  }
};

const getFromLocalStorage = (userId: string): AdvisorResult[] => {
  try {
    const key = `${LOCAL_STORAGE_KEY_PREFIX}${userId}`;
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.warn('LocalStorage read fallback failed:', e);
    return [];
  }
};

const deleteFromLocalStorage = (userId: string, id: string): void => {
  try {
    const key = `${LOCAL_STORAGE_KEY_PREFIX}${userId}`;
    const existing = getFromLocalStorage(userId);
    const updated = existing.filter(item => item.id !== id);
    localStorage.setItem(key, JSON.stringify(updated));
  } catch (e) {
    console.warn('LocalStorage delete fallback failed:', e);
  }
};

export const saveHistory = async (userId: string, result: AdvisorResult): Promise<void> => {
  // Always update local storage for offline resilience
  saveToLocalStorage(userId, result);

  try {
    const { error } = await supabase
      .from('advisor_history')
      .insert({
        id: result.id,
        user_id: userId,
        plan_data: result,
      });

    if (error) {
      console.warn('Supabase save failed, falling back to local storage:', error.message);
    }
  } catch (err) {
    console.warn('Supabase save error, saved to local storage fallback:', err);
  }
};

export const getHistory = async (userId: string): Promise<AdvisorResult[]> => {
  try {
    const { data, error } = await supabase
      .from('advisor_history')
      .select('plan_data')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase load history failed, falling back to local storage:', error.message);
      return getFromLocalStorage(userId);
    }

    const remoteResults = (data || []).map((row: any) => row.plan_data as AdvisorResult);
    if (remoteResults.length > 0) {
      return remoteResults;
    }
  } catch (err) {
    console.warn('Supabase fetch error, returning local storage history:', err);
  }

  return getFromLocalStorage(userId);
};

export const getPlanById = async (id: string, userId?: string): Promise<AdvisorResult | undefined> => {
  try {
    const { data, error } = await supabase
      .from('advisor_history')
      .select('plan_data')
      .eq('id', id)
      .maybeSingle();

    if (!error && data?.plan_data) {
      return data.plan_data as AdvisorResult;
    }
  } catch (err) {
    console.warn('Supabase fetch plan by ID error:', err);
  }

  // Search local storage if userId available or across all keys
  if (userId) {
    const localItems = getFromLocalStorage(userId);
    return localItems.find(item => item.id === id);
  }
  return undefined;
};

export const deletePlan = async (id: string, userId?: string): Promise<void> => {
  if (userId) {
    deleteFromLocalStorage(userId, id);
  }

  try {
    const { error } = await supabase
      .from('advisor_history')
      .delete()
      .eq('id', id);

    if (error) {
      console.warn('Supabase delete plan error:', error.message);
    }
  } catch (err) {
    console.warn('Supabase delete error:', err);
  }
};