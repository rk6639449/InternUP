-- Phase 4.2: add catalog metadata and seed Kasauti's curated internship taxonomy.
alter table public.skill_categories
  add column is_active boolean not null default true,
  add column display_order integer not null default 0;

alter table public.skills drop constraint skills_name_check;
alter table public.skills add constraint skills_name_check
  check (length(btrim(name)) between 1 and 120);

alter table public.skill_aliases
  alter column language_code drop not null,
  add column normalized_alias text generated always as
    (lower(btrim(normalize(alias_text, NFKC)))) stored;

-- BEGIN CATALOG SEED
insert into public.skill_categories (slug, name, display_order)
values
  ('software-web-development', 'Software & Web Development', 1),
  ('ai-machine-learning-data-science', 'AI, Machine Learning & Data Science', 2),
  ('data-analytics-business-intelligence', 'Data Analytics & Business Intelligence', 3),
  ('cloud-devops-cybersecurity', 'Cloud, DevOps & Cybersecurity', 4),
  ('mobile-app-development', 'Mobile App Development', 5),
  ('ui-ux-graphic-design', 'UI/UX & Graphic Design', 6),
  ('digital-marketing-social-media', 'Digital Marketing & Social Media', 7),
  ('accounting-finance-banking', 'Accounting, Finance & Banking', 8),
  ('business-management-hr', 'Business, Management & HR', 9),
  ('sales-retail-customer-service', 'Sales, Retail & Customer Service', 10),
  ('mechanical-manufacturing-engineering', 'Mechanical & Manufacturing Engineering', 11),
  ('electrical-electronics-iot', 'Electrical, Electronics & IoT', 12),
  ('civil-engineering-architecture', 'Civil Engineering & Architecture', 13),
  ('agriculture-food-environment', 'Agriculture, Food & Environment', 14),
  ('healthcare-biotechnology-life-sciences', 'Healthcare, Biotechnology & Life Sciences', 15),
  ('education-research-training', 'Education, Research & Training', 16),
  ('media-content-communication', 'Media, Content & Communication', 17),
  ('legal-social-work-public-policy', 'Legal, Social Work & Public Policy', 18),
  ('logistics-hospitality-tourism', 'Logistics, Hospitality & Tourism', 19),
  ('textile-fashion-handicrafts', 'Textile, Fashion & Handicrafts', 20),
  ('professional-soft-skills', 'Professional & Soft Skills', 21)
on conflict (slug) do update
set name = excluded.name, display_order = excluded.display_order, is_active = true;

-- Existing demo identities and references are retained outside new selections.
update public.skill_categories set is_active = false
where slug in ('synthetic-foundations', 'synthetic-workplace');

