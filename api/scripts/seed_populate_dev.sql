-- Development Dummy Data Seed

-- Insert Registrations
INSERT INTO registration (id, role_id, status, data) VALUES
-- Young Professionals
('dev_yp_1_reg', 'youngprofessional', 'active', '{"First Name": "Alice", "Last Name": "Young1", "Industry": "Computer and Information Technology", "Region": "North America", "Programs": "Young Professionals Career Coaching Program", "Email": "yp1@dev.ypcep.org", "Phone": "123-456-7890", "Gender": "Female", "BirthYear": "2000", "City": "New York", "StateOrProvince": "NY", "Country": "US", "Languages": "English", "EducationLevel": "College Graduate", "WorkSituation": "Employed", "GraduationDate": "2022-05-01", "Interest": "I love technology.", "Essay": "I want to grow my career in tech."}'),
('dev_yp_2_reg', 'youngprofessional', 'active', '{"First Name": "Bob", "Last Name": "Young2", "Industry": "Business and Financial", "Region": "Europe", "Programs": "Introduction to a Professional Program", "Email": "yp2@dev.ypcep.org", "Phone": "234-567-8901", "Gender": "Male", "BirthYear": "1999", "City": "London", "StateOrProvince": "LND", "Country": "GB", "Languages": "English, French", "EducationLevel": "Senior In College", "WorkSituation": "Unemployed", "GraduationDate": "2024-05-01", "Interest": "Finance is my passion.", "Essay": "This program will give me a head start."}'),
('dev_yp_3_reg', 'youngprofessional', 'active', '{"First Name": "Charlie", "Last Name": "Young3", "Industry": "Healthcare", "Region": "Asia", "Programs": "Young Professionals Career Coaching Program", "Email": "yp3@dev.ypcep.org", "Phone": "345-678-9012", "Gender": "Other", "BirthYear": "2001", "City": "Tokyo", "StateOrProvince": "TK", "Country": "JP", "Languages": "English, Japanese", "EducationLevel": "College Graduate", "WorkSituation": "Employed", "GraduationDate": "2023-05-01", "Interest": "Helping people is my goal.", "Essay": "I need mentorship."}'),
('dev_yp_4_reg', 'youngprofessional', 'active', '{"First Name": "Diana", "Last Name": "Young4", "Industry": "Education, Training, and Library", "Region": "South America", "Programs": "Young Professionals Career Coaching Program", "Email": "yp4@dev.ypcep.org", "Phone": "456-789-0123", "Gender": "Female", "BirthYear": "1998", "City": "Rio", "StateOrProvince": "RJ", "Country": "BR", "Languages": "English, Portuguese", "EducationLevel": "Post Graduate Work", "WorkSituation": "Employed", "GraduationDate": "2024-12-01", "Interest": "Education reforms.", "Essay": "Looking for guidance in educational policy."}'),
('dev_yp_5_reg', 'youngprofessional', 'active', '{"First Name": "Ethan", "Last Name": "Young5", "Industry": "Arts and Design", "Region": "North America", "Programs": "Introduction to a Professional Program", "Email": "yp5@dev.ypcep.org", "Phone": "567-890-1234", "Gender": "Male", "BirthYear": "2002", "City": "Toronto", "StateOrProvince": "ON", "Country": "CA", "Languages": "English", "EducationLevel": "Junior In College", "WorkSituation": "Unemployed", "GraduationDate": "2025-05-01", "Interest": "Creative arts and design.", "Essay": "I want to learn from industry leaders."}'),

