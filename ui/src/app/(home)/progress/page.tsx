"use client";

import { ProgressActivityList } from "@/features/progress/ProgressActivityList";
import { ProgressDashboard } from "@/features/progress/ProgressDashboard";
import { UserContext } from "@/lib/providers/UserProvider";
import { useContext, useEffect, useState } from "react";

export default function Progress() {
  const self = useContext(UserContext).self;
  const [isActivityTarget, setIsActivityTarget] = useState<boolean | undefined>();

  useEffect(() => {
    if (!self) {
      return;
    }

    setIsActivityTarget(self.role.flags.includes("activity_child"));
  }, [self]);

  return isActivityTarget === true ? (
    self?.registration.id && <ProgressActivityList registrationId={self.registration.id} />
  ) : isActivityTarget === false ? (
    <ProgressDashboard />
  ) : null;
}
