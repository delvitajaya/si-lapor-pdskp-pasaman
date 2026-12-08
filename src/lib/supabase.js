import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://jrlkrkryzjanqogebnzr.supabase.co/rest/v1/";
export const SUPABASE_ANON_KEY = "sb_publishable_PSi7HlwAUamPde8FB1alHw_NWAafaYU";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Klien terpisah khusus saat Admin Kabid membuatkan akun Penyuluh/Koordinator baru tanpa keluar dari sesi Kabid
export const createProvisionClient = () =>
  createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
