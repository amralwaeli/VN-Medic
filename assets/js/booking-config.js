/* Online booking (Supabase). Steps: see the top of supabase/setup.sql.
   While both are empty, online booking is off: the form asks patients to call, and the staff page stays locked.

   The key is public by design: anyone can read it in the browser. It opens only what supabase/setup.sql allows
   (row-level security): the public may book a free time and see which times are gone, never who booked them.
   NEVER paste the secret key or the service_role key here. */
window.VN_BOOKING = {
  url: 'https://vtoplbrzvdeulnkblezz.supabase.co',
  anonKey: 'sb_publishable_mcHFyaxxU-CJ4c9k5GRuIw_lYykMWi-'  // publishable key: public by design
};
