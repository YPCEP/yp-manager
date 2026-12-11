import { HStack, VStack } from "@/components/ui-custom/Flex";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TopbarContext } from "@/features/navbar/Topbar";
import { MyRegistration } from "@/features/registration/MyRegistration";
import { deleteAccount, getPreferences, updatePreferences } from "@/lib/api/preferences";
import { AppContext } from "@/lib/providers/AppProvider";
import { storageGet, storageSet } from "@/lib/storage";
import { AlertTriangle, Mail, Shield, Sparkles } from "lucide-react";
import Link from "next/link";
import posthog, { EarlyAccessFeature } from "posthog-js";
import { useActiveFeatureFlags } from "posthog-js/react";
import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";

const PrefOption = ({
  label,
  description,
  enabled,
  onToggle
}: {
  label: string;
  description: string;
  enabled?: boolean;
  onToggle: (enabled: boolean) => void;
}) => {
  const [checked, setChecked] = useState<boolean>(enabled || false);

  const toggle = () => {
    onToggle(!checked);
    setChecked(!checked);
  };

  return (
    <>
      <VStack>
        <HStack gap={16}>
          <input
            type="checkbox"
            checked={enabled || false}
            onChange={(e) => onToggle(e.target.checked)}
          />
          <span
            onClick={() => toggle()}
            className="cursor-default select-none"
          >
            {label}
          </span>
        </HStack>
        <small>{description}</small>
      </VStack>
    </>
  );
};

const EmailPreferences = () => {
  const [emailTypes, setEmailTypes] = useState<string[] | undefined>(undefined);

  const syncData = async () => {
    const data = await getPreferences();
    if (data) {
      setEmailTypes(data.email_types);
    }
  };

  const updatePreference = (key: string, value: boolean) => {
    if (!emailTypes) {
      return;
    }

    let newEmailTypes = [...emailTypes];

    // Add preference if the value is true
    if (value) {
      newEmailTypes = [...newEmailTypes, key];
    }

    // Remove preference if the value is false
    if (newEmailTypes.includes(key) && !value) {
      newEmailTypes.splice(newEmailTypes.indexOf(key), 1);
    }

    setEmailTypes(newEmailTypes);
  };

  const handleSave = async () => {
    if (!emailTypes) {
      return;
    }

    const success = await updatePreferences({ email_types: emailTypes });
    if (success) {
      toast.success("Your preference has been saved!");
    }
  };

  useEffect(() => {
    syncData();
  }, []);

  return (
    <>
      <Card align="left">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail size={24} />
            Email Preferences
          </CardTitle>
          <CardDescription>Select the email types you would like to receive:</CardDescription>
        </CardHeader>
        <CardContent>
          <VStack gap={16}>
            <PrefOption
              label="New Registrations"
              description="Be alerted when someone registers in your region. This applies to Region Specialists/Facilitators and Program Leaders only."
              enabled={emailTypes?.includes("new_registration")}
              onToggle={(enabled) => updatePreference("new_registration", enabled)}
            />
            <PrefOption
              label="Unreviewed Registrations"
              description="Be alerted when a pending registration is not reviewed. Emails are sent every three days. This applies to Region Specialists/Facilitators and Program Leaders only."
              enabled={emailTypes?.includes("new_registration_reminder")}
              onToggle={(enabled) => updatePreference("new_registration_reminder", enabled)}
            />
            <PrefOption
              label="Assigned Activities"
              description="Be alerted when a Coach/Mentor assigns you an activity. This applies to Young Professionals only."
              enabled={emailTypes?.includes("new_activity")}
              onToggle={(enabled) => updatePreference("new_activity", enabled)}
            />
            <PrefOption
              label="Release Notes"
              description="Get a summary of new application updates each time they are available."
              enabled={emailTypes?.includes("release_notes")}
              onToggle={(enabled) => updatePreference("release_notes", enabled)}
            />
            <Button
              size="fit"
              onClick={handleSave}
            >
              Save Preferences
            </Button>
          </VStack>
        </CardContent>
      </Card>
    </>
  );
};

const EarlyAccessFeatures = () => {
  const activeFlags = useActiveFeatureFlags();

  const [featureList, setFeatureList] = useState<EarlyAccessFeature[] | undefined>();

  useEffect(() => {
    posthog.getEarlyAccessFeatures((features) => {
      if (!features) {
        return;
      }

      setFeatureList(features);
    }, true);
  }, [activeFlags]);

  const handleToggle = (feature: EarlyAccessFeature) => {
    if (!feature.flagKey) {
      return;
    }
    const enabled = activeFlags.includes(feature.flagKey);
    posthog.updateEarlyAccessFeatureEnrollment(feature.flagKey, !enabled);
  };

  return (
    <>
      <Card align="left">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles size={24} />
            Early Access Features
          </CardTitle>
          <CardDescription>
            These features are in development and may be unstable or have unexpected behavior. Some features may require
            a page refresh to take effect.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton
            height={100}
            width="100%"
            deps={[activeFlags, featureList]}
          >
            <VStack gap={16}>
              {featureList
                ?.filter((feature: EarlyAccessFeature) => feature.flagKey)
                .map((feature: EarlyAccessFeature) => {
                  const enabled = activeFlags.includes(feature.flagKey || "");
                  return (
                    <VStack key={feature.flagKey}>
                      <HStack gap={12}>
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => {
                            handleToggle(feature);
                          }}
                        />
                        <span>{feature.name}</span>
                      </HStack>
                      <span className="text-sm">{feature.description}</span>
                    </VStack>
                  );
                })}
            </VStack>
            {featureList?.length == 0 && (
              <span className="text-sm">No early access features are currently available.</span>
            )}
          </Skeleton>
        </CardContent>
      </Card>
    </>
  );
};

