-- Synthetic marketplace fixtures only. Employers remain unverified and all
-- openings remain drafts, so no seed record becomes a real public listing.

insert into public.universities (id, slug, name, district, verification_status)
values
  ('10000000-0000-4000-8000-000000000001', 'synthetic-purvanchal-university', 'Synthetic Purvanchal University', 'Gorakhpur', 'unverified'),
  ('10000000-0000-4000-8000-000000000002', 'synthetic-awadh-university', 'Synthetic Awadh University', 'Lucknow', 'unverified'),
  ('10000000-0000-4000-8000-000000000003', 'synthetic-bundelkhand-university', 'Synthetic Bundelkhand University', 'Jhansi', 'unverified')
on conflict (id) do nothing;

insert into public.colleges (id, university_id, slug, name, district)
values
  ('11000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'synthetic-gorakhpur-commerce-college', 'Synthetic Gorakhpur Commerce College', 'Gorakhpur'),
  ('11000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'synthetic-lucknow-business-college', 'Synthetic Lucknow Business College', 'Lucknow'),
  ('11000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'synthetic-kanpur-technical-college', 'Synthetic Kanpur Technical College', 'Kanpur Nagar'),
  ('11000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'synthetic-varanasi-arts-college', 'Synthetic Varanasi Arts College', 'Varanasi'),
  ('11000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', 'synthetic-jhansi-agriculture-college', 'Synthetic Jhansi Agriculture College', 'Jhansi')
on conflict (id) do nothing;

insert into public.academic_programs (id, college_id, slug, name, degree_type)
values
  ('12000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', 'bcom', 'Bachelor of Commerce', 'BCom'),
  ('12000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000002', 'bba', 'Bachelor of Business Administration', 'BBA'),
  ('12000000-0000-4000-8000-000000000003', '11000000-0000-4000-8000-000000000003', 'btech', 'Bachelor of Technology', 'BTech'),
  ('12000000-0000-4000-8000-000000000004', '11000000-0000-4000-8000-000000000004', 'ba', 'Bachelor of Arts', 'BA'),
  ('12000000-0000-4000-8000-000000000005', '11000000-0000-4000-8000-000000000005', 'bsc', 'Bachelor of Science', 'BSc')
on conflict (id) do nothing;

insert into public.academic_calendars
  (id, college_id, academic_program_id, academic_year, semester, starts_on, ends_on_exclusive)
values
  ('13000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', '12000000-0000-4000-8000-000000000001', 2, 4, '2027-01-01', '2027-06-01'),
  ('13000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000002', '12000000-0000-4000-8000-000000000002', 2, 4, '2027-01-01', '2027-06-01'),
  ('13000000-0000-4000-8000-000000000003', '11000000-0000-4000-8000-000000000003', '12000000-0000-4000-8000-000000000003', 3, 6, '2027-01-01', '2027-06-01'),
  ('13000000-0000-4000-8000-000000000004', '11000000-0000-4000-8000-000000000004', '12000000-0000-4000-8000-000000000004', 2, 4, '2027-01-01', '2027-06-01'),
  ('13000000-0000-4000-8000-000000000005', '11000000-0000-4000-8000-000000000005', '12000000-0000-4000-8000-000000000005', 3, 6, '2027-01-01', '2027-06-01')
on conflict (id) do nothing;

insert into public.academic_requirements
  (id, academic_program_id, academic_year, semester, required_internship_hours,
   internship_credit_required, approved_internship_categories)
values
  ('14000000-0000-4000-8000-000000000001', '12000000-0000-4000-8000-000000000001', 2, 4, 120, true, '{accounts,operations}'),
  ('14000000-0000-4000-8000-000000000002', '12000000-0000-4000-8000-000000000002', 2, 4, 100, true, '{business,marketing}'),
  ('14000000-0000-4000-8000-000000000003', '12000000-0000-4000-8000-000000000003', 3, 6, 120, false, '{software,manufacturing}'),
  ('14000000-0000-4000-8000-000000000004', '12000000-0000-4000-8000-000000000004', 2, 4, 80, false, '{research,content}'),
  ('14000000-0000-4000-8000-000000000005', '12000000-0000-4000-8000-000000000005', 3, 6, 120, true, '{agriculture,research}')
on conflict (id) do nothing;

insert into public.academic_blackout_periods
  (id, academic_calendar_id, starts_on, ends_on_exclusive, reason_category, label)
values
  ('15000000-0000-4000-8000-000000000001', '13000000-0000-4000-8000-000000000001', '2027-04-01', '2027-04-15', 'exams', 'Synthetic term examinations'),
  ('15000000-0000-4000-8000-000000000002', '13000000-0000-4000-8000-000000000003', '2027-04-10', '2027-04-24', 'exams', 'Synthetic term examinations')
on conflict (id) do nothing;

insert into public.skill_categories (id, slug, name, description)
values
  ('20000000-0000-4000-8000-000000000001', 'accounts-operations', 'Accounts and operations', 'Basic bookkeeping, spreadsheets, ledgers, and operational reporting.'),
  ('20000000-0000-4000-8000-000000000002', 'digital-marketing', 'Digital marketing', 'Content, campaign research, social analytics, and design.'),
  ('20000000-0000-4000-8000-000000000003', 'software', 'Software development', 'Foundational programming, web, data, and version control.'),
  ('20000000-0000-4000-8000-000000000004', 'business-research', 'Business and research', 'Communication, source evaluation, surveys, and summaries.'),
  ('20000000-0000-4000-8000-000000000005', 'manufacturing', 'Manufacturing', 'Quality documentation, safety, inventory, and process basics.'),
  ('20000000-0000-4000-8000-000000000006', 'agriculture', 'Agriculture', 'Crop observation, field notes, and agricultural data handling.')
on conflict (id) do nothing;

insert into public.skills (id, category_id, name, description)
values
  ('excel.basic', '20000000-0000-4000-8000-000000000001', 'Spreadsheet basics', 'Organize, format, and summarize tabular data.'),
  ('ledger.classify', '20000000-0000-4000-8000-000000000001', 'Ledger classification', 'Classify common transactions using a supplied chart of accounts.'),
  ('gst.basics', '20000000-0000-4000-8000-000000000001', 'GST concepts', 'Recognize basic GST terms and supplied document fields.'),
  ('tally.entry', '20000000-0000-4000-8000-000000000001', 'Accounting data entry', 'Enter and verify sample accounting transactions.'),
  ('reporting.basic', '20000000-0000-4000-8000-000000000001', 'Basic reporting', 'Produce a concise operational summary from data.'),
  ('copywriting.basic', '20000000-0000-4000-8000-000000000002', 'Copywriting', 'Write clear short-form promotional copy.'),
  ('social.analytics', '20000000-0000-4000-8000-000000000002', 'Social analytics', 'Interpret basic reach, engagement, and conversion measures.'),
  ('canva.design', '20000000-0000-4000-8000-000000000002', 'Visual design basics', 'Create a simple, legible social media graphic.'),
  ('market.research', '20000000-0000-4000-8000-000000000002', 'Market research', 'Collect and summarize publicly available market signals.'),
  ('python.basic', '20000000-0000-4000-8000-000000000003', 'Python basics', 'Write and explain short Python scripts.'),
  ('web.html', '20000000-0000-4000-8000-000000000003', 'HTML basics', 'Structure accessible content with semantic HTML.'),
  ('web.css', '20000000-0000-4000-8000-000000000003', 'CSS basics', 'Style a responsive web page with core CSS.'),
  ('sql.query', '20000000-0000-4000-8000-000000000003', 'SQL queries', 'Select, filter, and aggregate relational data.'),
  ('git.workflow', '20000000-0000-4000-8000-000000000003', 'Git workflow', 'Create and review basic version-control changes.'),
  ('data.cleaning', '20000000-0000-4000-8000-000000000003', 'Data cleaning', 'Identify and correct common structured-data issues.'),
  ('customer.communication', '20000000-0000-4000-8000-000000000004', 'Customer communication', 'Write clear, respectful customer responses.'),
  ('survey.design', '20000000-0000-4000-8000-000000000004', 'Survey design', 'Draft neutral questions for a small survey.'),
  ('summary.write', '20000000-0000-4000-8000-000000000004', 'Summarization', 'Summarize source material with attribution.'),
  ('source.evaluate', '20000000-0000-4000-8000-000000000004', 'Source evaluation', 'Check source relevance, authorship, and evidence.'),
  ('presentation.basic', '20000000-0000-4000-8000-000000000004', 'Presentation basics', 'Present a concise, structured update.'),
  ('inventory.track', '20000000-0000-4000-8000-000000000005', 'Inventory tracking', 'Record stock movement and identify discrepancies.'),
  ('quality.checklist', '20000000-0000-4000-8000-000000000005', 'Quality checklist', 'Complete a supplied quality inspection checklist.'),
  ('safety.basics', '20000000-0000-4000-8000-000000000005', 'Workplace safety basics', 'Recognize basic workplace hazards and escalation steps.'),
  ('process.map', '20000000-0000-4000-8000-000000000005', 'Process mapping', 'Document a simple workflow and handoffs.'),
  ('field.notes', '20000000-0000-4000-8000-000000000006', 'Field observations', 'Record consistent observations using a field template.'),
  ('crop.data', '20000000-0000-4000-8000-000000000006', 'Crop data handling', 'Organize non-sensitive crop and weather observations.')
on conflict (id) do nothing;

insert into public.skill_aliases (skill_id, alias_text, language_code)
values
  ('excel.basic', 'Excel', 'en'),
  ('excel.basic', 'स्प्रेडशीट', 'hi'),
  ('ledger.classify', 'ledger entries', 'en'),
  ('ledger.classify', 'बही खाते', 'hi'),
  ('tally.entry', 'Tally data entry', 'en'),
  ('tally.entry', 'टैली एंट्री', 'hi'),
  ('copywriting.basic', 'content writing', 'en'),
  ('copywriting.basic', 'कंटेंट राइटिंग', 'hi'),
  ('social.analytics', 'social media metrics', 'en'),
  ('social.analytics', 'सोशल मीडिया मेट्रिक्स', 'hi'),
  ('inventory.track', 'stock management', 'en'),
  ('inventory.track', 'स्टॉक प्रबंधन', 'hi'),
  ('python.basic', 'Python programming', 'en'),
  ('python.basic', 'पायथन प्रोग्रामिंग', 'hi'),
  ('customer.communication', 'customer support', 'en'),
  ('customer.communication', 'ग्राहक संवाद', 'hi')
on conflict (skill_id, alias_text, language_code) do nothing;

insert into public.employer_profiles
  (id, slug, organization_name, organization_type, industry, description, district, city, verification_status)
values
  ('30000000-0000-4000-8000-000000000001', 'synthetic-avadh-accounts-studio', 'Synthetic Avadh Accounts Studio', 'msme', 'Accounting', 'Synthetic development fixture for supervised bookkeeping and spreadsheet internships.', 'Lucknow', 'Lucknow', 'pending'),
  ('30000000-0000-4000-8000-000000000002', 'synthetic-nadi-digital-works', 'Synthetic Nadi Digital Works', 'startup', 'Digital marketing', 'Synthetic development fixture for campaign research and content operations.', 'Varanasi', 'Varanasi', 'pending'),
  ('30000000-0000-4000-8000-000000000003', 'synthetic-kanpur-components', 'Synthetic Kanpur Components', 'msme', 'Manufacturing', 'Synthetic development fixture for quality and inventory documentation.', 'Kanpur Nagar', 'Kanpur', 'pending'),
  ('30000000-0000-4000-8000-000000000004', 'synthetic-purvanchal-farm-lab', 'Synthetic Purvanchal Farm Lab', 'company', 'Agriculture', 'Synthetic development fixture for supervised crop and field research.', 'Gorakhpur', 'Gorakhpur', 'pending'),
  ('30000000-0000-4000-8000-000000000005', 'synthetic-janpath-operations', 'Synthetic Janpath Operations', 'nonprofit', 'Business operations', 'Synthetic development fixture for customer research and nonprofit operations.', 'Jhansi', 'Jhansi', 'pending')
on conflict (id) do nothing;

insert into public.internships (id, employer_profile_id, available_positions, shortlist_quota)
values
  ('31000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 2, 8),
  ('31000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 1, 6),
  ('31000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 2, 8),
  ('31000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 2, 10),
  ('31000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', 1, 6),
  ('31000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000003', 2, 8),
  ('31000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000003', 1, 6),
  ('31000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000003', 1, 6),
  ('31000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000004', 2, 8),
  ('31000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000004', 1, 6),
  ('31000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000005', 2, 8),
  ('31000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000005', 1, 6)
on conflict (id) do nothing;

insert into public.internship_terms_versions (
  id, internship_id, version_number, title, description, learning_objectives,
  responsibilities, work_mode, district, city, eligible_academic_years,
  earliest_start_date, latest_start_date, min_duration_weeks, preferred_duration_weeks,
  max_duration_weeks, min_weekly_hours, preferred_weekly_hours, max_weekly_hours,
  min_total_hours, max_total_hours, paid_status, guaranteed_stipend_paise,
  stipend_basis, stipend_frequency, ppo, ppo_conditions
)
values
  ('32000000-0000-4000-8000-000000000001', '31000000-0000-4000-8000-000000000001', 1, 'Accounts and ledger assistant', 'Support a mentor with sample ledger checks and monthly spreadsheet summaries.', '{"Classify sample ledger entries","Prepare a spreadsheet summary"}', '{"Review synthetic transaction data","Document discrepancies for the mentor"}', 'hybrid', 'Lucknow', 'Lucknow', '{2,3,4}', '2027-05-01', '2027-06-15', 4, 6, 8, 10, 15, 20, 80, 160, 'paid', 400000, 'month', 'monthly', 'available', 'Completion of internship and a documented mentor review.'),
  ('32000000-0000-4000-8000-000000000002', '31000000-0000-4000-8000-000000000002', 1, 'Bookkeeping data quality trainee', 'Use simulated transactions to practice document checks and spreadsheet hygiene.', '{"Apply a supplied chart of accounts"}', '{"Check fictional records","Prepare a weekly issue log"}', 'remote', null, null, '{2,3,4}', '2027-05-15', '2027-07-01', 4, 8, 10, 8, 12, 20, 64, 200, 'unpaid', 0, null, null, 'not_available', null),
  ('32000000-0000-4000-8000-000000000003', '31000000-0000-4000-8000-000000000003', 1, 'Tally practice assistant', 'Practice supervised entries using a synthetic accounting dataset.', '{"Record sample transactions accurately"}', '{"Complete practice data entry","Compare totals with an answer key"}', 'onsite', 'Lucknow', 'Lucknow', '{2,3}', '2027-06-01', '2027-07-15', 6, 8, 8, 12, 16, 20, 96, 160, 'paid', 300000, 'month', 'monthly', 'case_by_case', 'Discussed after the mentor review; no outcome is promised.'),
  ('32000000-0000-4000-8000-000000000004', '31000000-0000-4000-8000-000000000004', 1, 'Digital campaign research intern', 'Research public campaign examples and summarize measurable patterns.', '{"Compare campaign objectives with public results"}', '{"Review public examples","Prepare a concise findings note"}', 'remote', null, null, '{2,3,4}', '2027-05-01', '2027-06-30', 4, 6, 8, 10, 15, 24, 80, 192, 'paid', 350000, 'month', 'monthly', 'not_available', null),
  ('32000000-0000-4000-8000-000000000005', '31000000-0000-4000-8000-000000000005', 1, 'Hindi and English content trainee', 'Draft short-form content from reviewed source material with mentor feedback.', '{"Write concise bilingual content"}', '{"Prepare draft captions","Record source links for review"}', 'hybrid', 'Varanasi', 'Varanasi', '{2,3,4}', '2027-05-15', '2027-07-01', 4, 6, 8, 8, 12, 20, 64, 160, 'unpaid', 0, null, null, 'available', 'PPO consideration depends on a later role-specific review.'),
  ('32000000-0000-4000-8000-000000000006', '31000000-0000-4000-8000-000000000006', 1, 'Quality documentation trainee', 'Assist a mentor with synthetic inspection records and safe documentation practices.', '{"Complete a supplied quality checklist"}', '{"Review mock samples","Summarize nonconformities for a mentor"}', 'onsite', 'Kanpur Nagar', 'Kanpur', '{2,3,4}', '2027-05-01', '2027-06-15', 6, 8, 8, 12, 20, 25, 120, 200, 'paid', 450000, 'month', 'monthly', 'not_available', null),
  ('32000000-0000-4000-8000-000000000007', '31000000-0000-4000-8000-000000000007', 1, 'Inventory spreadsheet intern', 'Track synthetic stock movements and identify record mismatches.', '{"Reconcile a small sample inventory"}', '{"Update a supervised sample sheet","Write a discrepancy note"}', 'hybrid', 'Kanpur Nagar', 'Kanpur', '{2,3}', '2027-05-01', '2027-07-01', 4, 6, 10, 10, 15, 20, 80, 200, 'unpaid', 0, null, null, 'not_available', null),
  ('32000000-0000-4000-8000-000000000008', '31000000-0000-4000-8000-000000000008', 1, 'Web reporting assistant', 'Build a small static report page from a reviewed synthetic dataset.', '{"Create an accessible report page"}', '{"Use semantic HTML","Document the development steps"}', 'remote', null, null, '{2,3,4}', '2027-05-15', '2027-06-30', 4, 6, 8, 10, 15, 20, 80, 160, 'paid', 500000, 'month', 'monthly', 'case_by_case', 'Considered after completion; no PPO is promised.'),
  ('32000000-0000-4000-8000-000000000009', '31000000-0000-4000-8000-000000000009', 1, 'Crop observation research intern', 'Record non-sensitive crop observations using a supervised field template.', '{"Use consistent observation categories"}', '{"Enter synthetic and mentor-approved observations","Summarize weekly patterns"}', 'hybrid', 'Gorakhpur', 'Gorakhpur', '{2,3,4}', '2027-05-01', '2027-06-15', 4, 6, 8, 8, 12, 20, 64, 160, 'paid', 250000, 'month', 'monthly', 'not_available', null),
  ('32000000-0000-4000-8000-000000000010', '31000000-0000-4000-8000-000000000010', 1, 'Agriculture data summary trainee', 'Summarize a synthetic crop and weather dataset for a research mentor.', '{"Clean a simple observation dataset"}', '{"Check missing values","Prepare a short evidence-linked summary"}', 'remote', null, null, '{3,4}', '2027-06-01', '2027-07-01', 6, 8, 8, 10, 15, 20, 120, 160, 'unpaid', 0, null, null, 'not_available', null),
  ('32000000-0000-4000-8000-000000000011', '31000000-0000-4000-8000-000000000011', 1, 'Customer research assistant', 'Organize anonymized synthetic survey responses and summarize themes.', '{"Draft neutral survey questions"}', '{"Categorize sample responses","Prepare a concise summary"}', 'remote', null, null, '{2,3,4}', '2027-05-01', '2027-06-30', 4, 6, 8, 8, 12, 20, 64, 160, 'paid', 300000, 'month', 'monthly', 'available', 'Considered only against written role criteria after completion.'),
  ('32000000-0000-4000-8000-000000000012', '31000000-0000-4000-8000-000000000012', 1, 'Nonprofit operations trainee', 'Support a mentor with documented process notes and public information research.', '{"Map a simple administrative process"}', '{"Organize synthetic records","Prepare a mentor-reviewed handoff note"}', 'hybrid', 'Jhansi', 'Jhansi', '{2,3,4}', '2027-05-15', '2027-07-01', 4, 6, 8, 10, 15, 20, 80, 160, 'unpaid', 0, null, null, 'not_available', null)
on conflict (id) do nothing;

update public.internships as internship
set current_terms_version_id = terms.id
from public.internship_terms_versions as terms
where terms.internship_id = internship.id and terms.version_number = 1
  and internship.current_terms_version_id is null;

insert into public.internship_skill_requirements
  (internship_terms_version_id, skill_id, is_required, is_trainable, weight)
values
  ('32000000-0000-4000-8000-000000000001', 'excel.basic', true, false, 1),
  ('32000000-0000-4000-8000-000000000001', 'ledger.classify', true, true, 0.9),
  ('32000000-0000-4000-8000-000000000001', 'reporting.basic', false, true, 0.7),
  ('32000000-0000-4000-8000-000000000002', 'excel.basic', true, true, 1),
  ('32000000-0000-4000-8000-000000000002', 'ledger.classify', false, true, 0.8),
  ('32000000-0000-4000-8000-000000000003', 'tally.entry', false, true, 1),
  ('32000000-0000-4000-8000-000000000004', 'market.research', true, true, 1),
  ('32000000-0000-4000-8000-000000000004', 'social.analytics', false, true, 0.8),
  ('32000000-0000-4000-8000-000000000005', 'copywriting.basic', true, true, 1),
  ('32000000-0000-4000-8000-000000000005', 'summary.write', false, true, 0.8),
  ('32000000-0000-4000-8000-000000000006', 'quality.checklist', true, true, 1),
  ('32000000-0000-4000-8000-000000000006', 'safety.basics', true, false, 0.9),
  ('32000000-0000-4000-8000-000000000007', 'inventory.track', true, true, 1),
  ('32000000-0000-4000-8000-000000000007', 'excel.basic', false, true, 0.8),
  ('32000000-0000-4000-8000-000000000008', 'web.html', true, true, 1),
  ('32000000-0000-4000-8000-000000000008', 'web.css', false, true, 0.8),
  ('32000000-0000-4000-8000-000000000009', 'field.notes', true, true, 1),
  ('32000000-0000-4000-8000-000000000009', 'crop.data', false, true, 0.8),
  ('32000000-0000-4000-8000-000000000010', 'data.cleaning', true, true, 1),
  ('32000000-0000-4000-8000-000000000010', 'reporting.basic', false, true, 0.8),
  ('32000000-0000-4000-8000-000000000011', 'survey.design', true, true, 1),
  ('32000000-0000-4000-8000-000000000011', 'customer.communication', false, true, 0.8),
  ('32000000-0000-4000-8000-000000000012', 'process.map', true, true, 1),
  ('32000000-0000-4000-8000-000000000012', 'source.evaluate', false, true, 0.8)
on conflict (internship_terms_version_id, skill_id) do nothing;