insert into public.skills (id, category_id, name)
select seed.id, category.id, seed.name
from (values
  ('c', 'software-web-development', 'C'),
  ('cpp', 'software-web-development', 'C++'),
  ('java', 'software-web-development', 'Java'),
  ('python.basic', 'software-web-development', 'Python'),
  ('javascript', 'software-web-development', 'JavaScript'),
  ('typescript', 'software-web-development', 'TypeScript'),
  ('csharp', 'software-web-development', 'C#'),
  ('php', 'software-web-development', 'PHP'),
  ('web.html', 'software-web-development', 'HTML'),
  ('web.css', 'software-web-development', 'CSS'),
  ('react', 'software-web-development', 'React'),
  ('next-js', 'software-web-development', 'Next.js'),
  ('angular', 'software-web-development', 'Angular'),
  ('vue-js', 'software-web-development', 'Vue.js'),
  ('node-js', 'software-web-development', 'Node.js'),
  ('express-js', 'software-web-development', 'Express.js'),
  ('django', 'software-web-development', 'Django'),
  ('flask', 'software-web-development', 'Flask'),
  ('spring-boot', 'software-web-development', 'Spring Boot'),
  ('rest-apis', 'software-web-development', 'REST APIs'),
  ('git.workflow', 'software-web-development', 'Git'),
  ('github', 'software-web-development', 'GitHub'),
  ('software-testing', 'software-web-development', 'Software Testing'),
  ('debugging', 'software-web-development', 'Debugging'),
  ('data-structures-and-algorithms', 'software-web-development', 'Data Structures and Algorithms'),
  ('machine-learning', 'ai-machine-learning-data-science', 'Machine Learning'),
  ('deep-learning', 'ai-machine-learning-data-science', 'Deep Learning'),
  ('natural-language-processing', 'ai-machine-learning-data-science', 'Natural Language Processing'),
  ('computer-vision', 'ai-machine-learning-data-science', 'Computer Vision'),
  ('generative-ai', 'ai-machine-learning-data-science', 'Generative AI'),
  ('prompt-engineering', 'ai-machine-learning-data-science', 'Prompt Engineering'),
  ('large-language-models', 'ai-machine-learning-data-science', 'Large Language Models'),
  ('tensorflow', 'ai-machine-learning-data-science', 'TensorFlow'),
  ('pytorch', 'ai-machine-learning-data-science', 'PyTorch'),
  ('scikit-learn', 'ai-machine-learning-data-science', 'Scikit-learn'),
  ('pandas', 'ai-machine-learning-data-science', 'Pandas'),
  ('numpy', 'ai-machine-learning-data-science', 'NumPy'),
  ('data-preprocessing', 'ai-machine-learning-data-science', 'Data Preprocessing'),
  ('feature-engineering', 'ai-machine-learning-data-science', 'Feature Engineering'),
  ('model-evaluation', 'ai-machine-learning-data-science', 'Model Evaluation'),
  ('opencv', 'ai-machine-learning-data-science', 'OpenCV'),
  ('mlops', 'ai-machine-learning-data-science', 'MLOps'),
  ('microsoft-excel', 'data-analytics-business-intelligence', 'Microsoft Excel'),
  ('google-sheets', 'data-analytics-business-intelligence', 'Google Sheets'),
  ('sql.query', 'data-analytics-business-intelligence', 'SQL'),
  ('power-bi', 'data-analytics-business-intelligence', 'Power BI'),
  ('tableau', 'data-analytics-business-intelligence', 'Tableau'),
  ('data.cleaning', 'data-analytics-business-intelligence', 'Data Cleaning'),
  ('data-visualization', 'data-analytics-business-intelligence', 'Data Visualization'),
  ('statistical-analysis', 'data-analytics-business-intelligence', 'Statistical Analysis'),
  ('exploratory-data-analysis', 'data-analytics-business-intelligence', 'Exploratory Data Analysis'),
  ('dashboard-development', 'data-analytics-business-intelligence', 'Dashboard Development'),
  ('business-reporting', 'data-analytics-business-intelligence', 'Business Reporting'),
  ('data-interpretation', 'data-analytics-business-intelligence', 'Data Interpretation'),
  ('google-looker-studio', 'data-analytics-business-intelligence', 'Google Looker Studio'),
  ('etl', 'data-analytics-business-intelligence', 'ETL'),
  ('forecasting', 'data-analytics-business-intelligence', 'Forecasting'),
  ('linux', 'cloud-devops-cybersecurity', 'Linux'),
  ('bash', 'cloud-devops-cybersecurity', 'Bash'),
  ('aws', 'cloud-devops-cybersecurity', 'AWS'),
  ('microsoft-azure', 'cloud-devops-cybersecurity', 'Microsoft Azure'),
  ('google-cloud', 'cloud-devops-cybersecurity', 'Google Cloud'),
  ('docker', 'cloud-devops-cybersecurity', 'Docker'),
  ('kubernetes', 'cloud-devops-cybersecurity', 'Kubernetes'),
  ('ci-cd', 'cloud-devops-cybersecurity', 'CI/CD'),
  ('networking', 'cloud-devops-cybersecurity', 'Networking'),
  ('network-security', 'cloud-devops-cybersecurity', 'Network Security'),
  ('ethical-hacking', 'cloud-devops-cybersecurity', 'Ethical Hacking'),
  ('vulnerability-assessment', 'cloud-devops-cybersecurity', 'Vulnerability Assessment'),
  ('web-security', 'cloud-devops-cybersecurity', 'Web Security'),
  ('identity-and-access-management', 'cloud-devops-cybersecurity', 'Identity and Access Management'),
  ('system-administration', 'cloud-devops-cybersecurity', 'System Administration'),
  ('cloud-deployment', 'cloud-devops-cybersecurity', 'Cloud Deployment'),
  ('android-development', 'mobile-app-development', 'Android Development'),
  ('kotlin', 'mobile-app-development', 'Kotlin'),
  ('swift', 'mobile-app-development', 'Swift'),
  ('ios-development', 'mobile-app-development', 'iOS Development'),
  ('flutter', 'mobile-app-development', 'Flutter'),
  ('dart', 'mobile-app-development', 'Dart'),
  ('react-native', 'mobile-app-development', 'React Native'),
  ('firebase', 'mobile-app-development', 'Firebase'),
  ('mobile-ui-development', 'mobile-app-development', 'Mobile UI Development'),
  ('mobile-app-testing', 'mobile-app-development', 'Mobile App Testing'),
  ('mobile-api-integration', 'mobile-app-development', 'Mobile API Integration'),
  ('figma', 'ui-ux-graphic-design', 'Figma'),
  ('adobe-photoshop', 'ui-ux-graphic-design', 'Adobe Photoshop'),
  ('adobe-illustrator', 'ui-ux-graphic-design', 'Adobe Illustrator'),
  ('canva', 'ui-ux-graphic-design', 'Canva'),
  ('ui-design', 'ui-ux-graphic-design', 'UI Design'),
  ('ux-research', 'ui-ux-graphic-design', 'UX Research'),
  ('wireframing', 'ui-ux-graphic-design', 'Wireframing'),
  ('prototyping', 'ui-ux-graphic-design', 'Prototyping'),
  ('interaction-design', 'ui-ux-graphic-design', 'Interaction Design'),
  ('typography', 'ui-ux-graphic-design', 'Typography'),
  ('design-systems', 'ui-ux-graphic-design', 'Design Systems'),
  ('visual-communication', 'ui-ux-graphic-design', 'Visual Communication'),
  ('branding', 'ui-ux-graphic-design', 'Branding'),
  ('usability-testing', 'ui-ux-graphic-design', 'Usability Testing'),
  ('accessibility-design', 'ui-ux-graphic-design', 'Accessibility Design'),
  ('seo', 'digital-marketing-social-media', 'SEO'),
  ('sem', 'digital-marketing-social-media', 'SEM'),
  ('google-ads', 'digital-marketing-social-media', 'Google Ads'),
  ('meta-ads', 'digital-marketing-social-media', 'Meta Ads'),
  ('google-analytics', 'digital-marketing-social-media', 'Google Analytics'),
  ('social-media-management', 'digital-marketing-social-media', 'Social Media Management'),
  ('content-strategy', 'digital-marketing-social-media', 'Content Strategy'),
  ('email-marketing', 'digital-marketing-social-media', 'Email Marketing'),
  ('keyword-research', 'digital-marketing-social-media', 'Keyword Research'),
  ('campaign-management', 'digital-marketing-social-media', 'Campaign Management'),
  ('copywriting.basic', 'digital-marketing-social-media', 'Copywriting'),
  ('marketing-analytics', 'digital-marketing-social-media', 'Marketing Analytics'),
  ('affiliate-marketing', 'digital-marketing-social-media', 'Affiliate Marketing'),
  ('e-commerce-marketing', 'digital-marketing-social-media', 'E-commerce Marketing'),
  ('community-management', 'digital-marketing-social-media', 'Community Management'),
  ('bookkeeping', 'accounting-finance-banking', 'Bookkeeping'),
  ('financial-accounting', 'accounting-finance-banking', 'Financial Accounting'),
  ('tally', 'accounting-finance-banking', 'Tally'),
  ('gst.basics', 'accounting-finance-banking', 'GST Basics'),
  ('taxation', 'accounting-finance-banking', 'Taxation'),
  ('financial-analysis', 'accounting-finance-banking', 'Financial Analysis'),
  ('budgeting', 'accounting-finance-banking', 'Budgeting'),
  ('financial-modelling', 'accounting-finance-banking', 'Financial Modelling'),
  ('auditing-fundamentals', 'accounting-finance-banking', 'Auditing Fundamentals'),
  ('bank-reconciliation', 'accounting-finance-banking', 'Bank Reconciliation'),
  ('accounts-payable', 'accounting-finance-banking', 'Accounts Payable'),
  ('accounts-receivable', 'accounting-finance-banking', 'Accounts Receivable'),
  ('financial-reporting', 'accounting-finance-banking', 'Financial Reporting'),
  ('investment-research', 'accounting-finance-banking', 'Investment Research'),
  ('insurance-fundamentals', 'accounting-finance-banking', 'Insurance Fundamentals'),
  ('payroll', 'accounting-finance-banking', 'Payroll'),
  ('business-analysis', 'business-management-hr', 'Business Analysis'),
  ('project-management', 'business-management-hr', 'Project Management'),
  ('human-resource-management', 'business-management-hr', 'Human Resource Management'),
  ('recruitment', 'business-management-hr', 'Recruitment'),
  ('market.research', 'business-management-hr', 'Market Research'),
  ('operations-management', 'business-management-hr', 'Operations Management'),
  ('business-development', 'business-management-hr', 'Business Development'),
  ('entrepreneurship', 'business-management-hr', 'Entrepreneurship'),
  ('business-planning', 'business-management-hr', 'Business Planning'),
  ('documentation', 'business-management-hr', 'Documentation'),
  ('process-improvement', 'business-management-hr', 'Process Improvement'),
  ('performance-reporting', 'business-management-hr', 'Performance Reporting'),
  ('business-communication', 'business-management-hr', 'Business Communication'),
  ('event-management', 'business-management-hr', 'Event Management'),
  ('negotiation', 'business-management-hr', 'Negotiation'),
  ('lead-generation', 'sales-retail-customer-service', 'Lead Generation'),
  ('sales', 'sales-retail-customer-service', 'Sales'),
  ('customer-relationship-management', 'sales-retail-customer-service', 'Customer Relationship Management'),
  ('customer-service', 'sales-retail-customer-service', 'Customer Service'),
  ('telecalling', 'sales-retail-customer-service', 'Telecalling'),
  ('b2b-sales', 'sales-retail-customer-service', 'B2B Sales'),
  ('b2c-sales', 'sales-retail-customer-service', 'B2C Sales'),
  ('retail-operations', 'sales-retail-customer-service', 'Retail Operations'),
  ('product-demonstration', 'sales-retail-customer-service', 'Product Demonstration'),
  ('customer-support', 'sales-retail-customer-service', 'Customer Support'),
  ('inventory-management', 'sales-retail-customer-service', 'Inventory Management'),
  ('merchandising', 'sales-retail-customer-service', 'Merchandising'),
  ('order-processing', 'sales-retail-customer-service', 'Order Processing'),
  ('e-commerce-operations', 'sales-retail-customer-service', 'E-commerce Operations'),
  ('autocad', 'mechanical-manufacturing-engineering', 'AutoCAD'),
  ('solidworks', 'mechanical-manufacturing-engineering', 'SolidWorks'),
  ('catia', 'mechanical-manufacturing-engineering', 'CATIA'),
  ('fusion-360', 'mechanical-manufacturing-engineering', 'Fusion 360'),
  ('mechanical-design', 'mechanical-manufacturing-engineering', 'Mechanical Design'),
  ('engineering-drawing', 'mechanical-manufacturing-engineering', 'Engineering Drawing'),
  ('cnc-fundamentals', 'mechanical-manufacturing-engineering', 'CNC Fundamentals'),
  ('manufacturing-processes', 'mechanical-manufacturing-engineering', 'Manufacturing Processes'),
  ('quality-control', 'mechanical-manufacturing-engineering', 'Quality Control'),
  ('quality-assurance', 'mechanical-manufacturing-engineering', 'Quality Assurance'),
  ('lean-manufacturing', 'mechanical-manufacturing-engineering', 'Lean Manufacturing'),
  ('production-planning', 'mechanical-manufacturing-engineering', 'Production Planning'),
  ('industrial-safety', 'mechanical-manufacturing-engineering', 'Industrial Safety'),
  ('machine-maintenance', 'mechanical-manufacturing-engineering', 'Machine Maintenance'),
  ('material-science', 'mechanical-manufacturing-engineering', 'Material Science'),
  ('3d-printing', 'mechanical-manufacturing-engineering', '3D Printing'),
  ('circuit-design', 'electrical-electronics-iot', 'Circuit Design'),
  ('pcb-design', 'electrical-electronics-iot', 'PCB Design'),
  ('arduino', 'electrical-electronics-iot', 'Arduino'),
  ('raspberry-pi', 'electrical-electronics-iot', 'Raspberry Pi'),
  ('embedded-systems', 'electrical-electronics-iot', 'Embedded Systems'),
  ('internet-of-things', 'electrical-electronics-iot', 'Internet of Things'),
  ('matlab', 'electrical-electronics-iot', 'MATLAB'),
  ('simulink', 'electrical-electronics-iot', 'Simulink'),
  ('plc-programming', 'electrical-electronics-iot', 'PLC Programming'),
  ('sensors-and-actuators', 'electrical-electronics-iot', 'Sensors and Actuators'),
  ('electrical-machines', 'electrical-electronics-iot', 'Electrical Machines'),
  ('power-systems', 'electrical-electronics-iot', 'Power Systems'),
  ('electronics-testing', 'electrical-electronics-iot', 'Electronics Testing'),
  ('microcontrollers', 'electrical-electronics-iot', 'Microcontrollers'),
  ('robotics', 'electrical-electronics-iot', 'Robotics'),
  ('industrial-automation', 'electrical-electronics-iot', 'Industrial Automation'),
  ('revit', 'civil-engineering-architecture', 'Revit'),
  ('sketchup', 'civil-engineering-architecture', 'SketchUp'),
  ('staad-pro', 'civil-engineering-architecture', 'STAAD.Pro'),
  ('structural-analysis', 'civil-engineering-architecture', 'Structural Analysis'),
  ('quantity-estimation', 'civil-engineering-architecture', 'Quantity Estimation'),
  ('surveying', 'civil-engineering-architecture', 'Surveying'),
  ('construction-management', 'civil-engineering-architecture', 'Construction Management'),
  ('building-information-modelling', 'civil-engineering-architecture', 'Building Information Modelling'),
  ('site-documentation', 'civil-engineering-architecture', 'Site Documentation'),
  ('material-testing', 'civil-engineering-architecture', 'Material Testing'),
  ('construction-safety', 'civil-engineering-architecture', 'Construction Safety'),
  ('architectural-drafting', 'civil-engineering-architecture', 'Architectural Drafting'),
  ('gis', 'civil-engineering-architecture', 'Geographic Information Systems'),
  ('agronomy', 'agriculture-food-environment', 'Agronomy'),
  ('soil-testing', 'agriculture-food-environment', 'Soil Testing'),
  ('crop-management', 'agriculture-food-environment', 'Crop Management'),
  ('horticulture', 'agriculture-food-environment', 'Horticulture'),
  ('irrigation-management', 'agriculture-food-environment', 'Irrigation Management'),
  ('organic-farming', 'agriculture-food-environment', 'Organic Farming'),
  ('agricultural-research', 'agriculture-food-environment', 'Agricultural Research'),
  ('food-processing', 'agriculture-food-environment', 'Food Processing'),
  ('food-safety', 'agriculture-food-environment', 'Food Safety'),
  ('environmental-monitoring', 'agriculture-food-environment', 'Environmental Monitoring'),
  ('waste-management', 'agriculture-food-environment', 'Waste Management'),
  ('sustainability', 'agriculture-food-environment', 'Sustainability'),
  ('renewable-energy-fundamentals', 'agriculture-food-environment', 'Renewable Energy Fundamentals'),
  ('dairy-management', 'agriculture-food-environment', 'Dairy Management'),
  ('agricultural-marketing', 'agriculture-food-environment', 'Agricultural Marketing'),
  ('laboratory-safety', 'healthcare-biotechnology-life-sciences', 'Laboratory Safety'),
  ('microbiology', 'healthcare-biotechnology-life-sciences', 'Microbiology'),
  ('biotechnology', 'healthcare-biotechnology-life-sciences', 'Biotechnology'),
  ('biochemistry', 'healthcare-biotechnology-life-sciences', 'Biochemistry'),
  ('sample-handling', 'healthcare-biotechnology-life-sciences', 'Sample Handling'),
  ('laboratory-documentation', 'healthcare-biotechnology-life-sciences', 'Laboratory Documentation'),
  ('clinical-research-fundamentals', 'healthcare-biotechnology-life-sciences', 'Clinical Research Fundamentals'),
  ('medical-records-management', 'healthcare-biotechnology-life-sciences', 'Medical Records Management'),
  ('healthcare-administration', 'healthcare-biotechnology-life-sciences', 'Healthcare Administration'),
  ('bioinformatics', 'healthcare-biotechnology-life-sciences', 'Bioinformatics'),
  ('scientific-literature-review', 'healthcare-biotechnology-life-sciences', 'Scientific Literature Review'),
  ('pharmaceutical-quality-control', 'healthcare-biotechnology-life-sciences', 'Pharmaceutical Quality Control'),
  ('public-health-research', 'healthcare-biotechnology-life-sciences', 'Public Health Research'),
  ('medical-terminology', 'healthcare-biotechnology-life-sciences', 'Medical Terminology'),
  ('teaching', 'education-research-training', 'Teaching'),
  ('tutoring', 'education-research-training', 'Tutoring'),
  ('lesson-planning', 'education-research-training', 'Lesson Planning'),
  ('curriculum-development', 'education-research-training', 'Curriculum Development'),
  ('instructional-design', 'education-research-training', 'Instructional Design'),
  ('educational-content-development', 'education-research-training', 'Educational Content Development'),
  ('research-methodology', 'education-research-training', 'Research Methodology'),
  ('academic-writing', 'education-research-training', 'Academic Writing'),
  ('literature-review', 'education-research-training', 'Literature Review'),
  ('survey.design', 'education-research-training', 'Survey Design'),
  ('qualitative-research', 'education-research-training', 'Qualitative Research'),
  ('quantitative-research', 'education-research-training', 'Quantitative Research'),
  ('presentation-skills', 'education-research-training', 'Presentation Skills'),
  ('student-mentoring', 'education-research-training', 'Student Mentoring'),
  ('content-writing', 'media-content-communication', 'Content Writing'),
  ('technical-writing', 'media-content-communication', 'Technical Writing'),
  ('creative-writing', 'media-content-communication', 'Creative Writing'),
  ('editing', 'media-content-communication', 'Editing'),
  ('proofreading', 'media-content-communication', 'Proofreading'),
  ('journalism', 'media-content-communication', 'Journalism'),
  ('scriptwriting', 'media-content-communication', 'Scriptwriting'),
  ('photography', 'media-content-communication', 'Photography'),
  ('videography', 'media-content-communication', 'Videography'),
  ('video-editing', 'media-content-communication', 'Video Editing'),
  ('adobe-premiere-pro', 'media-content-communication', 'Adobe Premiere Pro'),
  ('after-effects', 'media-content-communication', 'After Effects'),
  ('audio-editing', 'media-content-communication', 'Audio Editing'),
  ('translation', 'media-content-communication', 'Translation'),
  ('hindi-writing', 'media-content-communication', 'Hindi Writing'),
  ('english-writing', 'media-content-communication', 'English Writing'),
  ('public-relations', 'media-content-communication', 'Public Relations'),
  ('legal-research', 'legal-social-work-public-policy', 'Legal Research'),
  ('legal-writing', 'legal-social-work-public-policy', 'Legal Writing'),
  ('contract-review-fundamentals', 'legal-social-work-public-policy', 'Contract Review Fundamentals'),
  ('policy-research', 'legal-social-work-public-policy', 'Policy Research'),
  ('public-administration', 'legal-social-work-public-policy', 'Public Administration'),
  ('social-work', 'legal-social-work-public-policy', 'Social Work'),
  ('community-outreach', 'legal-social-work-public-policy', 'Community Outreach'),
  ('ngo-operations', 'legal-social-work-public-policy', 'NGO Operations'),
  ('social-impact-assessment', 'legal-social-work-public-policy', 'Social Impact Assessment'),
  ('report-writing', 'legal-social-work-public-policy', 'Report Writing'),
  ('field-research', 'legal-social-work-public-policy', 'Field Research'),
  ('regulatory-compliance-fundamentals', 'legal-social-work-public-policy', 'Regulatory Compliance Fundamentals'),
  ('public-policy-analysis', 'legal-social-work-public-policy', 'Public Policy Analysis'),
  ('supply-chain-management', 'logistics-hospitality-tourism', 'Supply Chain Management'),
  ('warehouse-operations', 'logistics-hospitality-tourism', 'Warehouse Operations'),
  ('procurement', 'logistics-hospitality-tourism', 'Procurement'),
  ('logistics-planning', 'logistics-hospitality-tourism', 'Logistics Planning'),
  ('dispatch-coordination', 'logistics-hospitality-tourism', 'Dispatch Coordination'),
  ('stock-management', 'logistics-hospitality-tourism', 'Stock Management'),
  ('hospitality-operations', 'logistics-hospitality-tourism', 'Hospitality Operations'),
  ('front-office-operations', 'logistics-hospitality-tourism', 'Front Office Operations'),
  ('travel-planning', 'logistics-hospitality-tourism', 'Travel Planning'),
  ('tourism-management', 'logistics-hospitality-tourism', 'Tourism Management'),
  ('guest-relations', 'logistics-hospitality-tourism', 'Guest Relations'),
  ('reservation-management', 'logistics-hospitality-tourism', 'Reservation Management'),
  ('vendor-management', 'logistics-hospitality-tourism', 'Vendor Management'),
  ('fashion-design', 'textile-fashion-handicrafts', 'Fashion Design'),
  ('textile-design', 'textile-fashion-handicrafts', 'Textile Design'),
  ('pattern-making', 'textile-fashion-handicrafts', 'Pattern Making'),
  ('garment-construction', 'textile-fashion-handicrafts', 'Garment Construction'),
  ('fabric-selection', 'textile-fashion-handicrafts', 'Fabric Selection'),
  ('apparel-merchandising', 'textile-fashion-handicrafts', 'Apparel Merchandising'),
  ('textile-quality-control', 'textile-fashion-handicrafts', 'Textile Quality Control'),
  ('handicraft-design', 'textile-fashion-handicrafts', 'Handicraft Design'),
  ('product-packaging', 'textile-fashion-handicrafts', 'Product Packaging'),
  ('product-cataloguing', 'textile-fashion-handicrafts', 'Product Cataloguing'),
  ('craft-marketing', 'textile-fashion-handicrafts', 'Craft Marketing'),
  ('sustainable-fashion', 'textile-fashion-handicrafts', 'Sustainable Fashion'),
  ('communication', 'professional-soft-skills', 'Communication'),
  ('teamwork', 'professional-soft-skills', 'Teamwork'),
  ('problem-solving', 'professional-soft-skills', 'Problem Solving'),
  ('critical-thinking', 'professional-soft-skills', 'Critical Thinking'),
  ('time-management', 'professional-soft-skills', 'Time Management'),
  ('adaptability', 'professional-soft-skills', 'Adaptability'),
  ('leadership', 'professional-soft-skills', 'Leadership'),
  ('active-listening', 'professional-soft-skills', 'Active Listening'),
  ('public-speaking', 'professional-soft-skills', 'Public Speaking'),
  ('decision-making', 'professional-soft-skills', 'Decision Making'),
  ('attention-to-detail', 'professional-soft-skills', 'Attention to Detail'),
  ('professional-email-writing', 'professional-soft-skills', 'Professional Email Writing'),
  ('workplace-ethics', 'professional-soft-skills', 'Workplace Ethics'),
  ('conflict-resolution', 'professional-soft-skills', 'Conflict Resolution'),
  ('microsoft-word', 'professional-soft-skills', 'Microsoft Word'),
  ('microsoft-powerpoint', 'professional-soft-skills', 'Microsoft PowerPoint'),
  ('english-communication', 'professional-soft-skills', 'English Communication'),
  ('hindi-communication', 'professional-soft-skills', 'Hindi Communication')
) as seed(id, category_slug, name)
join public.skill_categories category on category.slug = seed.category_slug
on conflict (id) do update
set category_id = excluded.category_id, name = excluded.name, is_active = true;