const PrivacySettings = () => {
  const [isCapturing, setIsCapturing] = useState<boolean | undefined>();
  const [allowAi, setAllowAi] = useState<boolean | undefined>();

  const syncData = async () => {
    const data = await getPreferences();
    if (data) {
      setAllowAi(data.allow_ai);
      setIsCapturing(data.enable_analytics);
    }
  };

  // Re-sync whenever preferences change elsewhere (e.g. the consent banner).
  const { preferencesVersion } = useContext(AppContext);
  useEffect(() => {
    syncData();
  }, [preferencesVersion]);

  const handleAiToggle = async (enabled: boolean) => {
    setAllowAi(enabled);
    const success = await updatePreferences({ allow_ai: enabled });
    if (success) {
      toast.success(enabled ? "AI features enabled" : "AI features disabled");
    }
  };

  const handleAnalyticsToggle = async (enabled: boolean) => {
    if (!enabled) {
      posthog.opt_out_capturing();
      setIsCapturing(false);
      await updatePreferences({ enable_analytics: false });
      toast.success("Disabled analytics");
    } else {
      posthog.opt_in_capturing();
      setIsCapturing(true);
      await updatePreferences({ enable_analytics: true });
      toast.success("Enabled analytics");
    }

    // If banner is showing, hide it and reload.
    if ((storageGet<boolean>("showBanner") ?? true) === true) {
      storageSet("showBanner", false);
      window.location.reload();
    }
  };
  return (
    <>
      <Card align="left">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield size={24} />
            Privacy Settings
          </CardTitle>
          <CardDescription>
            We use cookies and similar technologies to analyze site performance and fix bugs. This helps us improve our
            service. You can change your choice at any time using these settings. Read our&nbsp;
            <Link
              href="/privacy-policy"
              className="text-accent"
            >
              privacy policy
            </Link>
            &nbsp;for more information.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton
            height={200}
            width="100%"
            deps={[isCapturing !== undefined, allowAi !== undefined]}
          >
            <VStack gap={16}>
              <PrefOption
                label="Enable Analytics"
                description="Help us improve our service by allowing cookies and similar technologies to analyze site performance."
                enabled={isCapturing}
                onToggle={handleAnalyticsToggle}
              />

              <PrefOption
                label="Enable AI Processing"
                description="Allows generative AI to process your data to provide summaries and insights. Disabling this prevents others from finding you with Matcher."
                enabled={allowAi}
                onToggle={handleAiToggle}
              />
            </VStack>
          </Skeleton>
        </CardContent>
      </Card>
    </>
  );
};

const AccountSettings = () => {
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState<boolean>(false);

  const handleDelete = async () => {
    setDeleteConfirmOpen(false);
    setIsDeleting(true);
    const success = await deleteAccount();
    if (success) {
      toast.success("Account deleted successfully.");
      window.location.href = "/api/auth/logout";
    } else {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Delete your account?"
        message="Your account and all associated data will be permanently deleted. This is immediate and irreversible."
        confirmLabel="Delete account"
        cancelLabel="Keep account"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
      <Card align="left">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle size={24} />
            Danger Zone
          </CardTitle>
          <CardDescription>
            Permanently delete your account and all associated data. This is immediate and irreversible.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="destructive"
            size="fit"
            onClick={() => setDeleteConfirmOpen(true)}
            disabled={isDeleting}
          >
            {isDeleting ? "Deleting..." : "Delete Account"}
          </Button>
        </CardContent>
      </Card>
    </>
  );
};

const Preferences = () => {
  const topbar = useContext(TopbarContext);

  useEffect(() => {
    topbar.setPaths([
      {
        name: "Preferences",
        url: "/preferences"
      }
    ]);
  }, []);

  return (
    <>
      <div className="main-content">
        <div className="mx-auto grid items-start gap-6 xl:grid-cols-2">
          <VStack
            gap={24}
            className="row-start-2 xl:row-start-1 max-w-160"
          >
            <EmailPreferences />
            <EarlyAccessFeatures />
            <PrivacySettings />
            <AccountSettings />
          </VStack>
          <MyRegistration />
        </div>
      </div>
    </>
  );
};

export { Preferences };
