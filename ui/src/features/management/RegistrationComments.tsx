import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus, InputSubmitProps } from "@/components/ui-custom/InputPlus";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  CreateRegistrationCommentDocument,
  DeleteRegistrationCommentDocument,
  SubscribeRegistrationCommentDocument,
  UnsubscribeRegistrationCommentDocument
} from "@/graphql";
import { execMutation } from "@/lib/graphql/client";
import { CommentData, RegistrationData } from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import { Bell, BellOff, MessageSquareText, X } from "lucide-react";
import { useContext, useState } from "react";

export const RegistrationComments = ({
  registration,
  onAction
}: {
  registration: RegistrationData;
  onAction: () => void;
}) => {
  const self = useContext(UserContext).self;
  const [deleteCommentId, setDeleteCommentId] = useState<string | undefined>();

  const handleComment = async (event: InputSubmitProps) => {
    if (!registration) {
      return;
    }

    await execMutation(CreateRegistrationCommentDocument, {
      registrationId: registration.id,
      content: event.target.value
    });

    onAction();
  };

  const handleDeleteComment = async (commentId?: string) => {
    if (!commentId) {
      return;
    }

    await execMutation(DeleteRegistrationCommentDocument, { id: commentId });

    setDeleteCommentId(undefined);
    onAction();
  };

  const handleToggleSubscription = async () => {
    if (!registration) {
      return;
    }

    const isSubscribed = registration.isCommentSubscribed;
    const mutation = isSubscribed ? UnsubscribeRegistrationCommentDocument : SubscribeRegistrationCommentDocument;

    await execMutation(mutation, { id: registration.id });
    onAction();
  };

  return (
    <>
      <ConfirmDialog
        open={deleteCommentId !== undefined}
        title="Delete this comment?"
        message="The comment will be permanently removed for everyone."
        confirmLabel="Delete"
        destructive
        onConfirm={() => handleDeleteComment(deleteCommentId)}
        onCancel={() => setDeleteCommentId(undefined)}
      />
      <VStack>
        <HStack
          align="center"
          className="ms-2"
        >
          <MessageSquareText size={18} />
          <h2>Comments</h2>
        </HStack>
        <div data-testid="comments-container">
          <Card>
            <CardHeader>
              <HStack align="center">
                <InputPlus
                  placeholder="Type comment here..."
                  actionLabel="Add"
                  testId="comment-input"
                  actionTestId="comment-submit-button"
                  onSubmit={handleComment}
                  multiline
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleToggleSubscription}
                    >
                      <span className={registration.isCommentSubscribed ? "text-accent" : "text-gray"}>
                        {registration.isCommentSubscribed ? <Bell width={20} /> : <BellOff width={20} />}
                      </span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {registration.isCommentSubscribed
                      ? "Click to unsubscribe from comments"
                      : "Click to subscribe to new comments"}
                  </TooltipContent>
                </Tooltip>
              </HStack>
              <small>Commenting will not alert this registrant directly.</small>
              {registration.comments?.map((comment: CommentData) => {
                const dateString = comment.date ? new Date(comment.date).toLocaleString() : null;

                return (
                  <HStack
                    key={comment.id}
                    gap={0}
                    justify="space-between"
                    align="center"
                    data-testid="comment-item"
                  >
                    <div className="text-left mt-5">
                      <div className="text-sm">
                        <b>
                          {comment.commenter?.firstName || "Unknown Commenter"} {comment.commenter?.lastName || ""}
                        </b>
                      </div>
                      <small>{dateString}</small>
                      <div
                        className="mt-2 text-sm wrap-anywhere whitespace-pre-wrap"
                        data-testid="comment-content"
                      >
                        {comment.content}
                      </div>
                    </div>
                    {comment.commenter.id === self?.id && (
                      <Button
                        variant="invisible"
                        data-testid="comment-delete-button"
                        aria-label="Delete comment"
                        onClick={() => setDeleteCommentId(comment.id)}
                      >
                        <X
                          size={20}
                          className="text-red"
                        />
                      </Button>
                    )}
                  </HStack>
                );
              })}
              {(!registration.comments || registration.comments.length === 0) && (
                <span
                  className="text-center my-2 text-sm"
                  data-testid="no-comments-message"
                >
                  No comments have been written yet.
                </span>
              )}
            </CardHeader>
          </Card>
        </div>
      </VStack>
    </>
  );
};
