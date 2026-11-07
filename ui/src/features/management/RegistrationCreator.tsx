import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Form, FormDef } from "@/components/ui-custom/Form";
import { ImageGraphic } from "@/components/ui-custom/ImageGraphic";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Panel } from "@/components/ui-custom/panel/Panel";
import { KVTableList } from "@/components/ui-custom/table/KVTableList";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TopbarContext } from "@/features/navbar/Topbar";
import { CreatorWritableRolesQueryDocument } from "@/graphql";
import { createBlankRegistration, createImportedRegistration, submitRepresentedRegistration } from "@/lib/api/forms";
import { generateCoachForm, generateYPForm } from "@/lib/forms/generateForms";
import { execQuery } from "@/lib/graphql/client";
import { RoleData } from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import { StepBack, StepForward } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Papa from "papaparse";
import posthog from "posthog-js";
import { useContext, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "react-toastify";
import XLSX from "xlsx";

const RegistrationForm = ({ role }: { role: "youngprofessional" | "coach" }) => {
  const router = useRouter();

  const [formData, setFormData] = useState<FormDef | undefined>();

  const roleName = role == "youngprofessional" ? "Young Professional" : "Coach/Mentor";

  const getFormData = async () => {
    if (role === "youngprofessional") {
      setFormData(await generateYPForm());
    } else {
      setFormData(await generateCoachForm());
    }
  };

  useEffect(() => {
    getFormData();
  }, [role]);

  const submit = async (data: Record<string, string | File>, role: string) => {
    const body = new FormData();

    const groupId = data.group_id as string;
    delete data.group_id;

    // Add all files to form body
    Object.keys(data).forEach((key: string) => body.append(key, data[key]));

    const response = await submitRepresentedRegistration(role, groupId, body);
    if ("detail" in response) {
      return response.detail as string;
    }

    if (!("id" in response)) {
      return "An unexpected error occurred.";
    }

    // Clear persisted form data upon successful submission.
    if (typeof window !== "undefined") {
      localStorage.removeItem(`represented_registration_form_${role}`);
    }

    posthog.capture("Register Represented", { data: data });
    toast.success("Registration created successfully.");
    router.push(`/manage/registrations/view/${response.id}`);
    return;
  };

  const handleSubmit = async (_: string, data: Record<string, string | File>) => submit(data, role);

  return (
    <>
      <VStack
        gap={16}
        className="md:p-12 mx-auto"
      >
        <div
          className="text-2xl text-center"
          data-testid="registration-form-title"
        >
          {roleName} Registration Form
        </div>
        <div className="text-lg text-center">
          Fill out this form on behalf of the {roleName}. Use their name, email, and signature.
        </div>
        <Panel>
          <div className="mx-auto my-8">
            <Form
              data={formData}
              action={handleSubmit}
              storageKey={`represented_registration_form_${role}`}
            />
          </div>
        </Panel>
      </VStack>
    </>
  );
};

const BlankCreator = () => {
  const router = useRouter();
  const self = useContext(UserContext).self;

  const [roles, setRoles] = useState<RoleData[] | undefined>();

  // The blank registration pending confirmation, if any.
  const [confirmAction, setConfirmAction] = useState<RoleData | undefined>();

  const syncData = async () => {
    const roles = (await execQuery(CreatorWritableRolesQueryDocument))?.roles as RoleData[] | undefined;
    setRoles(roles?.filter((role) => self?.role.canWriteIds.includes(role.id)));
  };

  useEffect(() => {
    syncData();
  }, []);

  const handleCreateBlank = async (role: RoleData) => {
    const id = await createBlankRegistration(role.id);

    if (!id) {
      return;
    }

    posthog.capture("Register Blank");
    toast.success("Registration created successfully.");
    setConfirmAction(undefined);
    router.push(`/manage/registrations/view/${id}`);
  };

  return (
    <>
      <ConfirmDialog
        open={confirmAction !== undefined}
        title={`Create this ${confirmAction?.name} registration?`}
        message="A blank registration will be created and opened for editing."
        onConfirm={() => confirmAction && handleCreateBlank(confirmAction)}
        onCancel={() => setConfirmAction(undefined)}
      />
      <VStack grow>
        <div className="m-auto min-w-120">
          <Card>
            <CardHeader className="text-center">
              <CardTitle data-testid="blank-registration-title">Create Blank Registration</CardTitle>
              <CardDescription>Select a Role</CardDescription>
            </CardHeader>
            <CardContent className="w-1/2 mx-auto">
              <VStack justify="center">
                {roles?.map((role) => (
                  <div key={role.id}>
                    <Button
                      variant="outline"
                      size="fill"
                      data-testid={`create-role-${role.id}`}
                      onClick={() => setConfirmAction(role)}
                    >
                      {role.name}
                    </Button>
                  </div>
                ))}
              </VStack>
            </CardContent>
          </Card>
        </div>
      </VStack>
    </>
  );
};

const ImportCreator = () => {
  const router = useRouter();
  const self = useContext(UserContext).self;

  const [roles, setRoles] = useState<RoleData[] | undefined>();

  // The guarded action pending confirmation, if any.
  const [confirmAction, setConfirmAction] = useState<
    { type: "import"; registration: Record<string, string> } | { type: "deleteField"; key: string } | undefined
  >();

  const [files, setFiles] = useState<File[] | undefined>();

  const [registrations, setRegistrations] = useState<{ [key: string]: string }[] | undefined>();
  const [previewIndex, setPreviewIndex] = useState<number>(1);

  const selectRef = useRef<HTMLSelectElement>(null);

  const { getRootProps, getInputProps } = useDropzone({ onDrop: setFiles, maxFiles: 1 });

  const syncData = async () => {
    const roles = (await execQuery(CreatorWritableRolesQueryDocument))?.roles as RoleData[] | undefined;
    setRoles(roles?.filter((role) => self?.role.canWriteIds.includes(role.id)));
  };

  const processData = (csv: string) => {
    const data = Papa.parse(csv, { header: true }).data as Record<string, string>[];
    if (data.length < 1) {
      toast.error("Data is empty.");
      return;
    }
    setRegistrations(
      data.map((registration) => {
        delete registration["__parsed_extra"];
        return registration;
      })
    );
  };

  const handleUploadCSV = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const csv = e.target?.result as string;
      processData(csv);
    };
    reader.readAsText(file);
  };

  const handleUploadXLSX = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const data = e.target?.result;
      const workBook = XLSX.read(data);

      if (workBook.SheetNames.length == 0) {
        toast.error("No sheet found in file");
        return;
      }
      if (workBook.SheetNames.length > 1) {
        toast.warn("Multiple sheets found in file. Only the first sheet will be processed.");
      }

      const sheet = workBook.Sheets[workBook.SheetNames[0]];
      const csv = XLSX.utils.sheet_to_csv(sheet);
      processData(csv);
    };
    reader.readAsArrayBuffer(file);
  };

  useEffect(() => {
    if (!files) {
      return;
    }

    const file = files[0];
    if (!file) {
      return;
    }

    if (file.name.toLowerCase().endsWith(".xlsx")) {
      handleUploadXLSX(file);
      return;
    }

    if (file.name.toLowerCase().endsWith(".csv")) {
      handleUploadCSV(file);
      return;
    }

    toast.error("Unsupported file type");
  }, [files]);

  useEffect(() => {
    syncData();
  }, []);

  const handleImport = async (registration: Record<string, string>) => {
    if (!registrations || !selectRef.current) {
      return; // Should never happen.
    }

    const roleId = selectRef.current.value;
    if (!roleId) {
      toast.error("No role selected");
      return;
    }

    const result = await createImportedRegistration(roleId, registration);
    if (!result) {
      return;
    }

    toast.success("Registration imported");
    setConfirmAction(undefined);
    selectRef.current.value = "";

    // Remove from preview data.
    const newRegistrations = registrations.filter((r) => r !== registration);
    setRegistrations(newRegistrations);

    // When all have completed.
    if (newRegistrations.length == 0) {
      toast.success("All registrations imported");
      router.push("/manage/registrations");
    }
  };

  const handleEdit = (key: string, value: string) => {
    if (!registrations) {
      return;
    }

    const registration = { ...registrations[previewIndex] };

    registration[key] = value;
    setRegistrations(registrations.map((item, index) => (index === previewIndex ? registration : item)));
  };

  const handleDelete = (key: string) => {
    if (!registrations) {
      return;
    }

    if (["Email", "First Name", "Last Name"].includes(key)) {
      toast.error("You cannot delete that field");
      return;
    }

    const registration = { ...registrations[previewIndex] };

    delete registration[key];
    setConfirmAction(undefined);
    setRegistrations(registrations.map((item, index) => (index === previewIndex ? registration : item)));
  };

  return (
    <>
      <ConfirmDialog
        open={confirmAction !== undefined}
        title={
          confirmAction?.type === "import"
            ? `Confirm this registration for ${confirmAction.registration["First Name"] || ""} ${
                confirmAction.registration["Last Name"] || ""
              }?`
            : `Delete the ${confirmAction?.key} field?`
        }
        message={
          confirmAction?.type === "import"
            ? "The registration will be imported with the fields shown in the preview."
            : "The field will be removed from the registration being imported."
        }
        confirmLabel={confirmAction?.type === "deleteField" ? "Delete" : "Confirm"}
        destructive={confirmAction?.type === "deleteField"}
        onConfirm={() => {
          if (confirmAction?.type === "import") {
            handleImport(confirmAction.registration);
          } else if (confirmAction?.type === "deleteField") {
            handleDelete(confirmAction.key);
          }
        }}
        onCancel={() => setConfirmAction(undefined)}
      />
      <VStack grow>
        {registrations ? (
          <VStack gap={16}>
            <HStack
              gap={16}
              className="mx-auto"
            >
              <Button
                size="icon"
                variant="invisible"
                onClick={() => setPreviewIndex((prev) => Math.max(prev - 1, 0))}
              >
                <StepBack
                  className="cursor-pointer my-auto"
                  size={18}
                />
              </Button>

              <span className="text-xl text-center my-auto select-none">
                <span className="text-accent-dark font-bold">Data Preview</span>
                &nbsp;
                <span className="text-gray">
                  ({previewIndex + 1}/{registrations.length})
                </span>
              </span>

              <Button
                size="icon"
                variant="invisible"
                onClick={() => setPreviewIndex((prev) => Math.min(prev + 1, registrations.length - 1))}
              >
                <StepForward
                  className="cursor-pointer my-auto"
                  size={18}
                />
              </Button>
            </HStack>

            <span className="text-center text-sm">
              If you leave this page, some registrations will not be imported and will appear as duplicates if you try
              again.
            </span>

            <KVTableList
              data={registrations[previewIndex]}
              onEdit={handleEdit}
              onDelete={(key) => setConfirmAction({ type: "deleteField", key })}
            />

            <VStack>
              <span className="text-lg">
                By pressing "Import", <b>you confirm</b> that you have checked the fields are correct and this
                registration is not a duplicate.
              </span>
              <span className="text-lg">
                Malformed data can cause problems for <b>other users</b>. Please check every field.
              </span>
              <HStack>
                <Button
                  size="sm"
                  data-testid="confirm-import-button"
                  onClick={() => setConfirmAction({ type: "import", registration: registrations[previewIndex] })}
                >
                  Import &nbsp; "{registrations[previewIndex]["First Name"] || ""}&nbsp;
                  {registrations[previewIndex]["Last Name"] || ""}"
                </Button>

                <HStack className="px-4 bg-background-solid rounded-lg border">
                  <span className="my-auto text-sm text-nowrap">Select a role:</span>
                  <select
                    ref={selectRef}
                    className="my-auto"
                  >
                    <option value="">Select a Role</option>
                    {roles?.map((role) => (
                      <option
                        key={role.id}
                        value={role.id}
                      >
                        {role.name}
                      </option>
                    ))}
                  </select>
                </HStack>
              </HStack>
            </VStack>
          </VStack>
        ) : (
          <VStack className="m-auto min-w-120">
            <div className="bg-background-solid rounded-lg shadow-sm">
              <VStack
                gap={16}
                className="p-16 m-auto text-center"
                {...getRootProps()}
              >
                <input
                  {...getInputProps()}
                  accept=".xlsx,.csv"
                  multiple={false}
                  data-testid="import-file-input"
                />
                <span className="text-lg">Drag File Here or</span>
                <Button
                  size="fit"
                  className="mx-auto"
                  data-testid="import-upload-button"
                >
                  Click to Upload
                </Button>
                <VStack gap={0}>
                  <span className="text-sm">Supported types: XLSX, CSV. One file maximum.</span>
                  <span className="text-sm">
                    Carefully follow the template. You will review data on the next screen.
                  </span>
                </VStack>
              </VStack>
            </div>

            <VStack
              gap={4}
              className="mx-auto text-center text-accent"
            >
              <Link
                href="/assets/templates/YoungProfessionalTemplate.xlsx"
                download
                data-testid="download-yp-template-link"
              >
                Download Young Professional Template
              </Link>
              <Link
                href="/assets/templates/CoachMentorTemplate.xlsx"
                download
                data-testid="download-coach-template-link"
              >
                Download Coach/Mentor Template
              </Link>
            </VStack>
          </VStack>
        )}
      </VStack>
    </>
  );
};

