import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus, InputSubmitProps } from "@/components/ui-custom/InputPlus";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Captcha } from "@/components/utils/Captcha";
import { checkRegistrationEmail } from "@/lib/api/forms";
import { storageGet, storageRemove, storageSet } from "@/lib/storage";
import { CircleX, Shield } from "lucide-react";
import Link from "next/link";
import { ChangeEvent, Fragment, useEffect, useRef, useState } from "react";

// The value of a form field, as entered by the user. Text fields hold strings and file fields hold files.
type FormValue = string | File | undefined;

interface FormInput {
  key: string;
  label: string;
  note?: string;
  required: boolean;
  type: string;
  placeholder?: string;
}

interface FormSelectOption {
  key: string;
  label: string;
}

interface FormSelect {
  key: string;
  label: string;
  note?: string;
  required: boolean;
  options: FormSelectOption[];
  defaultOption?: string;
}

interface FormFile {
  key: string;
  label: string;
  note?: string;
  required: boolean;
  accept: string;
}

// A null field is a layout placeholder that renders as an empty column.
interface FormGroup {
  id: string;
  fields: (FormInput | FormSelect | FormFile | null)[];
}

interface FormSection {
  id: string;
  groups: FormGroup[];
}

interface FormDef {
  sections: FormSection[];
  submitLabel: string;
}

