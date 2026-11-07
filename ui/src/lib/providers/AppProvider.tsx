"use client";

import { storageGet, storageSet } from "@/lib/storage";
import { createContext, ReactNode, useEffect, useState } from "react";

interface AppContextData {
  registrationSidebarId?: string;
  setRegistrationSidebarId: (id?: string) => void;
  /** Incremented whenever preferences (e.g. analytics consent) change, so consumers can re-sync. */
  preferencesVersion: number;
  notifyPreferencesChanged: () => void;
}

const AppContext = createContext<AppContextData>({
  setRegistrationSidebarId: () => {},
  preferencesVersion: 0,
  notifyPreferencesChanged: () => {}
});

/**
Holds small pieces of cross-view UI state.
Authentication lives in the UserProvider, so it is only fetched once.
 */
const AppProvider = ({ children }: { children: ReactNode }) => {
  const [registrationSidebarId, setRegistrationSidebarId] = useState<string | undefined>();
  const [preferencesVersion, setPreferencesVersion] = useState(0);

  const value = {
    registrationSidebarId,
    setRegistrationSidebarId,
    preferencesVersion,
    notifyPreferencesChanged: () => setPreferencesVersion((version) => version + 1)
  };

  // Check for a previously selected sidebar registration.
  useEffect(() => {
    const pastId = storageGet<string>("registration-sidebar-id");
    if (pastId && pastId !== "") {
      setRegistrationSidebarId(pastId);
    }
  }, []);

  // Update storage on change.
  useEffect(() => {
    storageSet("registration-sidebar-id", registrationSidebarId || "");
  }, [registrationSidebarId]);

  return <AppContext value={value}>{children}</AppContext>;
};

export { AppContext, AppProvider };
export type { AppContextData };