-- Coaches
('dev_coach_1_reg', 'coach', 'active', '{"First Name": "Fiona", "Last Name": "Coach1", "Industry": "Computer and Information Technology", "Region": "North America", "RegisterAs": "coach", "Email": "coach1@dev.ypcep.org", "Phone": "678-901-2345", "Gender": "Female", "BirthYear": "1980", "City": "San Francisco", "StateOrProvince": "CA", "Country": "US", "Languages": "English", "WorkSituation": "Employed Full-time", "Employment": "Tech Corp", "YearsEmployed": "10"}'),
('dev_coach_2_reg', 'coach', 'active', '{"First Name": "George", "Last Name": "Coach2", "Industry": "Business and Financial", "Region": "Europe", "RegisterAs": "coach", "Email": "coach2@dev.ypcep.org", "Phone": "789-012-3456", "Gender": "Male", "BirthYear": "1975", "City": "Berlin", "StateOrProvince": "BE", "Country": "DE", "Languages": "English, German", "WorkSituation": "Employed Full-time", "Employment": "Finance Bank", "YearsEmployed": "15"}'),
('dev_coach_3_reg', 'coach', 'active', '{"First Name": "Hannah", "Last Name": "Coach3", "Industry": "Healthcare", "Region": "Asia", "RegisterAs": "coach", "Email": "coach3@dev.ypcep.org", "Phone": "890-123-4567", "Gender": "Female", "BirthYear": "1985", "City": "Singapore", "StateOrProvince": "SG", "Country": "SG", "Languages": "English, Mandarin", "WorkSituation": "Employed Full-time", "Employment": "Health Clinic", "YearsEmployed": "8"}'),
('dev_coach_4_reg', 'coach', 'active', '{"First Name": "Ian", "Last Name": "Coach4", "Industry": "Education, Training, and Library", "Region": "South America", "RegisterAs": "coach", "Email": "coach4@dev.ypcep.org", "Phone": "901-234-5678", "Gender": "Male", "BirthYear": "1970", "City": "Buenos Aires", "StateOrProvince": "BA", "Country": "AR", "Languages": "English, Spanish", "WorkSituation": "Employed Full-time", "Employment": "National University", "YearsEmployed": "20"}'),
('dev_coach_5_reg', 'coach', 'active', '{"First Name": "Jane", "Last Name": "Coach5", "Industry": "Arts and Design", "Region": "North America", "RegisterAs": "coach", "Email": "coach5@dev.ypcep.org", "Phone": "012-345-6789", "Gender": "Female", "BirthYear": "1990", "City": "Montreal", "StateOrProvince": "QC", "Country": "CA", "Languages": "English, French", "WorkSituation": "Self Employed", "Employment": "Design Studio", "YearsEmployed": "5"}'),

-- Mentors
('dev_mentor_1_reg', 'mentor', 'active', '{"First Name": "Kevin", "Last Name": "Mentor1", "Industry": "Computer and Information Technology", "Region": "North America", "RegisterAs": "mentor", "Email": "mentor1@dev.ypcep.org", "Phone": "111-222-3333", "Gender": "Male", "BirthYear": "1982", "City": "Seattle", "StateOrProvince": "WA", "Country": "US", "Languages": "English", "WorkSituation": "Employed Full-time", "Employment": "Cloud Inc", "YearsEmployed": "12"}'),
('dev_mentor_2_reg', 'mentor', 'active', '{"First Name": "Laura", "Last Name": "Mentor2", "Industry": "Business and Financial", "Region": "Europe", "RegisterAs": "mentor", "Email": "mentor2@dev.ypcep.org", "Phone": "222-333-4444", "Gender": "Female", "BirthYear": "1978", "City": "Paris", "StateOrProvince": "IDF", "Country": "FR", "Languages": "English, French", "WorkSituation": "Employed Full-time", "Employment": "Global Bank", "YearsEmployed": "14"}'),
('dev_mentor_3_reg', 'mentor', 'active', '{"First Name": "Mike", "Last Name": "Mentor3", "Industry": "Healthcare", "Region": "Asia", "RegisterAs": "mentor", "Email": "mentor3@dev.ypcep.org", "Phone": "333-444-5555", "Gender": "Male", "BirthYear": "1988", "City": "Seoul", "StateOrProvince": "KR", "Country": "KR", "Languages": "English, Korean", "WorkSituation": "Employed Full-time", "Employment": "City Hospital", "YearsEmployed": "6"}'),
('dev_mentor_4_reg', 'mentor', 'active', '{"First Name": "Nina", "Last Name": "Mentor4", "Industry": "Education, Training, and Library", "Region": "South America", "RegisterAs": "mentor", "Email": "mentor4@dev.ypcep.org", "Phone": "444-555-6666", "Gender": "Female", "BirthYear": "1972", "City": "Santiago", "StateOrProvince": "RM", "Country": "CL", "Languages": "English, Spanish", "WorkSituation": "Employed Full-time", "Employment": "High School", "YearsEmployed": "18"}'),
('dev_mentor_5_reg', 'mentor', 'active', '{"First Name": "Oscar", "Last Name": "Mentor5", "Industry": "Arts and Design", "Region": "North America", "RegisterAs": "mentor", "Email": "mentor5@dev.ypcep.org", "Phone": "555-666-7777", "Gender": "Male", "BirthYear": "1992", "City": "Vancouver", "StateOrProvince": "BC", "Country": "CA", "Languages": "English", "WorkSituation": "Employed Part-time", "Employment": "Art Gallery", "YearsEmployed": "3"}'),