const FormField = ({
  field,
  value,
  warning,
  setValue
}: {
  field: FormInput | FormSelect | FormFile;
  value?: FormValue;
  warning?: string;
  setValue: (value: FormValue) => void;
}) => {
  return (
    <>
      <VStack className="text-left">
        <Label
          htmlFor={field.key}
          className="text-nowrap"
          data-testid={`form-label-${field.key}`}
        >
          {field.label}
          {field.required && <span className="text-red">*</span>}
        </Label>
        {"accept" in field ? (
          // File upload.
          <>
            <InputPlus
              id={field.key}
              type="file"
              onChange={(e: InputSubmitProps) =>
                setValue(e.target instanceof HTMLInputElement ? e.target.files?.[0] : undefined)
              }
              accept={field.accept}
            />
          </>
        ) : "type" in field ? (
          // Input field.
          <>
            <InputPlus
              id={field.key}
              type={field.type}
              placeholder={field.placeholder || ""}
              value={typeof value === "string" ? value : ""}
              onChange={(e: InputSubmitProps) => setValue(e.target.value)}
              multiline={field.type == "textarea"}
            />
          </>
        ) : "options" in field ? (
          // Select field.
          <>
            <NativeSelect
              id={field.key}
              value={typeof value === "string" ? value : (field.defaultOption ?? "")}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => setValue(e.target.value)}
            >
              {field.options.map((option: FormSelectOption) => (
                <NativeSelectOption
                  key={option.key || option.label}
                  value={option.key !== undefined ? option.key : option.label}
                  data-testid="select-item"
                >
                  {option.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </>
        ) : null}
        {warning && <span className="text-warning text-xs font-semibold">{warning}</span>}
        {field.note && <span className="text-xs">{field.note}</span>}
      </VStack>
    </>
  );
};

interface FormFieldValue {
  label: string;
  value?: FormValue;
  required: boolean;
}

const Form = ({
  data,
  action,
  storageKey
}: {
  data?: FormDef;
  action: (captchaToken: string, data: Record<string, string | File>) => Promise<string | undefined>;
  storageKey?: string;
}) => {
  const [fields, setFields] = useState<{ [key: string]: FormFieldValue }>({});
  const [warnings, setWarnings] = useState<{ [key: string]: string }>({});
  const [error, setError] = useState<string>("");
  const emailCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (emailCheckTimeoutRef.current) {
        clearTimeout(emailCheckTimeoutRef.current);
      }
    };
  }, []);

  const populateFields = (reset = false) => {
    if (!data) {
      return;
    }

    // Load saved data from local storage if available.
    let savedData: Record<string, string> = {};
    if (!reset && storageKey) {
      savedData = storageGet<Record<string, string>>(storageKey) ?? {};
    }

    const newFields: { [key: string]: FormFieldValue } = {};

    for (const section of data.sections) {
      for (const group of section.groups) {
        for (const field of group.fields) {
          if (!field) {
            continue;
          }

          const savedValue = !reset
            ? (savedData[field.key] ?? ("defaultOption" in field ? field.defaultOption : undefined))
            : "defaultOption" in field
              ? field.defaultOption
              : undefined;

          newFields[field.key] = {
            required: field.required,
            label: field.label,
            value: savedValue
          };
        }
      }
    }

    // Clear warnings when resetting the form.
    if (reset) {
      setWarnings({});
    }

    setFields(newFields);
  };

  useEffect(() => {
    populateFields();
  }, [data, storageKey]);

  const setValue = (key: string, value: FormValue) => {
    setFields((prev) => {
      const updated = {
        ...prev,
        [key]: {
          ...prev[key],
          value
        }
      };

      // Persist string values to local storage if storageKey is configured.
      if (storageKey) {
        const toSave: Record<string, string> = {};
        for (const [k, f] of Object.entries(updated)) {
          if (typeof f?.value === "string" && f.value !== "") {
            toSave[k] = f.value;
          }
        }

        if (Object.keys(toSave).length > 0) {
          storageSet(storageKey, toSave);
        } else {
          storageRemove(storageKey);
        }
      }

      // Check if an existing registration exists when the email box is changed.
      if (key.toLowerCase() === "email" && typeof value === "string") {
        if (emailCheckTimeoutRef.current) {
          clearTimeout(emailCheckTimeoutRef.current);
        }

        const trimmedEmail = value.trim();
        if (trimmedEmail.length > 3 && trimmedEmail.includes("@") && trimmedEmail.includes(".")) {
          emailCheckTimeoutRef.current = setTimeout(async () => {
            const exists = await checkRegistrationEmail(trimmedEmail);
            if (exists) {
              const warningMessage =
                "That email has already been registered and cannot be used again. If you recently registered, please wait for review. Applying again will not accelerate the process.";
              setWarnings((prevWarnings) => ({ ...prevWarnings, [key]: warningMessage }));
            } else {
              setWarnings((prevWarnings) => {
                const nextWarnings = { ...prevWarnings };
                delete nextWarnings[key];
                return nextWarnings;
              });
            }
          }, 500);
        } else {
          setWarnings((prevWarnings) => {
            const nextWarnings = { ...prevWarnings };
            delete nextWarnings[key];
            return nextWarnings;
          });
        }
      }

      return updated;
    });
  };

  const handleCaptchaSubmit = (captchaToken: string) => {
    const formData: Record<string, string | File> = {};

    for (const key of Object.keys(fields)) {
      const field = fields[key];

      // Ensure required fields are filled out.
      const value = field.value || "";
      if (field.required && !value) {
        setError(`${field.label} is a required field.`);
        return;
      }

      formData[key] = value;
    }

    // If action returns an error, we show it. Otherwise, we assume action did something like redirect the page.
    action(captchaToken, formData)
      .then((error?: string) => {
        if (error) {
          setError(error);
        } else {
          // Clear local storage and reset fields when form submission succeeds.
          if (storageKey) {
            storageRemove(storageKey);
          }
          populateFields(true);
        }
      })
      .catch(() => {
        setError("An unexpected error occurred.");
      });
  };

  return (
    <>
      <hr className="border w-full" />

      <Skeleton
        deps={[data !== undefined]}
        height={200}
      >
        <VStack gap={20}>
          {data?.sections.map((section: FormSection) => (
            <Fragment key={section.id}>
              <VStack gap={18}>
                {section.groups.map((group: FormGroup) => (
                  <HStack key={group.id}>
                    {group.fields.map((field: FormInput | FormSelect | FormFile | null, i) => {
                      if (!field) {
                        return (
                          <div
                            key={`${group.id}_blank_${i}`}
                            className="w-full"
                          />
                        );
                      }
                      return (
                        <div
                          key={field.key}
                          className="w-full overflow-hidden"
                          data-testid={`form-field-${field.key}`}
                        >
                          <FormField
                            field={field}
                            value={fields[field.key]?.value}
                            warning={warnings[field.key]}
                            setValue={(value: FormValue) => setValue(field.key, value)}
                          />
                        </div>
                      );
                    })}
                  </HStack>
                ))}
              </VStack>
              <hr className="border" />
            </Fragment>
          ))}
        </VStack>
      </Skeleton>

      <VStack
        gap={16}
        className="w-full"
      >
        {error && (
          <HStack
            className="text-red"
            align="center"
          >
            <div>
              <CircleX size={18} />
            </div>
            <span className="text-left">{error}</span>
          </HStack>
        )}

        <Captcha onSubmit={handleCaptchaSubmit}>
          <Button
            size="lg"
            className="max-w-40"
            data-testid="form-submit-button"
          >
            Submit
          </Button>
        </Captcha>

        <HStack
          align="center"
          gap={4}
        >
          <div>
            <Shield size={18} />
          </div>
          <small className="max-w-140 text-left">
            The information you provide in your submission will be handled in accordance with our{" "}
            <Link
              href="/privacy-policy"
              className="text-accent"
              target="_blank"
            >
              privacy policy
            </Link>
            .
          </small>
        </HStack>
      </VStack>
    </>
  );
};

export { Form };
export type { FormDef, FormFieldValue, FormGroup, FormInput, FormSection, FormSelect, FormSelectOption };
