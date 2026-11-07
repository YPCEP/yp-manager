"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { ReactNode, useEffect, useState } from "react";

/**
A confirmation dialog replacing the native confirm(). The caller controls open state and
receives the outcome through onConfirm and onCancel, so the guarded action stays in the
component instead of inside a blocking browser dialog.
 */
const ConfirmDialog = ({
  open,
  message,
  title = "Are you sure?",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel
}: {
  open: boolean;
  message: ReactNode;
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) => {
  // The dialog stays mounted during the close animation, but callers clear their pending
  // state as soon as it closes, which would flash different text. Freeze the content from
  // the last open render and keep showing it until the dialog is opened again.
  const [shown, setShown] = useState({ title, message, confirmLabel, cancelLabel, destructive });

  useEffect(() => {
    if (open) {
      setShown({ title, message, confirmLabel, cancelLabel, destructive });
    }
  }, [open, title, message, confirmLabel, cancelLabel, destructive]);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          onCancel();
        }
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        data-testid="confirm-dialog"
      >
        <DialogHeader>
          <DialogTitle>{shown.title}</DialogTitle>
          {typeof shown.message == "string" ? <DialogDescription>{shown.message}</DialogDescription> : shown.message}
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onCancel}
          >
            {shown.cancelLabel}
          </Button>
          <Button
            variant={shown.destructive ? "destructive" : "default"}
            onClick={onConfirm}
            data-testid="confirm-dialog-button"
          >
            {shown.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { ConfirmDialog };
