-- Supabase Schema for Nexvest Investment Advisor Plan History

-- 1. Create advisor_history table
CREATE TABLE IF NOT EXISTS advisor_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    plan_data JSONB NOT NULL
);

-- Ensure column exists if table was created previously without plan_data
ALTER TABLE advisor_history ADD COLUMN IF NOT EXISTS plan_data JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Enable Row-Level Security (RLS)
ALTER TABLE advisor_history ENABLE ROW LEVEL SECURITY;

-- 3. Create Security Policies

-- SELECT: Users can only view their own history records
CREATE POLICY "Users can view their own advisor history" 
    ON advisor_history 
    FOR SELECT 
    USING (auth.uid() = user_id);

-- INSERT: Authenticated users can write their own plans
CREATE POLICY "Users can insert their own advisor history" 
    ON advisor_history 
    FOR INSERT 
    WITH CHECK (auth.uid() = user_id);

-- DELETE: Users can delete their own history records
CREATE POLICY "Users can delete their own advisor history" 
    ON advisor_history 
    FOR DELETE 
    USING (auth.uid() = user_id);
