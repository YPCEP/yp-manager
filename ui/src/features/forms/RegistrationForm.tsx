import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Form, FormDef } from "@/components/ui-custom/Form";
import { Card, CardContent } from "@/components/ui/card";
import { submitRegistration } from "@/lib/api/forms";
import { generateCoachForm, generateYPForm } from "@/lib/forms/generateForms";
import { Info, Mail } from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { useEffect, useState } from "react";

const RegistrationForm = ({
  title,
  description,
  role,
  formData
}: {
  title: string;
  description: string[];
  role: string;
  formData?: FormDef;
}) => {
  const router = useRouter();
  const params = useSearchParams();
  const invite = params.get("invite");

  const submit = async (captchaToken: string, data: Record<string, string | File>, role: string) => {
    const body = new FormData();
    body.append("token", captchaToken);

    // Add invitation token if available.
    if (invite) {
      body.append("invite", invite as string);
    }

    const groupId = data.group_id as string;
    delete data.group_id;

    // Add all files to form body.
    Object.keys(data).forEach((key: string) => body.append(key, data[key]));

    const response = await submitRegistration(role, groupId, body);
    if (typeof response === "string") {
      return response;
    }

    if (response) {
      posthog.capture("Register", { data: data });

      // Clear persisted form data upon successful submission.
      if (typeof window !== "undefined") {
        localStorage.removeItem(`registration_form_${role}`);
      }

      if (invite) {
        router.push("/"); // Login.
        return;
      }

      router.push("/register-success");
      return;
    }

    return "An unexpected error occurred.";
  };

  const handleSubmit = async (captchaToken: string, data: Record<string, string | File>) =>
    submit(captchaToken, data, role);

  return (
    <>
      <div className="md:p-12 mx-auto">
        <Card className="rounded-none! md:rounded-xl!">
          <CardContent>
            <VStack
              grow
              justify="center"
              align="center"
              className="text-center"
              gap={24}
            >
              <VStack align="center">
                <Image
                  src="/assets/images/YPCEP_LOGO.png"
                  alt="YPCEP Logo"
                  width={100}
                  height={100}
                />
                <span>Young Professional Career Engagement Program</span>
                <h1 data-testid="registration-form-title">{title}</h1>
              </VStack>

              <VStack gap={16}>
                {description.map((p: string) => (
                  <p
                    className="max-w-200 text-left text-sm"
                    key={p}
                  >
                    {p}
                  </p>
                ))}
              </VStack>

              <HStack
                align="center"
                gap={12}
              >
                <div>
                  <Info size={18} />
                </div>
                <small className="max-w-140 text-left">
                  Your responses on this form will be saved until you submit, even if you leave the page. However,
                  uploaded files will have to be reattached when you return.
                </small>
              </HStack>

              {invite && (
                <HStack
                  align="center"
                  justify="center"
                  gap={12}
                  className="text-accent"
                >
                  <div>
                    <Mail size={24} />
                  </div>
                  <span className="max-w-140 text-left font-medium">
                    You have been invited to manage a program participant. After completing this form, you will be able
                    to view and manage their registration after approval.
                  </span>
                </HStack>
              )}

              <Form
                data={formData}
                action={handleSubmit}
                storageKey={`registration_form_${role}`}
              />
            </VStack>
          </CardContent>
        </Card>
      </div>
    </>
  );
};

const YPRegistrationForm = () => {
  const [formData, setFormData] = useState<FormDef | undefined>();

  const getForm = async () => {
    setFormData(await generateYPForm());
  };

  useEffect(() => {
    getForm();
  }, []);

  return (
    <>
      <RegistrationForm
        {...{
          title: "Young Professionals Registration Form",
          description: [
            "The Young Professionals Career Engagement Program is divided into two sub-programs. Please consider which of these programs you would like to participate in:",
            "Introduction to a Professional Program – Open to all individuals ages 16-35 who have an interest in pursuing an education or a career in a chosen field or vocation. This program utilizes a network of successful professionals that are willing to provide you with an introduction to that profession and summarize the education and skills required to be successful in that profession. These professionals are willing to provide you with an introduction to that profession and summarize the education and skills required to be successful in that profession. You will be connected with a professional in your career field of interest. You will schedule an in-person informational interview with the professional. Please enter your information in the registration form below.",
            "Young Professionals Career Coaching Program – A formal coaching relationship utilizing the assistance of trained Career Coaches who are experienced professionals working in a variety of professional and vocational occupations. You will be paired with a Career Coach who will provide one-on-one coaching to help you to jumpstart a successful career. Formal coaching is available only to those Young Professionals who have registered and met the requirements of the program. You must be at least a junior in college or have successfully completed the majority of your vocational educational training. The purpose of this program is to (1) teach you job search skills training in group and one-on-one settings (2) prepare you for job or informational interviews and (3) connect you with professionals in your career field of interest. Type in your thoughts in the short essay section of the registration form below."
          ],
          role: "youngprofessional",
          formData: formData
        }}
      />
    </>
  );
};

const CoachRegistrationForm = () => {
  const [formData, setFormData] = useState<FormDef | undefined>();

  const getForm = async () => {
    setFormData(await generateCoachForm());
  };

  useEffect(() => {
    getForm();
  }, []);

  return (
    <>
      <RegistrationForm
        {...{
          title: "Coaches/Mentors Registration Form",
          description: [
            "Coaches work with individuals ages 16-35 helping them maximize their career preparation skills. Activities can include helping individuals select a career field of interest, assisting with resume and cover letter preparation, conducting mock informational and job interviews, and introducing them to mentors. Coaches can be industry agnostic.",
            "Mentors are industry-specific roles in which seasoned professionals share their career story and advice to young adults interested in exploring or jump-starting a career in that field.",
            "You can register as a Volunteer Career Coach, a Mentor or both. Coaching and mentoring can be done in-person or virtually for individuals or groups."
          ],
          role: "coach",
          formData: formData
        }}
      />
    </>
  );
};
export { CoachRegistrationForm, YPRegistrationForm };
