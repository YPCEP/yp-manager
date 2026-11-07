"use client";

import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { KVTableList } from "@/components/ui-custom/table/KVTableList";
import { RegistrationData } from "@/lib/graphql/schema";
import { useState } from "react";

const RegistrationDetailData = ({
  registration,
  onEdit
}: {
  registration?: RegistrationData;
  onEdit: (key: string, value?: string) => void;
}) => {
  const [deleteKey, setDeleteKey] = useState<string | undefined>();

  const handleDelete = (key: string) => {
    onEdit(key, undefined);
    setDeleteKey(undefined);
  };

  // Filter out keys that start with double underscores.
  const filteredData = { ...registration?.data };
  for (const key in filteredData) {
    if (key.startsWith("__")) {
      delete filteredData[key];
    }
  }

  return (
    <>
      <ConfirmDialog
        open={deleteKey !== undefined}
        title={`Delete the "${deleteKey}" field?`}
        message="This field will be removed from the registration data."
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleteKey && handleDelete(deleteKey)}
        onCancel={() => setDeleteKey(undefined)}
      />
      <KVTableList
        data={filteredData}
        onDelete={setDeleteKey}
        onEdit={onEdit}
      />
    </>
  );
};

export { RegistrationDetailData };
