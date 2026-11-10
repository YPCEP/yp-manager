import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus } from "@/components/ui-custom/InputPlus";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { TableList } from "@/components/ui-custom/table/TableList";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { BuiltTable } from "@/components/utils/UserTableList";
import { TopbarContext } from "@/features/navbar/Topbar";
import { AdminChatSummary, adminListChats } from "@/lib/api/ai";
import { ColumnDef } from "@tanstack/table-core";
import { RefreshCw, Search } from "lucide-react";
import Link from "next/link";
import { useContext, useEffect, useState } from "react";

// The empty string is the "all types" option.
const CHAT_TYPES = ["", "general", "connect"];

const formatDate = (value: string) => new Date(value).toLocaleString();

interface ConversationRow {
  User: string;
  Type: string;
  Date: string;
  Preview: string;
  Messages: number;
  "Tool Calls": number;
  chat: AdminChatSummary;
}

const buildColumns = (): ColumnDef<ConversationRow>[] => [
  {
    accessorKey: "User",
    header: "User",
    cell: ({ row }) => (
      <VStack gap={0}>
        <span>{row.original.chat.user_name}</span>
        {row.original.chat.user_email && <small>{row.original.chat.user_email}</small>}
      </VStack>
    )
  },
  {
    accessorKey: "Type",
    header: "Type",
    cell: ({ row }) => row.original.chat.type
  },
  { accessorKey: "Date", header: "Date" },
  {
    accessorKey: "Preview",
    header: "Preview",
    cell: ({ row }) => (
      <span
        style={{
          display: "block",
          maxWidth: 360,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap"
        }}
      >
        {row.original.chat.preview}
      </span>
    )
  },
  { accessorKey: "Messages", header: "Messages" },
  { accessorKey: "Tool Calls", header: "Tool Calls" },
  {
    accessorKey: "Action",
    header: "Action",
    cell: ({ row }) => (
      <Button
        asChild
        size="fill"
      >
        <Link href={`/admin/conversations/${row.original.chat.id}`}>View</Link>
      </Button>
    )
  }
];

const AIConversations = () => {
  const topbar = useContext(TopbarContext);

  const [tableData, setTableData] = useState<BuiltTable<ConversationRow> | undefined>();
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);

  const populateTable = async () => {
    setLoading(true);

    const chats = await adminListChats({
      type: typeFilter || undefined,
      searchTerm: searchTerm || undefined
    });

    const rows: ConversationRow[] = chats.map((chat) => ({
      User: chat.user_name,
      Type: chat.type,
      Date: formatDate(chat.created_date),
      Preview: chat.preview,
      Messages: chat.message_count,
      "Tool Calls": chat.tool_call_count,
      chat
    }));

    setTableData({ columns: buildColumns(), data: rows });
    setLoading(false);
  };

  // Refetch when the search term or type filter changes, debounced so typing
  // does not fire a request per keystroke. Manual refreshes bump `version`.
  useEffect(() => {
    const delay = setTimeout(() => {
      populateTable();
    }, 250);

    return () => clearTimeout(delay);
  }, [searchTerm, typeFilter, version]);

  useEffect(() => {
    topbar.setPaths([{ name: "Admin", url: "/admin" }, { name: "AI Conversations" }]);
  }, []);

  return (
    <VStack grow>
      <HStack
        gap={8}
        align="center"
        wrap
      >
        <InputPlus
          placeholder="Search conversations..."
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
        >
          <Search size={18} />
        </InputPlus>
        <NativeSelect
          className="min-w-28"
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
        >
          {CHAT_TYPES.map((type) => (
            <NativeSelectOption
              key={type || "all"}
              value={type}
            >
              {type || "All types"}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button
          variant="outline"
          onClick={() => setVersion((current) => current + 1)}
        >
          <HStack align="center">
            <RefreshCw size={16} />
            <span>Refresh</span>
          </HStack>
        </Button>
      </HStack>
      <Skeleton
        grow
        deps={[!loading]}
      >
        <TableList
          id="ai-conversations"
          columns={tableData?.columns}
          data={tableData?.data}
          defaultCols={["User", "Type", "Date", "Preview", "Messages", "Tool Calls", "Action"]}
          globalTerm=""
        />
      </Skeleton>
    </VStack>
  );
};

export { AIConversations };