insert into public.skill_aliases (skill_id, alias_text, language_code)
values
  ('javascript', 'JS', 'en'),
  ('javascript', 'javascript', 'en'),
  ('javascript', 'जावास्क्रिप्ट', 'hi'),
  ('typescript', 'TS', 'en'),
  ('typescript', 'typescript', 'en'),
  ('react', 'ReactJS', 'en'),
  ('react', 'React.js', 'en'),
  ('react', 'React JS', 'en'),
  ('next-js', 'NextJS', 'en'),
  ('next-js', 'Next JS', 'en'),
  ('node-js', 'NodeJS', 'en'),
  ('node-js', 'Node JS', 'en'),
  ('python.basic', 'python3', 'en'),
  ('python.basic', 'पाइथन', 'hi'),
  ('python.basic', 'पायथन', 'hi'),
  ('microsoft-excel', 'Excel', 'en'),
  ('microsoft-excel', 'MS Excel', 'en'),
  ('microsoft-excel', 'एक्सेल', 'hi'),
  ('microsoft-word', 'MS Word', 'en'),
  ('microsoft-word', 'Word', 'en'),
  ('microsoft-powerpoint', 'PowerPoint', 'en'),
  ('microsoft-powerpoint', 'MS PowerPoint', 'en'),
  ('microsoft-powerpoint', 'PPT', 'en'),
  ('tally', 'Tally ERP', 'en'),
  ('tally', 'Tally Prime', 'en'),
  ('tally', 'टैली', 'hi'),
  ('gst.basics', 'GST', 'en'),
  ('gst.basics', 'GST Fundamentals', 'en'),
  ('gst.basics', 'जीएसटी', 'hi'),
  ('bookkeeping', 'Book Keeping', 'en'),
  ('bookkeeping', 'बहीखाता', 'hi'),
  ('seo', 'Search Engine Optimization', 'en'),
  ('sem', 'Search Engine Marketing', 'en'),
  ('natural-language-processing', 'NLP', 'en'),
  ('machine-learning', 'ML', 'en'),
  ('large-language-models', 'LLM', 'en'),
  ('large-language-models', 'LLMs', 'en'),
  ('internet-of-things', 'IoT', 'en'),
  ('internet-of-things', 'Internet of Things (IoT)', 'en'),
  ('customer-relationship-management', 'CRM', 'en'),
  ('human-resource-management', 'HRM', 'en'),
  ('rest-apis', 'REST API', 'en'),
  ('rest-apis', 'RESTful API', 'en'),
  ('data-structures-and-algorithms', 'DSA', 'en'),
  ('google-cloud', 'GCP', 'en'),
  ('google-cloud', 'Google Cloud Platform', 'en'),
  ('microsoft-azure', 'Azure', 'en'),
  ('aws', 'Amazon Web Services', 'en'),
  ('gis', 'GIS', 'en'),
  ('building-information-modelling', 'BIM', 'en'),
  ('building-information-modelling', 'Building Information Modeling', 'en'),
  ('communication', 'Communication Skills', 'en'),
  ('communication', 'संवाद कौशल', 'hi'),
  ('teamwork', 'Team Work', 'en'),
  ('teamwork', 'टीमवर्क', 'hi'),
  ('problem-solving', 'Problem-Solving', 'en'),
  ('cpp', 'CPP', 'en'),
  ('cpp', 'C Plus Plus', 'en'),
  ('csharp', 'C Sharp', 'en'),
  ('power-bi', 'Microsoft Power BI', 'en'),
  ('google-sheets', 'Google Spreadsheet', 'en'),
  ('exploratory-data-analysis', 'EDA', 'en'),
  ('ci-cd', 'Continuous Integration and Continuous Delivery', 'en'),
  ('scikit-learn', 'sklearn', 'en'),
  ('opencv', 'Open Computer Vision', 'en'),
  ('autocad', 'Auto CAD', 'en'),
  ('vue-js', 'VueJS', 'en'),
  ('vue-js', 'Vue', 'en'),
  ('express-js', 'ExpressJS', 'en'),
  ('express-js', 'Express', 'en'),
  ('generative-ai', 'GenAI', 'en'),
  ('ui-design', 'User Interface Design', 'en'),
  ('ux-research', 'User Experience Research', 'en'),
  ('adobe-photoshop', 'Photoshop', 'en'),
  ('adobe-illustrator', 'Illustrator', 'en'),
  ('adobe-premiere-pro', 'Premiere Pro', 'en'),
  ('identity-and-access-management', 'IAM', 'en'),
  ('etl', 'Extract Transform Load', 'en'),
  ('financial-modelling', 'Financial Modeling', 'en')
