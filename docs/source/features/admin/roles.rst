Roles
=====

The Roles tab manages the program's roles and their permissions.
It requires role configuration access.

.. image:: roles.png

Creating a Role
++++++++++++++++

Enter a name in the *New Role Name* field and press :bdg-primary:`Create`.
The new role opens for editing.

Role List
++++++++++

The table lists each role's name, number of members, features, readable roles, and writable roles.
Press :bdg-primary:`Manage` in the Action column to edit a role.

Some roles display a status badge:

* **Locked**: The role cannot be changed or deleted.
* **Protected**: The role cannot be deleted, but its permissions can be adjusted.
* **Custom**: A role created by an administrator.

Role Detail
++++++++++++

The detail page has the following sections:

* **ID** and **Name**: The role's identifier and display name.
* **Features**: Capabilities granted to users with this role, such as ``managepanel``, ``reports``, or ``adminpanel``.
* **Flags**: Marks the role as a target for assignments, invitations, and activities, such as ``assignment_target``.
* **Readable Roles**: Which registration roles this role can view.
* **Writable Roles**: Which registration roles this role can modify.
* **Match Roles**: Which registration roles this role is matched with.

Press :bdg-primary:`Save Changes` to save your edits.
Press :bdg-warning:`Discard` to revert unsaved changes.

.. warning::
    Permissions are security-sensitive.
    Granting a feature or write access lets every user with this role perform those actions.
    Make sure you understand the effect before saving.

Migrating a Role
+++++++++++++++++

Press :bdg-primary:`Migrate` to move all registrations, history, and other references from this role to another role.
Select the destination role and confirm.

This is useful when consolidating duplicate or obsolete roles.

Deleting a Role
++++++++++++++++

Press :bdg-danger:`Delete` to delete a custom role.
You will be asked to confirm.
Locked and protected roles cannot be deleted.

.. danger::
    Deleting a role can remove access for its members and leave registrations without a valid role.
    Migrate its members first, and confirm the change with program leadership.
