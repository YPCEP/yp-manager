"use client";

import { SessionQueryDocument } from "@/graphql";
import { execQuery } from "@/lib/graphql/client";
import { PersonData } from "@/lib/graphql/schema";
import { usePathname, useRouter } from "next/navigation";
import posthog from "posthog-js";
import { createContext, ReactNode, useCallback, useEffect, useRef, useState } from "react";

interface UserContextData {
  self?: PersonData;
  /** True while the session query is in flight. Consumers can use it to avoid rendering logged-out content before the session is known. */
  loading: boolean;
  reload: () => void;
}

const defaultUserContext: UserContextData = {
  loading: true,
  reload: () => {}
};

const UserContext = createContext<UserContextData>(defaultUserContext);

// The session query returns the auth state and the person in a single request.
// Unauthenticated users still receive a person value of null.

const UserProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();

  // The pathname is read through a ref, so navigation does not trigger a refetch.
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const [personData, setPersonData] = useState<PersonData | undefined>();
  const [loading, setLoading] = useState(true);

  const retrieveData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await execQuery(SessionQueryDocument, {}, "network-only");
      if (!result || !result.isAuthed) {
        router.replace("/");
        return;
      }

      const self = result.person as PersonData | undefined;
      if (!self) {
        return;
      }

      setPersonData(self);
      posthog.identify(self.id, { email: self.email, first_name: self.firstName, last_name: self.lastName });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    retrieveData();
  }, [retrieveData]);

  return (
    <UserContext
      value={{
        self: personData,
        loading,
        reload: () => retrieveData()
      }}
    >
      {children}
    </UserContext>
  );
};

export { UserContext, UserProvider };
