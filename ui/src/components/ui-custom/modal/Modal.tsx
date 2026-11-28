"use client";

import { useIsMobile } from "@/hooks/use-mobile";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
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
      <DialogPrimitive.Portal forceMount>
        <AnimatePresence>
          {open && (
            <>
              <motion.div
                className="modal-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
              <DialogPrimitive.Content
                forceMount
                className="modal-content"
                aria-describedby={undefined}
              >
                <motion.div
                  className="modal"
                  data-testid="modal"

                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ type: "spring", stiffness: 400, damping: 25 }}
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
                  <div className="modal-scroll">{children}</div>
                </motion.div>
              </DialogPrimitive.Content>
            </>
          )}
        </AnimatePresence>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export { Modal };
