"use client";

import { TableListFilterable } from "@/components/ui-custom/table/TableList";
import { buildData, BuiltTable } from "@/components/utils/UserTableList";
import { PendingRegistrationsQueryDocument } from "@/graphql";
import { execQuery } from "@/lib/graphql/client";
import { RegistrationData } from "@/lib/graphql/schema";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const RegistrationReviewTable = () => {
  const router = useRouter();
  const [tableData, setTableData] = useState<BuiltTable | undefined>();

  const handleSelect = async (registration: RegistrationData) => {
    router.push(`/manage/registrations/review/${registration.id}`);
  };

  const populateTable = async () => {
    const pendingRegistrations = (await execQuery(PendingRegistrationsQueryDocument, {}, "network-only"))
      ?.registrations as RegistrationData[] | undefined;
    if (!pendingRegistrations) {
      return;
    }

    const data = buildData("Review", pendingRegistrations, handleSelect);
    setTableData(data);
  };

  useEffect(() => {
    populateTable();
  }, []);

  return (
    <>
      <TableListFilterable
        id="registrationReview"
        columns={tableData?.columns}
        data={tableData?.data}
        defaultCols={["Group", "Name", "Email", "Industry", "Role", "Date", "Action"]}
        placeholder="Search applications..."
      />
    </>
  );
};

export { RegistrationReviewTable };
