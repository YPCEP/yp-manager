import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus } from "@/components/ui-custom/InputPlus";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useDevice } from "@/lib/hooks";
import { Pencil, PlusCircle, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import "./TableList.css";

const KVTableList = ({
  data,
  editable = true,
  votable = false,
  hideHeader = false,
  onDelete,
  onEdit,
  onVote
}: {
  data?: Record<string, string | undefined>;
  editable?: boolean;
  votable?: boolean;
  hideHeader?: boolean;
  onDelete?: (key: string) => void;
  onEdit?: (key: string, value: string) => void;
  onVote?: (key: string, positive: boolean) => void;
}) => {
  const isMobile = useDevice().mobile;

  const [editingKey, setEditingKey] = useState<string | undefined>(); // Key we are editing
  const [editingDirty, setEditingDirty] = useState(false); // Whether the active edit differs from the saved value.
  const editingRef = useRef<HTMLInputElement>(null);

  // The edit that is waiting for the user to confirm discarding the current one.
  const [pendingEdit, setPendingEdit] = useState<{ nextKey?: string } | undefined>();

  const [addPromptOpen, setAddPromptOpen] = useState(false);
  const [newFieldName, setNewFieldName] = useState("");

  const [upvotes, setUpvotes] = useState<string[]>([]);
  const [downvotes, setDownvotes] = useState<string[]>([]);

  // Reset vote state on data change
  useEffect(() => {
    setUpvotes([]);
    setDownvotes([]);
  }, [data]);

  const handleAddSubmit = () => {
    if (newFieldName && onEdit) {
      onEdit(newFieldName, "");
      setEditingKey(newFieldName);
    }
    setAddPromptOpen(false);
    setNewFieldName("");
  };

  const handleEditValue = (key: string, value: string) => {
    if (!onEdit) {
      return;
    }

    setEditingKey(undefined);
    setEditingDirty(false);

    // Don't call edit callback when no change is made.
    if (data?.[key] == value) {
      return;
    }

    onEdit(key, value || "");
  };

  const applyEditToggle = (key: string) => {
    setEditingDirty(false);
    setEditingKey(editingKey == key ? undefined : key);
  };

  const handleToggleEdit = (key: string) => {
    // Warn before discarding an unsaved edit when switching fields or closing the editor.
    if (editingDirty) {
      setPendingEdit({ nextKey: editingKey == key ? undefined : key });
      return;
    }

    applyEditToggle(key);
  };

  // Handle a field-level vote
  const handleFieldVote = (key: string, positive: boolean) => {
    if (!onVote) {
      return;
    }

    // Clear from UI vote state
    if (upvotes.includes(key)) {
      upvotes.splice(upvotes.indexOf(key), 1);
    }
    if (downvotes.includes(key)) {
      downvotes.splice(downvotes.indexOf(key), 1);
    }

    if (positive) {
      setUpvotes([...upvotes, key]);
    } else {
      setDownvotes([...downvotes, key]);
    }

    // Handle callback
    onVote(key, positive);
  };

  return (
    <>
      <ConfirmDialog
        open={pendingEdit !== undefined}
        title="Discard unsaved changes?"
        message={`Your edit to "${editingKey}" has not been saved. If you continue, it will be lost.`}
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          if (!pendingEdit) {
            return;
          }

          setEditingDirty(false);
          setEditingKey(pendingEdit.nextKey);
          setPendingEdit(undefined);
        }}
        onCancel={() => setPendingEdit(undefined)}
      />
      {!isMobile ? (
        // Desktop table
        <>
          <div
            className="table-container shadow-lg"
            data-testid="kv-table"
          >
            <div className="table-scroll">
              <div className="table-inner">
                {!hideHeader && (
                  <div className="table-head">
                    <div className="header-item cell">Field</div>
                    <div className="header-item cell">Value</div>
                    <div className="header-item cell cell-pin">
                      <HStack justify="center">
                        {editable && (
                          <Popover
                            open={addPromptOpen}
                            onOpenChange={setAddPromptOpen}
                          >
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <PopoverTrigger asChild>
                                  <Button
                                    variant="invisible"
                                    size="icon"
                                    data-testid="kv-add-field-button"
                                  >
                                    <PlusCircle size={18} />
                                  </Button>
                                </PopoverTrigger>
                              </TooltipTrigger>
                              <TooltipContent>Add field</TooltipContent>
                            </Tooltip>
                            <PopoverContent align="end">
                              <VStack gap={16}>
                                <h2>Add New Field</h2>
                                <Input
                                  autoFocus
                                  placeholder="Field Name"
                                  data-testid="kv-new-field-input"
                                  value={newFieldName}
                                  onChange={(e) => setNewFieldName(e.target.value)}
                                />
                                <HStack justify="end">
                                  <Button
                                    type="button"
                                    variant="invisible"
                                    size="sm"
                                    onClick={() => setAddPromptOpen(false)}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    size="sm"
                                    data-testid="kv-add-field-confirm-button"
                                    onClick={() => handleAddSubmit()}
                                  >
                                    Add
                                  </Button>
                                </HStack>
                              </VStack>
                            </PopoverContent>
                          </Popover>
                        )}
                      </HStack>
                    </div>
                  </div>
                )}
                <div className="table-body">
                  {data &&
                    Object.keys(data)
                      .sort()
                      .filter((key) => !key.startsWith("__"))
                      .map((key) => {
                        const value = data[key];
                        return (
                          <div
                            key={`row-${key}`}
                            className="row"
                            data-testid="kv-row"
                            data-field-key={key}
                            ref={editingKey == key ? editingRef : undefined}
                          >
                            <div className="cell w-1/5 ps-4">
                              <b data-testid="kv-field-label">{key}</b>
                            </div>

                            <div className="cell wrap-anywhere ps-4">
                              <InputPlus
                                editable
                                editEnabled={editingKey == key}
                                defaultValue={value}
                                testId="kv-field-input"
                                actionTestId="kv-field-save-button"
                                onSubmit={(e) => handleEditValue(key, e.target.value)}
                                onChange={(e) => setEditingDirty(e.target.value !== (data?.[key] ?? ""))}
                                multiline
                              />
                            </div>

                            {editable && (
                              <div className="cell cell-pin w-1/8">
                                <HStack
                                  gap={4}
                                  justify="center"
                                >
                                  <Button
                                    variant="invisible"
                                    size="icon"
                                    data-testid="kv-field-edit-button"
                                    aria-label={`Edit ${key}`}
                                    onClick={() => handleToggleEdit(key)}
                                  >
                                    <Pencil
                                      size={16}
                                      className={editingKey == key ? "text-accent" : "text-gray"}
                                    />
                                  </Button>
                                  <Button
                                    variant="invisible"
                                    size="icon"
                                    data-testid="kv-field-delete-button"
                                    aria-label={`Delete ${key}`}
                                    onClick={() => {
                                      setEditingDirty(false);
                                      if (onDelete) {
                                        onDelete(key);
                                      }
                                    }}
                                  >
                                    <Trash2
                                      size={16}
                                      className="text-gray"
                                    />
                                  </Button>
                                </HStack>
                              </div>
                            )}

                            {votable && (
                              <div className="cell cell-pin w-1/8">
                                <HStack gap={4}>
                                  <Button
                                    variant="invisible"
                                    size="icon"
                                    onClick={() => handleFieldVote(key, true)}
                                  >
                                    <ThumbsUp
                                      size={16}
                                      className={`m-2 ${upvotes.includes(key) ? "text-accent" : "text-gray"}`}
                                    />
                                  </Button>
                                  <Button
                                    variant="invisible"
                                    size="icon"
                                    onClick={() => handleFieldVote(key, false)}
                                  >
                                    <ThumbsDown
                                      size={16}
                                      className={`m-2 ${downvotes.includes(key) ? "text-red" : "text-gray"}`}
                                    />
                                  </Button>
                                </HStack>
                              </div>
                            )}
                          </div>
                        );
                      })}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        // Mobile table
        <>
          <Card
            align="left"
            data-testid="kv-table"
          >
            <CardContent>
              <VStack gap={0}>
                {data &&
                  Object.keys(data)
                    .sort()
                    .map((key, i: number) => {
                      const value = data[key];
                      return (
                        <Fragment key={key}>
                          <div
                            className="row"
                            data-testid="kv-row"
                            data-field-key={key}
                          >
                            <VStack gap={4}>
                              <HStack
                                gap={16}
                                align="center"
                                justify="space-between"
                              >
                                <h3>
                                  <small>
                                    <b>{key}</b>
                                  </small>
                                </h3>
                                <Button
                                  size="icon"
                                  variant="outline"
                                  className="m-0"
                                  data-testid="kv-field-edit-button"
                                  aria-label={`Edit ${key}`}
                                  onClick={() => handleToggleEdit(key)}
                                >
                                  <Pencil
                                    size={14}
                                    className={editingKey == key ? "text-accent" : "text-gray"}
                                  />
                                </Button>
                              </HStack>
                              {value ? (
                                <InputPlus
                                  editable
                                  editEnabled={editingKey == key}
                                  defaultValue={value}
                                  testId="kv-field-input"
                                  actionTestId="kv-field-save-button"
                                  onSubmit={(e) => handleEditValue(key, e.target.value)}
                                  onChange={(e) => setEditingDirty(e.target.value !== (data?.[key] ?? ""))}
                                  multiline
                                />
                              ) : (
                                <span className="text-gray">
                                  <i>Not Provided</i>
                                </span>
                              )}
                            </VStack>
                          </div>
                          {i < Object.keys(data).length - 1 && <Separator orientation="horizontal" />}
                        </Fragment>
                      );
                    })}
              </VStack>
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
};

export { KVTableList };