-- CoachMentors
('dev_coachmentor_1_reg', 'coachmentor', 'active', '{"First Name": "Paul", "Last Name": "CM1", "Industry": "Computer and Information Technology", "Region": "North America", "RegisterAs": "coachmentor", "Email": "cm1@dev.ypcep.org", "Phone": "666-777-8888", "Gender": "Male", "BirthYear": "1979", "City": "Austin", "StateOrProvince": "TX", "Country": "US", "Languages": "English", "WorkSituation": "Employed Full-time", "Employment": "Startup LLC", "YearsEmployed": "15"}'),
('dev_coachmentor_2_reg', 'coachmentor', 'active', '{"First Name": "Quinn", "Last Name": "CM2", "Industry": "Business and Financial", "Region": "Europe", "RegisterAs": "coachmentor", "Email": "cm2@dev.ypcep.org", "Phone": "777-888-9999", "Gender": "Other", "BirthYear": "1983", "City": "Zurich", "StateOrProvince": "ZH", "Country": "CH", "Languages": "English, German", "WorkSituation": "Employed Full-time", "Employment": "Wealth Management", "YearsEmployed": "11"}'),
('dev_coachmentor_3_reg', 'coachmentor', 'active', '{"First Name": "Rachel", "Last Name": "CM3", "Industry": "Healthcare", "Region": "Asia", "RegisterAs": "coachmentor", "Email": "cm3@dev.ypcep.org", "Phone": "888-999-0000", "Gender": "Female", "BirthYear": "1981", "City": "Mumbai", "StateOrProvince": "MH", "Country": "IN", "Languages": "English, Hindi", "WorkSituation": "Employed Full-time", "Employment": "Medical Center", "YearsEmployed": "10"}'),
('dev_coachmentor_4_reg', 'coachmentor', 'active', '{"First Name": "Steve", "Last Name": "CM4", "Industry": "Education, Training, and Library", "Region": "South America", "RegisterAs": "coachmentor", "Email": "cm4@dev.ypcep.org", "Phone": "999-000-1111", "Gender": "Male", "BirthYear": "1974", "City": "Lima", "StateOrProvince": "LMA", "Country": "PE", "Languages": "English, Spanish", "WorkSituation": "Employed Full-time", "Employment": "Private College", "YearsEmployed": "16"}'),
('dev_coachmentor_5_reg', 'coachmentor', 'active', '{"First Name": "Tina", "Last Name": "CM5", "Industry": "Arts and Design", "Region": "North America", "RegisterAs": "coachmentor", "Email": "cm5@dev.ypcep.org", "Phone": "000-111-2222", "Gender": "Female", "BirthYear": "1989", "City": "Chicago", "StateOrProvince": "IL", "Country": "US", "Languages": "English", "WorkSituation": "Self Employed", "Employment": "Freelance", "YearsEmployed": "7"}'),

-- Program Leaders
('dev_pl_1_reg', 'programleader', 'active', '{"First Name": "Ursula", "Last Name": "Leader1", "Email": "pl1@dev.ypcep.org"}'),
('dev_pl_2_reg', 'programleader', 'active', '{"First Name": "Victor", "Last Name": "Leader2", "Email": "pl2@dev.ypcep.org"}'),

-- Regional Specialist/Facilitator
('dev_rs_1_reg', 'regionspecialist', 'active', '{"First Name": "Wendy", "Last Name": "Specialist1", "Email": "rs1@dev.ypcep.org"}'),
('dev_rf_1_reg', 'regionfacilitator', 'active', '{"First Name": "Xander", "Last Name": "Facilitator1", "Email": "rf1@dev.ypcep.org"}');

-- Insert Users
INSERT INTO "user" (id, email, first_name, last_name, registration_id) VALUES
('dev_yp_1', 'yp1@dev.ypcep.org', 'Alice', 'Young1', 'dev_yp_1_reg'),
('dev_yp_2', 'yp2@dev.ypcep.org', 'Bob', 'Young2', 'dev_yp_2_reg'),
('dev_yp_3', 'yp3@dev.ypcep.org', 'Charlie', 'Young3', 'dev_yp_3_reg'),
('dev_yp_4', 'yp4@dev.ypcep.org', 'Diana', 'Young4', 'dev_yp_4_reg'),
('dev_yp_5', 'yp5@dev.ypcep.org', 'Ethan', 'Young5', 'dev_yp_5_reg'),

('dev_coach_1', 'coach1@dev.ypcep.org', 'Fiona', 'Coach1', 'dev_coach_1_reg'),
('dev_coach_2', 'coach2@dev.ypcep.org', 'George', 'Coach2', 'dev_coach_2_reg'),
('dev_coach_3', 'coach3@dev.ypcep.org', 'Hannah', 'Coach3', 'dev_coach_3_reg'),
('dev_coach_4', 'coach4@dev.ypcep.org', 'Ian', 'Coach4', 'dev_coach_4_reg'),
('dev_coach_5', 'coach5@dev.ypcep.org', 'Jane', 'Coach5', 'dev_coach_5_reg'),

