import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://edjdvcqepmdpnnuytrsg.supabase.co';
const supabaseAnonKey = 'sb_publishable_sIN4lQ3NO_jUbIpPexpmjA_hDAGWIeg';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);