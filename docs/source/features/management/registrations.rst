Registration List and Details
==============================

Roles that can access this feature include, but are not limited to:

* Coach and Mentor
* Regional Specialist
* Regional Facilitator
* Program Leader
* Administrator

Your role determines which registrations you can read and write.
Custom roles can be granted the same access through the :ref:`Admin` role editor.

Registrations Dashboard
++++++++++++++++++++++++

The Registrations tab is the default tab on the :ref:`Management` page.

Role Selection
---------------

Before a list appears, select a role from the *Select a role* card.
The available options are limited to the roles your account is allowed to access.

.. image:: role-list.png

.. note::
   Unlike earlier versions of the application, the role list does not show registration counts.
   Use the registration list's footer to see how many results match the current filter.

Registration List
++++++++++++++++++

After selecting a role, the list of registrations for that role appears.

.. image:: registration-list.png

You can use the :bdg-primary:`Search registrations...` bar to find a registration by any visible column.

By default, the table shows the following columns:

* Role
* Group
* Name
* Email
* Assignments
* Date
* Status
* Action

Filtering, sorting, and column selection are available on every table header.
See :ref:`Table Customization`.

The settings cog at the right end of the header also lets you download the current table as a CSV file
or reset the table to its defaults.

The footer shows the number of results that match the current search and filters.

Press :bdg-primary:`Select` in the Action column to open a registration.

.. tip::
   You can favorite a registration by pressing the star icon next to its name in the page breadcrumb.
   Favorites are stored in your browser on the current device.

Registration Detail
++++++++++++++++++++

After pressing *Select*, the registration's detail page opens.

.. image:: registration-detail.png

At the top, you will find the registrant's profile picture and AI-suggested hints.
The picture can be changed by clicking anywhere in the frame.
AI hints highlight possible data quality issues or suggested actions and are only available to some roles.

Below the header, the registration information appears in a *Field* and *Value* table.

Editing a Field
----------------

Press the pencil icon next to a field to edit it.

.. image:: registration-detail-edit.png

Press :bdg-primary:`Save` to apply the change.

Press the waste bin icon to delete a field.
You will be prompted for confirmation before the field is deleted.

.. danger::
   Be very careful when deleting a field. Once deleted, a field will no longer be visible in the :ref:`Registration List`.

   Some fields, such as *First Name*, *Last Name*, and *Email*, cannot be deleted.
   If you accidentally delete a field and cannot recover it yourself, contact an administrator immediately.

Adding a Field
---------------

You can add a field to the registration by pressing the plus icon in the table header.

.. image:: registration-detail-add-field.png

Enter a field name and press :bdg-primary:`Add`.

.. warning::
   Adding a new field to a registration creates a new column in the registration list for everyone.
   This column is hidden by default, but the column selector list will get messy if you do not keep naming consistent.
   See :ref:`Table Customization`.

Quick Actions
++++++++++++++

The right-hand sidebar begins with a *Quick Actions* panel.
The actions available to you depend on your role and the registration's type.

Log Activity
-------------

When available, :bdg-primary:`Log Activity` opens the activity assignment panel.
You can choose an activity type, assigner, date, and optional notes.
See the :ref:`Activity Logger section <shared-assign-activity>` in the Progress guide.

.. note::
    Coaches and Mentors usually log activities from the :ref:`Progress feed <Assignment Profiles>` instead.

Find Matches
-------------

:bdg-primary:`Find Matches` opens the :ref:`Assistant` with this registration pre-selected for matching.
The Assistant suggests people with similar interests or background.

Assign Person
--------------

:bdg-primary:`Assign Person` opens a registration picker.
Select a Coach, Mentor, or other participant to assign them to this person.
The assignment appears in the :ref:`Sidebar` after a moment.

Supervise
----------

The :bdg-primary:`Supervise` button marks you as the leader who oversees the registrant's onboarding.
Press :bdg-primary:`Unsupervise` to remove yourself.
Supervisors are visible to Regional Specialists, Facilitators, Program Leaders, and administrators,
and appear as a badge on the :ref:`Onboarding` board.

Change Status
--------------

Use the status dropdown to change the registrant's status.
The current options are:

* **Active**: The person is reachable and working in the program.
* **Alumni**: The person has completed the program.
* **Underway**: The person is onboarding into the program.
* **Passive**: The person is unreachable, stalled, or otherwise inactive.

.. note::
    If you approve a registration on the :ref:`Applicant Review` page, the status defaults to *Underway*.

Upload File
------------

The :bdg-primary:`Upload File` button opens a file upload modal.
You can either drag a file onto the box, or click the button to find the file on your computer.

.. image:: upload-file-modal.png

Attaching files can be helpful for a variety of reasons, including:

* Referencing a document worked on together
* Attaching resume revisions
* Attaching videos

The maximum file upload size is 80MB.
Do not upload anything that infringes copyright, is dangerous, or is illegal.

After uploading, files can be viewed in the *Attached Files* section at the bottom of the sidebar.

.. warning::
    Deleted files are immediately deleted and cannot be restored, even by administrators.

Invite Coach
-------------

When available, :bdg-primary:`Invite Coach` creates a pending invitation for a new Coach or Mentor.
Enter their first name, last name, email, and role, then send the invitation.
Pending invitations appear in the *Invited Mentor/Coaches* section,
where you can resend or delete them.

Change Group
-------------

When available, the group dropdown changes the registration's group or region.
This may change which group leaders can access the registration.

Change Role
------------

When available, the role dropdown changes the registration's role.
Changing a role can grant or revoke access, so use it carefully.

Sidebar
++++++++

Below *Quick Actions*, the sidebar shows additional information about the registration.
The sections that appear depend on your role and on what data exists.

Invited Mentor/Coaches
-----------------------

This section lists pending Coach or Mentor invitations, including their status (*Pending* or *Expired*).
Expired invitations can be resent.

Assignments
------------

This section lists the registration's assignments, such as an Onboarding Supervisor or a Coach and Mentor.
Press a name to open that person's registration.
Press the red :bdg-danger:`X` icon to remove an assignment.

Activities Panel
-----------------

This section lists the registration's logged activities.
Press an activity to open its detail page, or press the red :bdg-danger:`X` icon to delete it.
Press *View all* to open the person's full :ref:`activity list <Activities>`.

Emails
-------

The sidebar lists the emails the registrant sent or received.
You can only see emails that you also sent or received, unless you are a Program Leader or administrator.
Click an email to preview its contents in a popover.

Comments
---------

Use the comment box to leave a note on the registration.
Press the bell icon to subscribe to new comments on this registration, or again to unsubscribe.
You can delete your own comments.

.. note::
   Comments do not notify the registrant directly. Use email or another channel for important messages.

Attached Files
---------------

Files attached to the registration are listed here.
Press a file to view or download it, or press the delete icon to remove it.
