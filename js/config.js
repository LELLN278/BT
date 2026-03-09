// ─── EmailJS ─────────────────────────────────────────────────────
const EMAILJS_PUBLIC_KEY  = '7kOuYye8xmCNuniQZ';
const EMAILJS_SERVICE_ID  = 'service_bartenders';
const EMAILJS_TEMPLATE_ID = 'template_nejzuka';
const ORG_EMAIL           = 'bartendersmeett@gmail.com';

if (typeof emailjs !== 'undefined') {
  emailjs.init(EMAILJS_PUBLIC_KEY);
}

// ─── Supabase ─────────────────────────────────────────────────────
const SUPABASE_URL = 'https://iieurketzwasinrjkqrv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_NT5evzxogXtjCLtRqhRT2w_UuV4NaeU';
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_KEY);
