import { VStack } from "@/components/ui-custom/Flex";
import Script from "next/script";
import { ReactNode } from "react";

/**
The reCAPTCHA Enterprise global, loaded by the script tag below.
 */
declare global {
  interface Window {
    grecaptcha?: {
      enterprise: {
        ready: (callback: () => void) => void;
        execute: (siteKey: string, options: { action: string }) => Promise<string>;
      };
    };
  }
}

const Captcha = ({ children, onSubmit }: { children: ReactNode; onSubmit: (token: string) => void }) => {
  const siteKey = process.env.NEXT_PUBLIC_CAPTCHA_SITE_KEY;

  const handleClick = () => {
    if (!siteKey) {
      // Dev maybe?
      onSubmit("");
      return;
    }

    window.grecaptcha?.enterprise.ready(() => {
      window.grecaptcha?.enterprise
        .execute(siteKey, { action: "register" })
        .then((token) => {
          onSubmit(token);
        })
        .catch(() => {
          // A failed challenge cannot produce a token, so surface it as such.
          onSubmit("");
        });
    });
  };

  return (
    <>
      {siteKey && <Script src={`https://www.google.com/recaptcha/enterprise.js?render=${siteKey}`} />}
      <VStack
        onClick={() => handleClick()}
        className="g-recaptcha"
      >
        {children}
      </VStack>
    </>
  );
};

export { Captcha };