on conflict (language_code, lower(alias_text)) do update
set skill_id = excluded.skill_id, alias_text = excluded.alias_text
where skill_aliases.skill_id = excluded.skill_id;
-- END CATALOG SEED

alter policy taxonomy_read on public.skill_categories using (is_active);
alter policy aliases_read on public.skill_aliases using (
  exists (
    select 1 from public.skills s
    join public.skill_categories c on c.id = s.category_id
    where s.id = skill_id and s.is_active and c.is_active
  )
);

alter table public.student_interests
  add column skill_category_id uuid references public.skill_categories(id) on delete restrict,
  add unique (student_profile_id, skill_category_id);

-- Retain free-text interests. Associate only keys that exactly match a catalog slug.
update public.student_interests i set skill_category_id = c.id
from public.skill_categories c where c.is_active and c.slug = i.interest_key;

create table public.internship_term_categories (
  internship_terms_version_id uuid not null
    references public.internship_terms_versions(id) on delete restrict,
  skill_category_id uuid not null references public.skill_categories(id) on delete restrict,
  primary key (internship_terms_version_id, skill_category_id)
);
create index internship_term_categories_category_idx
  on public.internship_term_categories (skill_category_id, internship_terms_version_id);
alter table public.internship_term_categories enable row level security;
revoke all on public.internship_term_categories from public, anon, authenticated;
grant select on public.internship_term_categories to authenticated, service_role;
create policy internship_term_categories_read on public.internship_term_categories
  for select to authenticated using (
    exists (
      select 1 from public.internship_terms_versions t
      where t.id = internship_terms_version_id
    )
  );

