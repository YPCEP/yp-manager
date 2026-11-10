-- Roles
INSERT INTO role (id, name, can_read_ids, can_write_ids, features, flags) VALUES
('user', 'Base user', '{}', '{}', '{}', '{}'),
('youngprofessional', 'Young Professional', '{}', '{}', '{}', '{assignment_child,activity_child}'),
('mentor', 'Mentor', '{}', '{}', '{}', '{assignment_target,activity_target}'),
('coach', 'Coach', '{"mentor", "youngprofessional"}', '{}', '{managepanel,activity_management,assignment_management}', '{assignment_target,activity_target}'),
('coachmentor', 'Coach and Mentor', '{"mentor", "youngprofessional"}', '{}', '{managepanel,activity_management,assignment_management}', '{assignment_target,activity_target}'),
('regionspecialist', 'Region Specialist', '{"coach", "mentor", "coachmentor", "youngprofessional"}', '{"coach", "mentor", "coachmentor", "youngprofessional"}', '{managepanel,assignment_management,activity_management,pending_review}', '{assignment_target,activity_target}'),
('regionfacilitator', 'Region Facilitator', '{"coach", "mentor", "coachmentor", "youngprofessional"}', '{"coach", "mentor", "coachmentor", "youngprofessional"}', '{managepanel,assignment_management,activity_management,pending_review}', '{assignment_target,activity_target}'),
('programleader', 'Program Leader', '{"regionspecialist", "coach", "mentor", "coachmentor", "youngprofessional"}', '{"regionspecialist", "coach", "mentor", "coachmentor", "youngprofessional"}', '{allgroups,groups,managepanel,adminpanel,assignment_management,activity_management,email,pending_review}', '{assignment_target,activity_target}'),
('admin', 'Admin', '{"admin", "programleader", "regionspecialist", "coach", "mentor", "coachmentor", "youngprofessional"}', '{"admin", "programleader", "regionspecialist", "coach", "mentor", "coachmentor", "youngprofessional"}', '{create_registration,allgroups,groups,proxy,managepanel,adminpanel,assignment_management,activity_management,group_config,email,pending_review,chat_admin}', '{assignment_target,activity_target}');

-- Default users
INSERT INTO registration (id, role_id, data, status) VALUES
('default_admin_registration', 'admin', '{"First Name": "Default", "Last Name": "Admin"}', 'active'),
('default_youngprofessional_registration', 'youngprofessional', '{"First Name": "Default", "Last Name": "Young Professional"}', 'active'),
('default_mentor_registration', 'mentor', '{"First Name": "Default", "Last Name": "Mentor"}', 'active'),
('default_coach_registration', 'coach', '{"First Name": "Default", "Last Name": "Coach"}', 'active'),
('default_coachmentor_registration', 'coachmentor', '{"First Name": "Default", "Last Name": "Coach and Mentor"}', 'active'),
('default_regionspecialist_registration', 'regionspecialist', '{"First Name": "Default", "Last Name": "Region Specialist"}', 'active'),
('default_regionfacilitator_registration', 'regionfacilitator', '{"First Name": "Default", "Last Name": "Region Facilitator"}', 'active'),
('default_programleader_registration', 'programleader', '{"First Name": "Default", "Last Name": "Program Leader"}', 'active');

INSERT INTO "user" (id, email, first_name, last_name, oauth_provider, registration_id) VALUES
('default_admin', '', 'Default', 'Admin', null, 'default_admin_registration'),
('default_youngprofessional', 'youngprofessional@ypcep.org', 'Default', 'Young Professional', null, 'default_youngprofessional_registration'),
('default_mentor', 'mentor@ypcep.org', 'Default', 'Mentor', null, 'default_mentor_registration'),
('default_coach', 'coach@ypcep.org', 'Default', 'Coach', null, 'default_coach_registration'),
('default_coachmentor', 'coachmentor@ypcep.org', 'Default', 'Coach and Mentor', null, 'default_coachmentor_registration'),
('default_regionspecialist', 'regionspecialist@ypcep.org', 'Default', 'Region Specialist', null, 'default_regionspecialist_registration'),
('default_regionfacilitator', 'regionfacilitator@ypcep.org', 'Default', 'Region Facilitator', null, 'default_regionfacilitator_registration'),
('default_programleader', 'programleader@ypcep.org', 'Default', 'Program Leader', null, 'default_programleader_registration');

-- Activity Types
INSERT INTO activitytype (id, name, category, description, fields, required_role_ids, sort_order) VALUES
('default', 'Default Activity', 'Default Category', 'The default activity for the application', '{"fields": ["Input 1", "Input 2"]}', '{youngprofessional}', 0);

-- Activities
INSERT INTO activity (id, activity_type_id, assigned_to_id, assigned_by_id, data) VALUES
('default_activity', 'default', 'default_youngprofessional_registration', 'default_admin_registration', '{}');