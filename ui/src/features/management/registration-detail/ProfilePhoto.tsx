import { HStack } from "@/components/ui-custom/Flex";
import { RemoteImage } from "@/components/ui-custom/RemoteFile";
import { uploadRegistrationData } from "@/lib/api/uploads";
import { RegistrationData } from "@/lib/graphql/schema";
import { PROFILE_PHOTO_KEY, getProfilePhoto } from "@/lib/registrations";
import { UserCircle } from "lucide-react";
import React, { useState } from "react";
import { toast } from "react-toastify";

const ProfilePhoto = ({
  registration,
  onEdit
}: {
  registration?: RegistrationData;
  onEdit: (key: string, value: string) => void;
}) => {
  const photoUrl = getProfilePhoto(registration);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!registration) {
      return;
    }

    if (!e.target.files || e.target.files.length === 0) {
      return;
    }

    setUploading(true);
    const file = e.target.files[0];

    try {
      const files = await uploadRegistrationData(registration.id, [file]);
      if (files && files.length > 0) {
        onEdit(PROFILE_PHOTO_KEY, files[0].uri);
        toast.success("Profile photo updated!");
      }
    } catch {
      toast.error("Failed to upload photo.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="w-32 h-32 min-w-32 min-h-32 rounded-md overflow-hidden relative group border-2 bg-background-solid/50">
      <RemoteImage
        uri={photoUrl}
        alt="Profile"
        className="w-full h-full object-cover"
        fallback={
          <HStack
            align="center"
            justify="center"
            width="100%"
            height="100%"
            className="bg-gray-50 text-gray-300"
          >
            <UserCircle className="w-24 h-24" />
          </HStack>
        }
      />

      <HStack
        align="center"
        justify="center"
        className="absolute top-0 w-full h-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity text-white font-medium"
      >
        {uploading ? <span>Uploading...</span> : <span>Change Photo</span>}
        <input
          // Override input height in globals.css
          className="absolute inset-0 opacity-0 cursor-pointer h-full!"
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          disabled={uploading}
        />
      </HStack>
    </div>
  );
};

export { ProfilePhoto };