create function private.validate_taxonomy_selection(p_category_ids uuid[], p_skill_ids text[])
returns void language plpgsql set search_path = pg_catalog, public as $$
begin
  if exists (
    select 1 from unnest(p_category_ids) as selected(id)
    where not exists (select 1 from public.skill_categories c where c.id = selected.id and c.is_active)
  ) or exists (
    select 1 from unnest(p_skill_ids) as selected(id)
    where not exists (
      select 1 from public.skills s join public.skill_categories c on c.id = s.category_id
      where s.id = selected.id and s.is_active and c.is_active
    )
  ) then
    raise exception 'Select active skills and categories from the catalog' using errcode = '22023';
  end if;
end;
$$;

create function public.save_student_taxonomy(p_category_ids uuid[], p_skill_ids text[])
returns void language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare
  student_id uuid := auth.uid();
begin
  if student_id is null or private.current_role() is distinct from 'student'::public.user_role then
    raise exception 'An active student account is required' using errcode = '42501';
  end if;
  if p_category_ids is null or p_skill_ids is null then
    raise exception 'Selection arrays are required' using errcode = '22023';
  end if;
  perform 1 from public.student_profiles where profile_id = student_id for update;
  if not found then
    raise exception 'A student profile is required' using errcode = '22023';
  end if;
  perform private.validate_taxonomy_selection(p_category_ids, p_skill_ids);

  delete from public.student_interests i
  using public.skill_categories c
  where i.student_profile_id = student_id and i.skill_category_id = c.id
    and c.is_active and not (c.id = any(p_category_ids));

  insert into public.student_interests (student_profile_id, interest_key, skill_category_id)
  select student_id, c.slug, c.id
  from public.skill_categories c where c.id = any(p_category_ids)
  on conflict (student_profile_id, interest_key) do update
  set skill_category_id = excluded.skill_category_id;

  delete from public.student_skills claim
  using public.skills s, public.skill_categories c
  where claim.student_profile_id = student_id and s.id = claim.skill_id and c.id = s.category_id
    and s.is_active and c.is_active and not (s.id = any(p_skill_ids));

  insert into public.student_skills (student_profile_id, skill_id)
  select student_id, s.id from public.skills s where s.id = any(p_skill_ids)
  on conflict (student_profile_id, skill_id) do nothing;
