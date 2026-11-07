import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Progress } from "@/components/ui/progress";
import Link from "next/link";
import { useEffect, useState } from "react";

const StepProgress = ({
  url,
  label,
  completed,
  total,
  trackVariant,
  completionVariant
}: {
  url?: string;
  label: string;
  completed: number;
  total: number;
  trackVariant?: "none" | "dark" | "light" | "secondary";
  completionVariant?: "complete" | "incomplete" | "incompleteDark" | "incompleteSecondary";
}) => {
  const [progress, setProgress] = useState(0);

  // Delay progress bar fill.
  useEffect(() => {
    const setRealProgress = () => {
      setProgress((completed / total) * 100 + 2);
    };

    const timeout = window.setTimeout(setRealProgress, 10);
    return () => {
      window.clearTimeout(timeout);
    };
  }, [completed, total]);
  return (
    <>
      <VStack>
        <HStack>
          {url ? (
            <Link
              href={url}
              className="text-nowrap hover:underline"
            >
              {label}
            </Link>
          ) : (
            <span className="text-nowrap">{label}</span>
          )}
          <span className="ms-auto">
            {completed}/{total}
          </span>
        </HStack>
        <Progress
          value={progress}
          completion={completed >= total ? "complete" : completionVariant}
          trackVariant={trackVariant}
        />
      </VStack>
    </>
  );
};

export { StepProgress };
