import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus, InputSubmitProps } from "@/components/ui-custom/InputPlus";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { UserContext } from "@/lib/providers/UserProvider";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useContext, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

const MotionCard = motion.create(Card);
const MotionVStack = motion.create(VStack);

const Login = () => {
  const router = useRouter();
  const { self, loading } = useContext(UserContext);
  const isAuthed = self !== undefined;

  const [error, setError] = useState<string | null>(null);
  const [showEmailInput, setShowEmailInput] = useState(false);

  useEffect(() => {
    if (!loading && isAuthed) {
      router.push("/dashboard");
    }
  }, [loading, isAuthed, router]);

  const handleEmailLogin = (e: InputSubmitProps) => {
    const address = e.target.value;
    if (!address.match(/[^@]+@[^@]+\.[^@]+/)) {
      setError("Invalid email address");
      return;
    }
    // The email login endpoint performs the redirect itself, so it is used as the navigation target.
    const url = `/api/auth/redirect/email?address=${address}`;
    router.push(url);
  };

  return (
    <>
      <MotionCard
        layout
        className="grow max-w-100 p-2"
      >
        <CardContent>
          <MotionVStack
            gap={16}
            align="center"
            layout="position"
          >
            <Link href="/api/auth/redirect/google">
              <VStack gap={16}>
                <Image
                  src="/assets/images/google_sign_in.svg"
                  alt="Sign in with Google"
                  width={200}
                  height={200}
                />
              </VStack>
            </Link>

            <Link href="/api/auth/redirect/linkedin">
              <Image
                src="/assets/images/linkedin_sign_in.png"
                alt="Sign in with LinkedIn"
                width={200}
                height={200}
              />
            </Link>

            <Button
              variant="outline"
              className="rounded-4xl h-12 w-50"
              onClick={() => setShowEmailInput(!showEmailInput)}
            >
              <span className="w-45.5 text-med">Sign in with Email</span>
            </Button>

            <motion.div
              layout
              className="w-full"
            >
              {showEmailInput && (
                // Fixed height to reserve space for error text.
                <div className="h-18">
                  <InputPlus
                    type="email"
                    placeholder="Enter your email"
                    onSubmit={handleEmailLogin}
                    actionLabel="Send Code"
                  />
                  <span className="text-sm text-red">{error}</span>
                </div>
              )}
            </motion.div>
          </MotionVStack>

          <MotionVStack
            layout="position"
            align="center"
          >
            <VStack className="text-left max-w-70">
              <small>Only approved registrations can sign in. Use the email you registered with.</small>
              <small>
                By signing in, you agree that you have read and accept our{" "}
                <Link
                  href="/privacy-policy"
                  className="text-blue-700 hover:underline"
                  target="_blank"
                >
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link
                  href="/terms-of-service"
                  className="text-blue-700 hover:underline"
                  target="_blank"
                >
                  Terms of Service
                </Link>{" "}
                (updated <strong>June 1 2026</strong>).
              </small>
            </VStack>
          </MotionVStack>
        </CardContent>
      </MotionCard>
    </>
  );
};

const ERROR_MAP: Record<string, string> = {
  "registration-not-found": "You have not registered for the program. Please do so to access YP Manager."
};

const Landing = () => {
  const params = useSearchParams();
  const registrationNotFound = useMemo(() => params.get("error") == "registration-not-found", [params]);

  useEffect(() => {
    const error = params.get("error");
    if (!error || !(error in ERROR_MAP)) {
      return;
    }
    toast.error(ERROR_MAP[error], { toastId: error });
  }, [params]);

  return (
    <>
      <VStack
        grow
        align="center"
        className="min-h-screen p-8 md:px-12"
      >
        <VStack
          grow
          className="max-w-400"
          gap={40}
        >
          <VStack
            className="md:flex-row! text-nowrap"
            align="center"
            justify="space-between"
            gap={20}
          >
            <HStack align="center">
              <Image
                src="/assets/images/YPCEP_LOGO.png"
                alt="YPCEP Logo"
                width={40}
                height={40}
              />
              <span className="text-2xl">YP Manager</span>
            </HStack>
            <HStack gap={32}>
              <Link
                href="https://byums-mentoring.byu.edu"
                target="_blank"
                className="hover:underline"
              >
                About Us
              </Link>
              <Link
                href="https://byums-mentoring.byu.edu/testimonials"
                target="_blank"
                className="hover:underline"
              >
                Testimonials
              </Link>
              <Link
                href="https://docs.ypcep.org"
                target="_blank"
                className="hover:underline"
              >
                User Guide
              </Link>
            </HStack>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="lg"
                  variant={registrationNotFound ? "default" : "outline"}
                  animation={registrationNotFound ? "blink" : "default"}
                >
                  Join the Program
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <Link
                  href="https://byums-mentoring.byu.edu/young-professionals-registration"
                  target="_blank"
                >
                  <DropdownMenuItem>Register as Young Professional</DropdownMenuItem>
                </Link>
                <Link
                  href="https://byums-mentoring.byu.edu/coaches-registration"
                  target="_blank"
                >
                  <DropdownMenuItem>Register as Coach/Mentor</DropdownMenuItem>
                </Link>
              </DropdownMenuContent>
            </DropdownMenu>
          </VStack>
          <HStack
            grow
            align="center"
            className="max-h-220"
            gap={48}
          >
            <VStack
              className="h-full max-h-180"
              gap={48}
            >
              <VStack
                justify="center"
                gap={24}
              >
                <VStack className="text-center md:text-left">
                  <span className="uppercase text-nowrap text-2xl md:text-5xl font-medium">Oversee Your</span>
                  <span className="uppercase text-nowrap text-5xl md:text-7xl font-bold text-accent-dark">
                    Mentorship
                  </span>
                  <span className="font-medium text-gray">The Young Professionals Career Engagement Program</span>
                </VStack>
                <VStack className="max-w-120 md:max-w-200 text-sm">
                  <span>
                    The BYU Management Society is engaged with individuals ages 16-35 around the world providing free
                    career mentoring. Our members seek to give back to their professions by helping the next generation
                    to build successful careers.
                  </span>
                  <span>
                    YP Manager is the CRM tool for the program. More information on the program can be found{" "}
                    <Link
                      href="https://byums-mentoring.byu.edu"
                      target="_blank"
                      className="text-blue-700 hover:underline"
                    >
                      here
                    </Link>
                    .
                  </span>
                </VStack>
              </VStack>
              <HStack className="justify-center md:justify-start!">
                <Login />
              </HStack>
            </VStack>
            <VStack className="hidden! lg:flex!">
              <Image
                src="/assets/images/LandingHero.png"
                alt="YP Manager Interface Screenshot"
                width={512}
                height={666}
                className="rounded-lg border-8 border-accent-dark"
              />
            </VStack>
          </HStack>
        </VStack>
      </VStack>
    </>
  );
};

export { Landing };
