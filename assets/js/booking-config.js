/* Online booking (Supabase). Steps: see the top of supabase/setup.sql.
   While both are empty, the site works as before: the form only opens WhatsApp and the staff page stays locked.

   The key is public by design: anyone can read it in the browser. It opens only what supabase/setup.sql allows
   (row-level security): the public may book a free time and see which times are gone, never who booked them.
   NEVER paste the secret key or the service_role key here. */
window.VN_BOOKING = {
  url: '',     // Project URL, e.g. 'https://abcdefghijkl.supabase.co'
  anonKey: ''  // Publishable key ('sb_publishable_...') or the older anon key ('eyJ...')
};
