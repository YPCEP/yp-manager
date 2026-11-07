-- Test setup

INSERT INTO registration (id, role_id, data, status) VALUES
('tester_registration', 'admin', '{"First Name": "First", "Last Name": "Last", "Email": "testrunner@ypcep.org"}', 'active')
ON CONFLICT DO NOTHING;

INSERT INTO "user" (id, email, first_name, last_name, oauth_provider, registration_id) VALUES
('tester', 'testrunner@ypcep.org', 'First', 'Last', 'dev', 'tester_registration')
ON CONFLICT DO NOTHING;

-- Make two activites: one without assigned_by and one with

INSERT INTO "activity" (id, activity_type_id, assigned_to_id, assigned_by_id, activity_date, data) VALUES
('tester_activity', 'default', 'tester_registration', null, now(), '{}')
ON CONFLICT DO NOTHING;

INSERT INTO "activity" (id, activity_type_id, assigned_to_id, assigned_by_id, activity_date, data) VALUES
('tester_activity2', 'default', 'tester_registration', 'tester_registration', now(), '{}')
ON CONFLICT DO NOTHING;

-- Just for the form test.

INSERT INTO "group" (id, name, registrations_open) VALUES
('brazil', 'Brazil', true);