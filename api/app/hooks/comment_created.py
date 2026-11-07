from app.shared.email import EmailCore


class CommentCreatedHook(EmailCore):
    async def evaluate(self, comment_id: str):
        """
        Send email notifications for new comments.
        """

        # Local import to prevent circular dependency.
        from app.db.repositories.comment import CommentRepository
        from app.db.repositories.registration import RegistrationRepository

        comment_repo = CommentRepository()
        comment = await comment_repo.read(comment_id)
        commenter_name = await comment_repo.get_commenter_name(comment_id)

        reg_repo = RegistrationRepository()

        # We need the registration name for the email
        registration = await reg_repo.read_system(comment.registration_id)
        if not registration:
            return
        reg_name = f"{registration.data.get('First Name', '')} {registration.data.get('Last Name', '')}".strip()

        subscribers = await reg_repo.get_subscribers(comment.registration_id)

        for sub in subscribers:
            if sub.id == comment.commenter_id or not sub.email:
                continue

            template = self.get_template("new-comment.html")
            template_data = {
                "registration_id": comment.registration_id,
                "registration_name": reg_name,
                "commenter_name": commenter_name,
                "date": comment.date,
                "content": comment.content,
            }
            content = template.render(template_data)

            # Actually send the email.
            subject = f"New comment on {reg_name} by {commenter_name}"
            await self.send_message(sub.email, subject, content)