end;
$$;

create function private.check_internship_draft_taxonomy()
returns trigger language plpgsql set search_path = pg_catalog, public, private as $$
begin
  perform private.validate_taxonomy_selection(
    array(select value::uuid from jsonb_array_elements_text(coalesce(new.content->'skillCategoryIds', '[]'))),
    array(select value from jsonb_array_elements_text(coalesce(new.content->'requiredSkills', '[]'))) ||
    array(select value from jsonb_array_elements_text(coalesce(new.content->'trainableSkills', '[]')))
  );
  return new;
end;
$$;

create trigger internship_draft_catalog_selection
before insert or update of content on public.internship_drafts
for each row execute function private.check_internship_draft_taxonomy();

-- Keep the existing verification, versioning and Pakka Terms checks inside the
-- same transaction. The previous implementation is no longer callable by users.
alter function public.publish_internship_draft(uuid, jsonb) set schema private;
revoke all on function private.publish_internship_draft(uuid, jsonb)
  from public, anon, authenticated;

create function public.publish_internship_draft(p_internship_id uuid, p_terms jsonb)
returns uuid language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare
  version_id uuid;
  category_ids uuid[] := array(
    select value::uuid from jsonb_array_elements_text(coalesce(p_terms->'skill_category_ids', '[]'))
  );
begin
  if private.current_role() is distinct from 'employer'::public.user_role then
    raise exception 'An active employer account is required' using errcode = '42501';
  end if;
  perform private.validate_taxonomy_selection(
    category_ids,
    array(select value from jsonb_array_elements_text(coalesce(p_terms->'required_skill_ids', '[]'))) ||
    array(select value from jsonb_array_elements_text(coalesce(p_terms->'trainable_skill_ids', '[]')))
  );
  version_id := private.publish_internship_draft(p_internship_id, p_terms);
  insert into public.internship_term_categories (internship_terms_version_id, skill_category_id)
  select version_id, c.id from public.skill_categories c where c.id = any(category_ids);
  return version_id;
end;
$$;

revoke all on function private.validate_taxonomy_selection(uuid[], text[]),
  private.check_internship_draft_taxonomy() from public, anon, authenticated;
revoke all on function public.save_student_taxonomy(uuid[], text[]),
  public.publish_internship_draft(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_student_taxonomy(uuid[], text[]),
  public.publish_internship_draft(uuid, jsonb) to authenticated;