const CreationTypeFlow = () => {
  const router = useRouter();

  const handleSelectMethod = (method: string) => {
    router.push(`/manage/registrations/create?method=${method}`);
  };

  return (
    <>
      <VStack grow>
        <div className="m-auto min-w-120">
          <Card>
            <CardHeader>
              <CardTitle className="text-center">How would you like to begin?</CardTitle>
            </CardHeader>
            <CardContent className="md:mx-8">
              <HStack
                gap={32}
                align="stretch"
              >
                <VStack
                  gap={16}
                  grow
                  className="text-center"
                >
                  <ImageGraphic
                    src="/assets/images/undraw_collaboration_dtwk.svg"
                    alt="Registration form"
                  />
                  <span className="text-lg">Complete Registration Form</span>
                  <span className="text-sm">Fill out the default registration form</span>
                  <VStack>
                    <Button
                      size="sm"
                      variant="secondary"
                      data-testid="create-form-yp-button"
                      onClick={() => handleSelectMethod("ypForm")}
                    >
                      Young Professional Form
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      data-testid="create-form-coach-button"
                      onClick={() => handleSelectMethod("coachMentorForm")}
                    >
                      Coach/Mentor Form
                    </Button>
                  </VStack>
                </VStack>

                <VStack
                  gap={16}
                  grow
                  className="text-center"
                >
                  <ImageGraphic
                    src="/assets/images/undraw_spreadsheets_bh6n.svg"
                    alt="Keyboard and form"
                  />
                  <span className="text-lg">Import Data</span>
                  <span className="text-sm">Import data from a spreadsheet</span>
                  <VStack>
                    <Button
                      size="sm"
                      variant="secondary"
                      data-testid="import-data-button"
                      onClick={() => handleSelectMethod("import")}
                    >
                      Import Data
                    </Button>
                  </VStack>
                </VStack>

                <VStack
                  gap={16}
                  grow
                  className="text-center"
                >
                  <ImageGraphic
                    src="/assets/images/undraw_typewriter_d4km.svg"
                    alt="Keyboard and form"
                  />
                  <span className="text-lg">Enter Data Manually</span>
                  <span className="text-sm">Enter data for each field manually</span>
                  <VStack>
                    <Button
                      size="sm"
                      variant="secondary"
                      data-testid="create-blank-registration-button"
                      onClick={() => handleSelectMethod("blank")}
                    >
                      Create Blank Registration
                    </Button>
                  </VStack>
                </VStack>
              </HStack>
            </CardContent>
          </Card>
        </div>
      </VStack>
    </>
  );
};

const RegistrationCreator = () => {
  const params = useSearchParams();
  const method = params.get("method");

  const topbar = useContext(TopbarContext);

  useEffect(() => {
    topbar.setPaths([
      {
        name: "Management",
        url: "/manage"
      },
      {
        name: "Registrations",
        url: "/manage/registrations"
      },
      {
        name: "Create"
      }
    ]);
  }, []);

  return (
    <>
      <div className="main-content">
        {!method && <CreationTypeFlow />}
        {method == "ypForm" && <RegistrationForm role="youngprofessional" />}
        {method == "coachMentorForm" && <RegistrationForm role="coach" />}
        {method == "import" && <ImportCreator />}
        {method == "blank" && <BlankCreator />}
      </div>
    </>
  );
};

export { RegistrationCreator };
