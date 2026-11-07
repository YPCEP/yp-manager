"use client";

import { Profile } from "@/features/registration/Profile";
import { use } from "react";

export default function ProfilePage({ params }: { params: Promise<{ registrationId: string }> }) {
  const { registrationId } = use(params);
  return <Profile registrationId={registrationId} />;
}
