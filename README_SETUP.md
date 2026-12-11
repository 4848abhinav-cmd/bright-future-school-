# Bright Future Public School — Supabase Edition

This project keeps the supplied Bright Future Public School homepage design and connects the admission form and published notices to Supabase. It includes a separate authenticated admin dashboard for admissions, students, attendance, fee records, examination results and notices.

## Project files

- `index.html` — public school website (based on your uploaded HTML)
- `admin.html` — school administration dashboard
- `admin.js` — admin login and database management
- `config.js` — Supabase project URL and publishable key
- `schema.sql` — database tables, indexes and Row Level Security policies

## Step 1 — Create a Supabase project

1. Open https://supabase.com/ and sign in.
2. Create a project named `Bright Future Public School`.
3. Set a strong database password and keep it private.
4. Choose a region appropriate for your users (Mumbai if available).

## Step 2 — Create database tables and security policies

1. Open the project dashboard.
2. Select **SQL Editor**.
3. Choose **New query**.
4. Open `schema.sql` from this project, copy all its contents and paste them into SQL Editor.
5. Click **Run**.
6. Check **Table Editor**. You should see profiles, admission_enquiries, students, attendance, fee_records, exam_results and notices.

The SQL enables Row Level Security. The public site is allowed to insert admission enquiries and read published notices. Only a signed-in account whose `profiles.role` is `admin` can read or manage private school records.

## Step 3 — Configure the website

1. In Supabase, open **Project Settings → API** (or **API Keys**).
2. Copy the Project URL.
3. Copy the **Publishable key**. If your project shows the older `anon` public key, that can also be used.
4. Open `config.js`.
5. Replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_PUBLISHABLE_KEY` with the actual values.
6. Save the file.

Example format only:
- URL: `https://your-project-id.supabase.co`
- Key: your Supabase publishable key

Never put the `service_role` key or any secret key in `config.js`, HTML, JavaScript, GitHub, or a public repository.

## Step 4 — Create the first administrator

1. In Supabase, open **Authentication → Users**.
2. Select **Add user** and create the school administrator using an email and a strong password.
3. Copy the new user's UUID (not the email).
4. Open **SQL Editor** and run this statement after replacing the example UUID and name:

```sql
insert into public.profiles (user_id, full_name, role)
values ('PASTE-AUTH-USER-UUID-HERE', 'School Administrator', 'admin');
```

5. Do not create an admin signup form on the public website. Only trusted project owners should assign the admin role.
6. Sign in at `admin.html` using that Auth email and password.

## Step 5 — Run the website locally

For a simple test:
1. Keep all five project files in the same folder.
2. Open the folder in Visual Studio Code.
3. Install the **Live Server** extension.
4. Right-click `index.html` and select **Open with Live Server**.
5. Test the admission form.
6. In Supabase, open **Table Editor → admission_enquiries** to confirm the new row.
7. Open `admin.html` using the same Live Server address and sign in.
8. Add a student, attendance record, fee record, result and notice. Publish a notice and refresh the public homepage to see it.

You can also use any static web server. Do not rely on opening the file directly with `file://` for deployment.

## Step 6 — Deploy

You can host the static files on a service such as Netlify, Vercel or GitHub Pages:
1. Upload the project folder to your hosting provider.
2. Ensure `index.html`, `admin.html`, `admin.js` and `config.js` are deployed together.
3. Add your deployed website URL to Supabase **Authentication → URL Configuration → Site URL / Redirect URLs** if you later add password recovery or email links.
4. Test the admission form and admin login on the deployed domain.

## Database tables

| Table | Purpose |
|---|---|
| `profiles` | Maps authenticated users to admin/staff roles |
| `admission_enquiries` | Public admission form submissions and review status |
| `students` | Student master records |
| `attendance` | Daily student attendance |
| `fee_records` | Fees due, paid, balance and payment status |
| `exam_results` | Subject-wise examination marks |
| `notices` | Draft and published school announcements |

## Security notes before real school use

- The public admission form only has INSERT permission; visitors cannot read other applicants' records.
- Student, attendance, fee and result tables are admin-only in this starter build.
- The admin page checks the signed-in user's `profiles.role`, and the database independently enforces RLS.
- Never share the admin password or secret/service-role key.
- Add CAPTCHA or another anti-spam control before accepting public traffic at scale.
- Back up the database and configure monitoring.
- Use HTTPS hosting.
- The current build is an admin-operated system. It does not yet provide individual parent/student logins, automated SMS/email, online fee collection, or parent-facing result/attendance views.
- The sample school phone, address, email, statistics, school claims and sample notices in the supplied HTML should be replaced with verified official details before launch.
- For production, review applicable child-data privacy, consent, retention and school record policies. Consider adding staff-specific permissions and audit logging before giving multiple staff members access.

## Troubleshooting

**"Supabase is not configured"** — check that `config.js` contains the correct URL and publishable key and that the file is saved.

**Admission submission fails** — confirm `schema.sql` ran successfully, the table exists, the public INSERT policy exists, and the form field names match the JavaScript.

**Admin can sign in but cannot see records** — check that the Auth user's UUID has a matching row in `public.profiles` with `role='admin'`.

**Admin page says permission denied** — verify that the SQL schema and policies were run in the same Supabase project whose URL/key are in `config.js`.

**Duplicate attendance** — the same student can have one attendance record per date; saving again for that student/date updates the existing record.

**Duplicate result** — one record per student, academic year, exam and subject; saving the same combination updates it.
