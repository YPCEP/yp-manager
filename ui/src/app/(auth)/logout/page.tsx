"use client";
import { useEffect } from "react";

export default function Logout() {
  useEffect(() => {
    window.location.replace("/api/auth/logout");
  }, []);
  return <></>;
}