('dev_mentor_1', 'mentor1@dev.ypcep.org', 'Kevin', 'Mentor1', 'dev_mentor_1_reg'),
('dev_mentor_2', 'mentor2@dev.ypcep.org', 'Laura', 'Mentor2', 'dev_mentor_2_reg'),
('dev_mentor_3', 'mentor3@dev.ypcep.org', 'Mike', 'Mentor3', 'dev_mentor_3_reg'),
('dev_mentor_4', 'mentor4@dev.ypcep.org', 'Nina', 'Mentor4', 'dev_mentor_4_reg'),
('dev_mentor_5', 'mentor5@dev.ypcep.org', 'Oscar', 'Mentor5', 'dev_mentor_5_reg'),

('dev_coachmentor_1', 'cm1@dev.ypcep.org', 'Paul', 'CM1', 'dev_coachmentor_1_reg'),
('dev_coachmentor_2', 'cm2@dev.ypcep.org', 'Quinn', 'CM2', 'dev_coachmentor_2_reg'),
('dev_coachmentor_3', 'cm3@dev.ypcep.org', 'Rachel', 'CM3', 'dev_coachmentor_3_reg'),
('dev_coachmentor_4', 'cm4@dev.ypcep.org', 'Steve', 'CM4', 'dev_coachmentor_4_reg'),
('dev_coachmentor_5', 'cm5@dev.ypcep.org', 'Tina', 'CM5', 'dev_coachmentor_5_reg'),

('dev_pl_1', 'pl1@dev.ypcep.org', 'Ursula', 'Leader1', 'dev_pl_1_reg'),
('dev_pl_2', 'pl2@dev.ypcep.org', 'Victor', 'Leader2', 'dev_pl_2_reg'),

('dev_rs_1', 'rs1@dev.ypcep.org', 'Wendy', 'Specialist1', 'dev_rs_1_reg'),
('dev_rf_1', 'rf1@dev.ypcep.org', 'Xander', 'Facilitator1', 'dev_rf_1_reg');

-- Insert Groups
INSERT INTO "group" (id, name, registrations_open) VALUES
('dev_group_1', 'Dev Group Alpha', true),
('dev_group_2', 'Dev Group Beta', true),
('dev_group_3', 'Dev Group Gamma', true);

-- Link Leaders to Groups (RS and RF lead all 3, PL 1 leads 1 and 2, PL 2 leads 3)
INSERT INTO groupleaderlink (id, group_id, leader_id) VALUES
('dev_gll_1', 'dev_group_1', 'dev_rs_1_reg'),
('dev_gll_2', 'dev_group_2', 'dev_rs_1_reg'),
('dev_gll_3', 'dev_group_3', 'dev_rs_1_reg'),

('dev_gll_4', 'dev_group_1', 'dev_rf_1_reg'),
('dev_gll_5', 'dev_group_2', 'dev_rf_1_reg'),
('dev_gll_6', 'dev_group_3', 'dev_rf_1_reg'),

('dev_gll_7', 'dev_group_1', 'dev_pl_1_reg'),
('dev_gll_8', 'dev_group_2', 'dev_pl_1_reg'),
('dev_gll_9', 'dev_group_3', 'dev_pl_2_reg');

-- Link Members to Groups
INSERT INTO groupmemberlink (id, group_id, member_id) VALUES
-- Group 1
('dev_gml_1', 'dev_group_1', 'dev_yp_1_reg'),
('dev_gml_2', 'dev_group_1', 'dev_yp_2_reg'),
('dev_gml_3', 'dev_group_1', 'dev_coach_1_reg'),
('dev_gml_4', 'dev_group_1', 'dev_coach_2_reg'),
('dev_gml_5', 'dev_group_1', 'dev_mentor_1_reg'),
('dev_gml_6', 'dev_group_1', 'dev_mentor_2_reg'),
('dev_gml_7', 'dev_group_1', 'dev_coachmentor_1_reg'),

-- Group 2
('dev_gml_8', 'dev_group_2', 'dev_yp_3_reg'),
('dev_gml_9', 'dev_group_2', 'dev_yp_4_reg'),
('dev_gml_10', 'dev_group_2', 'dev_coach_3_reg'),
('dev_gml_11', 'dev_group_2', 'dev_mentor_3_reg'),
('dev_gml_12', 'dev_group_2', 'dev_mentor_4_reg'),
('dev_gml_13', 'dev_group_2', 'dev_coachmentor_2_reg'),
('dev_gml_14', 'dev_group_2', 'dev_coachmentor_3_reg'),

