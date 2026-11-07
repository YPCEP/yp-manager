import { UserContext } from "@/lib/providers/UserProvider";
import { ReactNode, useContext, useEffect } from "react";
import { toast } from "react-toastify";

const ShowByFeature = ({ children, feature, error }: { children: ReactNode; feature: string; error?: string }) => {
  const self = useContext(UserContext).self;

  const shouldShow = self?.role?.features?.includes(feature);

  // Toast an error if inaccessible and an error is supplied
  useEffect(() => {
    if (shouldShow || !error || !self) {
      return;
    }

    toast.error(error);
  }, [feature, self]);

  // Just client side. Checks are done server side too.
  return shouldShow && children;
};

export default ShowByFeature;
