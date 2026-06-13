import { AdvisorResult } from '../types';
import { supabase } from './supabaseClient';

export const saveHistory = async (userId: string, result: AdvisorResult): Promise<void> => {
  const { error } = await supabase
    .from('advisor_history')
    .insert({
      id: result.id,
      user_id: userId,
      plan_data: result,
    });

  if (error) {
    console.error('Error saving history to Supabase:', error);
    throw new Error(error.message);
  }
};

export const getHistory = async (userId: string): Promise<AdvisorResult[]> => {
  const { data, error } = await supabase
    .from('advisor_history')
    .select('plan_data')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error loading history from Supabase:', error);
    throw new Error(error.message);
  }

  return (data || []).map((row: any) => row.plan_data as AdvisorResult);
};

export const getPlanById = async (id: string): Promise<AdvisorResult | undefined> => {
  const { data, error } = await supabase
    .from('advisor_history')
    .select('plan_data')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('Error fetching plan by ID from Supabase:', error);
    return undefined;
  }

  return data?.plan_data as AdvisorResult | undefined;
};

export const deletePlan = async (id: string): Promise<void> => {
  const { error } = await supabase
    .from('advisor_history')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting plan from Supabase:', error);
    throw new Error(error.message);
  }
};