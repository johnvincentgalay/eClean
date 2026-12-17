-- Optional details use the existing owner-only profile policies.
alter table public.profiles
  add column contact_phone text check (contact_phone ~ '^[+]?[0-9]{7,15}$'),
  add column contact_email text check (length(contact_email) <= 254 and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  add column barangay text check (length(barangay) <= 80),
  add column skills text check (length(skills) <= 160),
  add column availability text check (length(availability) <= 100),
  add column bio text check (length(bio) <= 400);

grant insert (contact_phone, contact_email, barangay, skills, availability, bio),
      update (contact_phone, contact_email, barangay, skills, availability, bio)
on public.profiles to authenticated;
