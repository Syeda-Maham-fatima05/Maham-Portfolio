-- =============================================================================
-- 003_seed_existing_portfolio.sql
-- Migrates 100% of existing hardcoded portfolio content into Supabase tables.
-- Safe to run multiple times (uses deterministic UUIDs + ON CONFLICT DO NOTHING).
-- Run this THIRD in Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Profile
INSERT INTO public.profiles (
    id, full_name, brand_name, headline, subheadline,
    intro_primary, intro_secondary, portrait_url, email, university,
    cv_title, cv_url, contact_heading, contact_tagline
) VALUES (
    '00000000-0000-4000-8000-000000000001',
    'SYEDA MAHAM FATIMA',
    'MAHAM',
    'Developer • Designer • Engineer',
    '💻 Developer • 🎨 Designer • ⚡ Problem Solver',
    'I design and build smart systems, scalable web apps, and visually engaging digital experiences.',
    'Blending engineering logic with creative design to solve real-world problems.',
    '/static/maham.png',
    'syedamahamf901@gmail.com',
    'NED University',
    '📄 View My CV',
    '/static/pdfs/cv.pdf',
    'Get In Touch',
    'Have a project in mind? Let''s build something awesome together.'
) ON CONFLICT (id) DO NOTHING;

-- 2. Social Links
INSERT INTO public.social_links (id, platform, label, url, icon, display_order, is_published) VALUES
    ('00000000-0000-4000-8001-000000000001', 'github',   'GitHub',   'https://github.com/Syeda-Maham-fatima05', '💻', 1, TRUE),
    ('00000000-0000-4000-8001-000000000002', 'linkedin', 'LinkedIn', 'https://www.linkedin.com/in/maham-fatima-b1302a338?utm_source=share_via&utm_content=profile&utm_medium=member_android', '👔', 2, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 3. Projects (Highlighted + Software + Hardware + Graphic Design)
INSERT INTO public.projects (
    id, title, description, category, technologies,
    thumbnail_url, thumbnail_filter, github_url, live_demo_url,
    demo_video_url, demo_pictures_url, pdf_url, action_label,
    is_featured, status, display_order
) VALUES
    -- Highlighted Project (edit description/images/links in Admin Dashboard)
    (
        '00000000-0000-4000-8002-000000000001',
        'AI Vision Glasses',
        '[Add your AI Vision Glasses project description here.]',
        'highlighted',
        ARRAY[]::TEXT[],
        '', '', '', '', '', '', '', 'GitHub',
        TRUE, 'published', 1
    ),
    -- Software Projects
    (
        '00000000-0000-4000-8002-000000000101',
        'Database Management System (Python)',
        'Developed a Python-based Database Management System supporting custom database creation, record insertion, updating, deletion, and retrieval through a command-line interface.',
        'software',
        ARRAY['Python', 'CLI', 'DBMS'],
        '/static/projects/dbms.png', '',
        'https://github.com/Syeda-Maham-fatima05/Database_Management_System', '', '', '', '', 'GitHub',
        FALSE, 'published', 1
    ),
    (
        '00000000-0000-4000-8002-000000000102',
        'Car Rental System (OOP):',
        'Built an object-oriented Car Rental System in Python with user/admin management, vehicle booking, rental processing, and data persistence features.',
        'software',
        ARRAY['Python', 'OOP'],
        '/static/projects/car.png', '',
        'https://github.com/Syeda-Maham-fatima05/Car_Rental_System', '', '', '', '', 'GitHub',
        FALSE, 'published', 2
    ),
    (
        '00000000-0000-4000-8002-000000000103',
        'BitSquash – File Compression Tool (DSA)',
        'Designed and implemented a file compression tool using Data Structures and Algorithms, reducing file size through efficient encoding and decoding techniques.',
        'software',
        ARRAY['Python', 'DSA'],
        '/static/projects/compression.png', '',
        'https://github.com/Syeda-Maham-fatima05/Bit-Squash-Compression-Tool', '', '', '', '', 'GitHub',
        FALSE, 'published', 3
    ),
    (
        '00000000-0000-4000-8002-000000000104',
        'Catering Management System(DBMS)',
        'Developed a catering management system to handle event bookings, menu selection, order management, and billing efficiently using SQL(Oracle)',
        'software',
        ARRAY['SQL', 'Oracle', 'DBMS'],
        '/static/projects/dbms.png', '',
        'https://github.com/Syeda-Maham-fatima05/Catering_Management_System', '', '', '', '', 'GitHub',
        FALSE, 'published', 4
    ),
    (
        '00000000-0000-4000-8002-000000000105',
        '2048 Online Game',
        'Designed and developed a Python-based 2048 puzzle game featuring interactive gameplay, score tracking, and grid-based logic.',
        'software',
        ARRAY['Python', 'Flask', 'JavaScript'],
        '/static/projects/2048.png', '',
        'https://github.com/Syeda-Maham-fatima05/2048_Online_Game', '', '', '', '', 'GitHub',
        FALSE, 'published', 5
    ),
    (
        '00000000-0000-4000-8002-000000000106',
        'Digital Guitar Sound Synthesis System',
        'Built a digital guitar sound synthesis system that generates realistic guitar tones using signal processing and sound synthesis techniques.',
        'software',
        ARRAY['Signal Processing', 'DSP'],
        '/static/projects/sns.png', 'hue-rotate(200deg)',
        'https://github.com/Syeda-Maham-fatima05/Digital_Guitar_Sound_Synthesis_System', '', '', '', '', 'GitHub',
        FALSE, 'published', 6
    ),
    -- Hardware Projects
    (
        '00000000-0000-4000-8002-000000000201',
        'AC To DC Conversion',
        'Designed and implemented an AC-to-DC power conversion circuit using rectification and filtering techniques to provide stable DC output.',
        'hardware',
        ARRAY['Electronics', 'Power Supply'],
        '/static/projects/acdc.png', '',
        '', '', '', '', '/static/pdfs/AC TO DC (1).pdf', 'View PDF',
        FALSE, 'published', 1
    ),
    (
        '00000000-0000-4000-8002-000000000202',
        'Heat Sensor Circuit',
        'Developed a temperature monitoring system using heat sensors for real-time temperature detection and measurement.',
        'hardware',
        ARRAY['Sensors', 'Electronics'],
        '/static/projects/fire.png', '',
        '', '', '', '', '/static/pdfs/Heat Sensor Circuit Report (1).pdf', 'View PDF',
        FALSE, 'published', 2
    ),
    (
        '00000000-0000-4000-8002-000000000203',
        'Wireless Energy Transmission',
        'Built a wireless power transmission system based on electromagnetic induction to transfer electrical energy without physical connections.',
        'hardware',
        ARRAY['Circuit Theory', 'Electromagnetism'],
        '/static/projects/wireless.png', '',
        '', '', '', '', '/static/pdfs/CIRCUIT THEORY (1).pdf', 'View PDF',
        FALSE, 'published', 3
    ),
    (
        '00000000-0000-4000-8002-000000000204',
        'Sequence Detector',
        'Designed and implemented a sequence detector using finite state machine (FSM) concepts to identify specific input bit patterns using hardware components.',
        'hardware',
        ARRAY['FSM', 'Digital Logic'],
        '/static/projects/sequence.png', '',
        '', '', '', '', '/static/pdfs/SEQUENCE DETECTOR (1).pdf', 'View PDF',
        FALSE, 'published', 4
    ),
    (
        '00000000-0000-4000-8002-000000000205',
        'Processor Design',
        'Designed a basic processor architecture including instruction execution, control unit operations, and data path components using digital logic principles.',
        'hardware',
        ARRAY['Computer Architecture', 'Digital Logic'],
        '/static/projects/processor.jpg', 'hue-rotate(90deg)',
        '', '', '', '', '/static/pdfs/COD.pdf', 'View PDF',
        FALSE, 'published', 5
    ),
    -- Graphic Designing links
    (
        '00000000-0000-4000-8002-000000000301',
        'Pictures',
        'Emotes • Banners • Posters • Logos',
        'graphic_design',
        ARRAY['Graphic Design'],
        '/static/projects/picture.png', '',
        '', '/pictures', '', '', '', 'View',
        FALSE, 'published', 1
    ),
    (
        '00000000-0000-4000-8002-000000000302',
        'Videos',
        'Animated & Motion Design Work',
        'graphic_design',
        ARRAY['Motion Design'],
        '/static/projects/video.png', '',
        '', '/videos', '', '', '', 'View',
        FALSE, 'published', 2
    )
ON CONFLICT (id) DO NOTHING;

-- 4. Skills
INSERT INTO public.skills (id, name, category, proficiency, icon, display_order, is_published) VALUES
    ('00000000-0000-4000-8003-000000000001', 'Programming in Python',              'Programming', 90,  '🐍', 1,  TRUE),
    ('00000000-0000-4000-8003-000000000002', 'Object Oriented Programming',        'Programming', 80,  '⚙️', 2,  TRUE),
    ('00000000-0000-4000-8003-000000000003', 'Data Structures & Algorithms',       'Computer Science', 80, '📊', 3, TRUE),
    ('00000000-0000-4000-8003-000000000004', 'Database Management System',         'Computer Science', 70, '🗄️', 4, TRUE),
    ('00000000-0000-4000-8003-000000000005', 'Problem Solving & Logical Thinking', 'Core Strengths', 100, '🧠', 5, TRUE),
    ('00000000-0000-4000-8003-000000000006', 'Electronics & Electrical Concepts',  'Engineering', 90, '⚡', 6, TRUE),
    ('00000000-0000-4000-8003-000000000007', 'Microsoft Office',                   'Productivity', 100, '📑', 7, TRUE),
    ('00000000-0000-4000-8003-000000000008', 'Graphic Designing',                  'Design', 70, '🎨', 8, TRUE),
    ('00000000-0000-4000-8003-000000000009', 'Analytical & Critical Thinking',     'Core Strengths', 70, '🔍', 9, TRUE),
    ('00000000-0000-4000-8003-000000000010', 'Computer Organization & Design',     'Engineering', 80, '🖥️', 10, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 5. Education
INSERT INTO public.education (id, institution, degree, start_date, end_date, grade, description, display_order, is_published) VALUES
    ('00000000-0000-4000-8004-000000000001', 'NED University',       'Computer Information Systems Engineering', '2024', 'Present', 'Grade: 3.74 CGPA', '', 1, TRUE),
    ('00000000-0000-4000-8004-000000000002', 'BAMM PECHS College',   'Intermediate - Pre Engineering',           '2022', '2024',    'Grade: 82%',       '', 2, TRUE),
    ('00000000-0000-4000-8004-000000000003', 'The Educators, Malir', 'Matriculation - Biology Science',          '2020', '2022',    'Grade: 94%',       '', 3, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 6. Documents (existing PDFs preserved; upload to Supabase Storage or replace with Drive links anytime)
INSERT INTO public.documents (
    id, title, description, category, source_type, file_url, external_url, storage_bucket, storage_path, is_public, display_order
) VALUES
    ('00000000-0000-4000-8005-000000000001', 'Curriculum Vitae (CV)',            'Resume / CV document',                         'cv',      'upload', '/static/pdfs/cv.pdf', '', '', '', TRUE, 1),
    ('00000000-0000-4000-8005-000000000002', 'AC To DC Conversion Report',       'Hardware project report PDF',                  'report',  'upload', '/static/pdfs/AC TO DC (1).pdf', '', '', '', TRUE, 2),
    ('00000000-0000-4000-8005-000000000003', 'Heat Sensor Circuit Report',       'Temperature monitoring circuit report PDF',    'report',  'upload', '/static/pdfs/Heat Sensor Circuit Report (1).pdf', '', '', '', TRUE, 3),
    ('00000000-0000-4000-8005-000000000004', 'Wireless Energy Transmission PDF', 'Circuit theory report PDF',                    'report',  'upload', '/static/pdfs/CIRCUIT THEORY (1).pdf', '', '', '', TRUE, 4),
    ('00000000-0000-4000-8005-000000000005', 'Sequence Detector Report',         'FSM sequence detector hardware report PDF',    'report',  'upload', '/static/pdfs/SEQUENCE DETECTOR (1).pdf', '', '', '', TRUE, 5),
    ('00000000-0000-4000-8005-000000000006', 'Processor Design (COD) Report',    'Computer Organization & Design project PDF',   'report',  'upload', '/static/pdfs/COD.pdf', '', '', '', TRUE, 6)
ON CONFLICT (id) DO NOTHING;
