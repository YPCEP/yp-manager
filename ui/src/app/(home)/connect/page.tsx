"use client";

import { ConnectDashboardChild } from "@/features/connect/ConnectDashboardChild";
import { ConnectDashboardParent } from "@/features/connect/ConnectDashboardParent";
import { UserContext } from "@/lib/providers/UserProvider";
import { useContext } from "react";

export default function ConnectPage() {
  const self = useContext(UserContext).self;
  const isAssignmentTarget = self?.role.flags.includes("assignment_child");

  return isAssignmentTarget === true ? (
    <ConnectDashboardChild />
  ) : isAssignmentTarget === false ? (
    <ConnectDashboardParent />
  ) : null;
}
