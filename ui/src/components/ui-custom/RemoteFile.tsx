"use client";

import { getFileUrl } from "@/lib/api/uploads";
import { ImgHTMLAttributes, ReactNode, useEffect, useState } from "react";

/**
Resolve a stored file uri to a short-lived, pre-signed URL.
 */
const useFileUrl = (uri?: string): string | undefined => {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    let active = true;

    if (!uri) {
      setUrl(undefined);
      return;
    }

    getFileUrl(uri)
      .then((resolved) => {
        if (active) setUrl(resolved);
      })
      .catch(() => {
        if (active) setUrl(undefined);
      });

    return () => {
      active = false;
    };
  }, [uri]);

  return url;
};

/**
An image stored in a private bucket. Storage needs a pre-signed URL, so the
fallback is shown until the URL is ready, or when the file is missing.
 */
const RemoteImage = ({
  uri,
  fallback,
  ...props
}: { uri?: string; fallback: ReactNode } & ImgHTMLAttributes<HTMLImageElement>) => {
  const url = useFileUrl(uri);

  if (!uri || !url) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={url}
      alt=""
      {...props}
    />
  );
};

export { RemoteImage, useFileUrl };
