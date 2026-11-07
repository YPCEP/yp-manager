"use client";

import { useIsMobile } from "@/hooks/use-mobile";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { ReactNode } from "react";
import "./Modal.css";

const Modal = ({
  children,
  open,
  onClose = () => {},
  allowClose = true
}: {
  children: ReactNode;
  open: boolean;
  onClose?: () => void;
  allowClose?: boolean;
}) => {
  const isMobile = useIsMobile();

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(o) => {
        if (!o && allowClose) {
          onClose();
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="modal-overlay" />
        <DialogPrimitive.Content
          className="modal-content"
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">Dialog</DialogPrimitive.Title>
          <DialogPrimitive.Close
            hidden={!allowClose}
            className="modal-x m-2"
            data-testid="modal-close"
          >
            <X
              strokeWidth={3}
              className={isMobile ? "text-gray" : ""}
            />
          </DialogPrimitive.Close>
          <div
            className="modal"
            data-testid="modal"
          >
            <div className="modal-scroll">{children}</div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export { Modal };