-- Group 3
('dev_gml_15', 'dev_group_3', 'dev_yp_5_reg'),
('dev_gml_16', 'dev_group_3', 'dev_coach_4_reg'),
('dev_gml_17', 'dev_group_3', 'dev_coach_5_reg'),
('dev_gml_18', 'dev_group_3', 'dev_mentor_5_reg'),
('dev_gml_19', 'dev_group_3', 'dev_coachmentor_4_reg'),
('dev_gml_20', 'dev_group_3', 'dev_coachmentor_5_reg');

-- Insert Assignments
INSERT INTO assignment (id, assigner_id, parent_id, child_id) VALUES
-- YP 1 -> Coach 1, Mentor 1
('dev_assign_1', 'dev_pl_1_reg', 'dev_coach_1_reg', 'dev_yp_1_reg'),
('dev_assign_2', 'dev_pl_1_reg', 'dev_mentor_1_reg', 'dev_yp_1_reg'),
-- YP 2 -> Coach 2, CoachMentor 1
('dev_assign_3', 'dev_pl_1_reg', 'dev_coach_2_reg', 'dev_yp_2_reg'),
('dev_assign_4', 'dev_pl_1_reg', 'dev_coachmentor_1_reg', 'dev_yp_2_reg'),
-- YP 3 -> Coach 3, Mentor 3
('dev_assign_5', 'dev_pl_1_reg', 'dev_coach_3_reg', 'dev_yp_3_reg'),
('dev_assign_6', 'dev_pl_1_reg', 'dev_mentor_3_reg', 'dev_yp_3_reg'),
-- YP 4 -> Mentor 4, CoachMentor 2
('dev_assign_7', 'dev_pl_1_reg', 'dev_mentor_4_reg', 'dev_yp_4_reg'),
('dev_assign_8', 'dev_pl_1_reg', 'dev_coachmentor_2_reg', 'dev_yp_4_reg'),
-- YP 5 -> Coach 5, CoachMentor 5
('dev_assign_9', 'dev_pl_2_reg', 'dev_coach_5_reg', 'dev_yp_5_reg'),
('dev_assign_10', 'dev_pl_2_reg', 'dev_coachmentor_5_reg', 'dev_yp_5_reg');

-- Insert Activity Types
INSERT INTO activitytype (id, name, category, description, fields, required_role_ids) VALUES
('at_resume_review', 'Resume Review', 'Career Prep', 'Review and provide feedback on the young professional''s resume.', '{"fields": ["Strengths", "Areas for Improvement", "General Comments"]}', '{youngprofessional}'),
('at_mock_interview', 'Mock Interview', 'Interview Prep', 'Conduct a mock interview and evaluate performance.', '{"fields": ["Technical Skills", "Communication", "Overall Score"]}', '{youngprofessional}'),
('at_goal_setting', 'Goal Setting', 'Mentorship', 'Help the young professional establish short-term and long-term goals.', '{"fields": ["Short Term Goals", "Long Term Goals", "Action Items"]}', '{youngprofessional}');

-- Insert Dummy Activities
INSERT INTO activity (id, activity_type_id, assigned_to_id, assigned_by_id, data) VALUES
('dev_act_1', 'at_goal_setting', 'dev_yp_1_reg', 'dev_coach_1_reg', '{"Short Term Goals": "Update LinkedIn and Resume", "Long Term Goals": "Land a junior dev role", "Action Items": "Complete 2 side projects"}'),
('dev_act_2', 'at_resume_review', 'dev_yp_1_reg', 'dev_mentor_1_reg', '{"Strengths": "Good layout, clear education section", "Areas for Improvement": "Add more metrics to experience", "General Comments": "Solid start, just needs polish"}'),
('dev_act_3', 'at_goal_setting', 'dev_yp_2_reg', 'dev_coach_2_reg', '{"Short Term Goals": "Network with 5 professionals", "Long Term Goals": "Transition into finance sector", "Action Items": "Attend networking event on Friday"}'),
('dev_act_4', 'at_mock_interview', 'dev_yp_3_reg', 'dev_mentor_3_reg', '{"Technical Skills": "Very strong answers on system design", "Communication": "Clear but a bit nervous", "Overall Score": "8/10"}'),
('dev_act_5', 'at_resume_review', 'dev_yp_4_reg', 'dev_coachmentor_2_reg', '{"Strengths": "Strong objective statement", "Areas for Improvement": "Formatting is inconsistent", "General Comments": "Please review the template I sent you"}');
