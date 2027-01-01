import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus } from "@/components/ui-custom/InputPlus";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { PopupPanel } from "@/components/ui-custom/panel/Panel";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SYNC_TABLE_KEY } from "@/components/utils/UserTableList";
import { useIsMobile } from "@/hooks/use-mobile";
import { ScrollMemoryContext } from "@/lib/providers/ScrollMemoryProvider";
import { storageGet, storageSet, tableStateKey } from "@/lib/storage";
import { flexRender, useReactTable, VisibilityState } from "@tanstack/react-table";
import {
  Cell,
  Column,
  ColumnDef,
  FilterFn,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  Header,
  HeaderGroup,
  Row,
  SortingFn,
  Table,
  TableState
} from "@tanstack/table-core";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronsUpDown,
  ChevronUp,
  CogIcon,
  DownloadIcon,
  Funnel,
  List,
  Menu,
  RotateCcw,
  Search
} from "lucide-react";
import { ChangeEvent, MouseEvent, ReactNode, useContext, useEffect, useMemo, useRef, useState } from "react";
import "./TableList.css";

/**
Formats a cell value for CSV output. The value is wrapped in quotes to escape commas and
quotes, newlines are kept since quoted fields support them, and values that spreadsheet
applications would interpret as formulas are neutralized with a leading apostrophe.
Non-primitive values, such as cells that render buttons, export as empty fields.
 */
const escapeCsvValue = (value: unknown): string => {
  if (value === null || value === undefined || typeof value === "object") {
    return '""';
  }

  let text = String(value);

  // Values starting with these characters execute as formulas in spreadsheet applications,
  // so they are neutralized. This follows the OWASP CSV injection guidance.
  if (/^[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return '"' + text.replaceAll('"', '""') + '"';
};

const TableListSettings = <TData,>({
  tableId,
  table,
  onReset
}: {
  tableId: string;
  table: Table<TData>;
  defaultOrder?: string[];
  onReset?: () => void;
}) => {
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [mousePosition, setMousePosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [resetConfirmOpen, setResetConfirmOpen] = useState<boolean>(false);

  const [draggingColumn, setDraggingColumn] = useState<string | undefined>();
  const [hoveredColumn, setHoveredColumn] = useState<string | undefined>();

  const handleClick = (e: MouseEvent) => {
    setShowSettings(!showSettings);
    setMousePosition({ x: e.clientX, y: e.clientY });
  };

  const handleCheck = (column: Column<TData>, e: ChangeEvent<HTMLInputElement>) => {
    // Always show action column.
    if (column.id == "Action") {
      return;
    }

    column.toggleVisibility(e.target.checked);

    // Add to order list.
    const order = [...table.getState().columnOrder];
    order.push(column.id);

    // Force the "Action" column to be last (if present).
    if (order.includes("Action")) {
      order.push(order.splice(order.indexOf("Action"), 1)[0]);
    }
    table.setColumnOrder(order);
  };

  const handleDrop = (columnId: string) => {
    if (!draggingColumn) {
      return;
    }

    const order = [...table.getState().columnOrder];
    order.splice(order.indexOf(columnId), 0, order.splice(order.indexOf(draggingColumn), 1)[0]);

    // Force the "Action" column to be last (if present).
    if (order.includes("Action")) {
      order.push(order.splice(order.indexOf("Action"), 1)[0]);
    }

    table.setColumnOrder(order);

    setDraggingColumn(undefined);
    setHoveredColumn(undefined);
  };

  // Generate CSV from the raw cell values, so exports do not depend on how cells are rendered.
  const handleExportCSV = () => {
    const colIds = table.getFlatHeaders().map((header) => header.column.id);

    // Add headers.
    const csv =
      colIds.map(escapeCsvValue).join(",") +
      "\n" +
      table
        .getRowModel()
        .rows.map((row) =>
          row
            .getVisibleCells()
            .map((cell) => escapeCsvValue(cell.getValue()))
            .join(",")
        )
        .join("\n");

    // Create download link and click it
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.setAttribute("href", url);
    link.setAttribute("download", `${tableId}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();

    // Clean up
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setResetConfirmOpen(false);
    table.reset();
    onReset?.();
  };

  return (
    <>
      <PopupPanel
        x={mousePosition.x}
        y={mousePosition.y}
        show={showSettings}
        onClickOut={() => setShowSettings(false)}
      >
        <VStack
          gap={16}
          className="text-foreground"
        >
          <VStack>
            <span className="text-md">Column Order</span>
            <div className="cursor-grab">
              {table?.getFlatHeaders().map((col) => (
                <HStack
                  key={`${col.id}-drag`}
                  gap={12}
                  className="py-1"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setHoveredColumn(col.id);
                  }}
                  onDragStart={() => setDraggingColumn(col.id)}
                  onDragEnd={() => {
                    setHoveredColumn(undefined);
                    setDraggingColumn(undefined);
                  }}
                  onDrop={() => handleDrop(col.id)}
                  draggable
                  style={{
                    borderBottom: hoveredColumn == col.id ? "2px solid var(--border)" : "none"
                  }}
                >
                  <Menu
                    size={18}
                    className="text-gray my-auto"
                  />
                  <span className="text-sm">{col.column.columnDef.header?.toString()}</span>
                </HStack>
              ))}
            </div>
          </VStack>

          <VStack>
            <span className="text-md">Column Visibility</span>
            {table
              ?.getAllColumns() // Even invisible.
              .toSorted((a, b) => {
                const aValue = a.columnDef.header?.toString() || "";
                const bValue = b.columnDef.header?.toString() || "";
                return aValue.localeCompare(bValue);
              })
              // Hidden, such as profile photo.
              .filter((col) => !col.columnDef.header?.toString().startsWith("__"))
              .map((col) => {
                return (
                  <HStack
                    key={col.id}
                    gap={12}
                  >
                    <input
                      type="checkbox"
                      className="w-4"
                      onChange={(e) => handleCheck(col, e)}
                      checked={col.getIsVisible()}
                    />
                    <span className="text-sm">{col.columnDef.header?.toString()}</span>
                  </HStack>
                );
              })}
          </VStack>
        </VStack>
      </PopupPanel>
      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset this table?"
        message="Your column and sorting customization will be restored to the defaults."
        confirmLabel="Reset"
        destructive
        onConfirm={handleReset}
        onCancel={() => setResetConfirmOpen(false)}
      />
      <HStack
        align="center"
        gap={4}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="invisible"
              size="icon"
              onClick={handleClick}
            >
              <CogIcon size={16} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Settings</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="invisible"
              size="icon"
              onClick={handleExportCSV}
            >
              <DownloadIcon size={16} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Download CSV</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="invisible"
              size="icon"
              onClick={() => setResetConfirmOpen(true)}
            >
              <RotateCcw size={16} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Reset Table</TooltipContent>
        </Tooltip>
      </HStack>
    </>
  );
};

const ColumnFilter = <TData,>({ table, column }: { table: Table<TData>; column: Column<TData> }) => {
  const [filterPanelOpen, setFilterPanelOpen] = useState<boolean>(false);
  const [mousePosition, setMousePosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Columns can supply explicit filter options, otherwise they are derived from the
  // string cell values present in the table.
  const filterOptions = (column.columnDef.meta as { filterOptions?: string[] } | undefined)?.filterOptions;
  const uniqueValues = useMemo(() => {
    if (filterOptions) {
      return filterOptions;
    }

    const values = table.getCoreRowModel().flatRows.map((row) => row.getValue(column.id));
    const filteredValues = values.filter((a) => a && typeof a == "string" && a.length > 0);
    const arr = Array.from(new Set(filteredValues)) as string[];
    return arr.toSorted((a, b) => a.localeCompare(b));
  }, [table, column, filterOptions]);

  const filterValues = (column.getFilterValue() as string[]) || uniqueValues;

  /**
   * Event handler for checkbox check event. This will modify the filter values.
   */
  const handleCheck = (contents: string, e: ChangeEvent<HTMLInputElement>) => {
    if (!contents || !column.id) {
      return;
    }

    let newFilterValues = [...filterValues];

    // If checked, add to array
    if (e.target.checked) {
      if (!newFilterValues.includes(contents)) {
        newFilterValues.push(contents);
      }
    }
    // Otherwise, remove from the array
    else {
      newFilterValues = newFilterValues.filter((value: string) => value != contents);
    }

    column.setFilterValue(newFilterValues);
  };

  const toggleSelectAll = () => {
    // Deselect all.
    if (filterValues.length == uniqueValues.length) {
      column.setFilterValue([]);
      return;
    }

    // Select all.
    column.setFilterValue(uniqueValues);
  };

  // Open panel on mouse click
  const handleClick = (e: MouseEvent) => {
    setFilterPanelOpen(!filterPanelOpen);
    setMousePosition({ x: e.clientX, y: e.clientY });
  };

  return (
    <>
      <HStack
        gap={4}
        align="center"
      >
        <Funnel
          fill={filterValues.length != uniqueValues.length ? "white" : "transparent"}
          size={20}
          className={`${filterPanelOpen || filterValues.length != uniqueValues.length ? "white" : "text-gray"}`}
          onClick={handleClick}
        />

        <PopupPanel
          x={mousePosition.x}
          y={mousePosition.y}
          width={200}
          show={filterPanelOpen}
          onClickOut={() => setFilterPanelOpen(false)}
        >
          <div className="text-foreground">
            <VStack className="mt-3">
              {/* Select-all checkbox */}
              <HStack gap={12}>
                <input
                  type="checkbox"
                  className="w-4"
                  onChange={() => toggleSelectAll()}
                  checked={filterValues.length == uniqueValues.length}
                />
                <span className="text-sm font-medium">Select All</span>
              </HStack>

              {uniqueValues.map((value: string) => {
                return (
                  <HStack
                    key={`filter-${value}`}
                    gap={12}
                  >
                    <input
                      type="checkbox"
                      className="w-4"
                      onChange={(e) => handleCheck(value, e)}
                      checked={filterValues.includes(value)}
                    />
                    <span className="text-sm">{value}</span>
                  </HStack>
                );
              })}
            </VStack>
          </div>
        </PopupPanel>
      </HStack>
    </>
  );
};

const TableListHeader = <TData,>({
  table,
  tableId,
  defaultOrder,
  onReset
}: {
  table: Table<TData>;
  tableId: string;
  defaultOrder?: string[];
  onReset?: () => void;
}) => {
  return (
    <>
      {table.getHeaderGroups().map((headerGroup: HeaderGroup<TData>) => (
        <div
          key={headerGroup.id}
          className="table-head"
        >
          {headerGroup.headers.map((header: Header<TData, unknown>) => (
            <div
              className={`header-item ${header.column.id == "Action" ? "cell-pin" : ""}`}
              key={header.id}
            >
              <HStack
                className="h-full"
                align="center"
                justify={header.column.id === "Action" ? "center" : "start"}
                gap={4}
              >
                {header.column.id === "Action" ? (
                  <TableListSettings
                    table={table}
                    tableId={tableId}
                    defaultOrder={defaultOrder}
                    onReset={onReset}
                  />
                ) : (
                  <>
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    <ColumnFilter
                      table={table}
                      column={header.column}
                    />
                    {header.column.getIsSorted() !== false ? (
                      header.column.getIsSorted() == "asc" ? (
                        <ChevronUp
                          size={18}
                          className="text-theme-light mb-1"
                          onClick={() => {
                            // If sort is ascending, then set sort to descending.
                            header.column.toggleSorting(true);
                          }}
                        />
                      ) : (
                        <ChevronDown
                          size={18}
                          className="text-theme-light mt-1"
                          onClick={() => {
                            // If sort is descending, then set sort settings to default.
                            header.column.clearSorting();
                          }}
                        />
                      )
                    ) : (
                      <ChevronsUpDown
                        size={20}
                        className="text-gray"
                        onClick={() => {
                          // If sort is not set, set it to descending.
                          header.column.toggleSorting(false);
                        }}
                      />
                    )}
                  </>
                )}
              </HStack>
            </div>
          ))}
        </div>
      ))}
    </>
  );
};

/**
Renders a plain text cell. Hovering a truncated cell shows the full, single-line value in a fixed
overlay that is clamped to the table container, so neither the table nor the page overflows.
 */
const PlainCell = <TData,>({ cell }: { cell: Cell<TData, unknown> }) => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [overlay, setOverlay] = useState<{ left: number; top: number; width: number } | undefined>();

  // Columns can supply their own renderer, otherwise the raw value is used.
  const rendered = cell.column.columnDef.cell ?? (cell.getValue() as ReactNode);

  const handleMouseEnter = () => {
    const anchor = anchorRef.current;
    if (!anchor || anchor.scrollWidth <= anchor.clientWidth) {
      return;
    }

    const containerRect = anchor.closest(".table-container")?.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();

    // Keep the overlay inside the visible area of the table container.
    const boundaryLeft = Math.max(containerRect?.left ?? 0, 0);
    const boundaryRight = Math.min(containerRect?.right ?? window.innerWidth, window.innerWidth);
    const availableWidth = Math.max(boundaryRight - boundaryLeft, 0);

    const contentWidth = anchor.scrollWidth;
    const width = Math.min(contentWidth, availableWidth);

    // Move the overlay left when needed so the whole value stays within the container.
    const left =
      contentWidth <= availableWidth
        ? Math.min(Math.max(anchorRect.left, boundaryLeft), boundaryRight - contentWidth)
        : boundaryLeft;

    setOverlay({ left: left, top: anchorRect.top, width: width });
  };

  return (
    <div className="cell-plain bg-inherit">
      <div
        ref={anchorRef}
        className="p-2 bg-inherit ps-3 truncate"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={() => setOverlay(undefined)}
      >
        {flexRender(rendered, cell.getContext())}
      </div>
      {overlay && (
        <div
          className="bg-background-solid border-border shadow-lg rounded-md p-2 ps-3 truncate pointer-events-none z-50"
          style={{
            position: "fixed",
            left: overlay.left,
            top: overlay.top,
            width: overlay.width
          }}
        >
          {flexRender(rendered, cell.getContext())}
        </div>
      )}
    </div>
  );
};

const TableListBody = <TData,>({ table }: { table: Table<TData> }) => {
  return (
    <>
      <div className="table-body">
        {table.getRowModel().rows?.map((row: Row<TData>) => {
          return (
            row && (
              <div
                key={row.id}
                className="row row-checker"
                data-testid="table-row"
              >
                {row.getVisibleCells().map((cell: Cell<TData, unknown>) => {
                  const isString = usesPlainCell(cell);
                  // Cells render through the column definition, so columns can bring their own
                  // renderer. Columns without one fall back to their raw value.
                  const rendered = cell.column.columnDef.cell ?? (cell.getValue() as ReactNode);
                  return (
                    <div
                      key={cell.id}
                      className={`cell ${cell.column.id == "Action" ? "cell-pin" : ""} ${isString ? "" : ""}`}
                      data-testid={`cell-${cell.column.id}`}
                    >
                      {isString ? (
                        <PlainCell cell={cell} />
                      ) : (
                        <div className="px-2 py-1 align-middle">{flexRender(rendered, cell.getContext())}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          );
        })}
      </div>
    </>
  );
};

const TableListHeaderMobile = <TData,>({
  table,
  tableId,
  defaultOrder,
  onReset
}: {
  table: Table<TData>;
  tableId: string;
  defaultOrder?: string[];
  onReset?: () => void;
}) => {
  const headers = table.getHeaderGroups().at(0)?.headers;

  const activeSortColumnId = table.getState().sorting.at(0)?.id;
  const activeSortDesc = table.getState().sorting.at(0)?.desc || false;
  const activeSortColumn = headers?.find((header) => header.column.id === activeSortColumnId)?.column;

  const handleSortColumnChange = (colId: string) => {
    if (colId == "__None") {
      activeSortColumn?.clearSorting();
      return;
    }

    const newSortColumn = headers?.find((header) => header.column.id === colId);
    if (!newSortColumn) {
      return;
    }

    console.log(newSortColumn);
    newSortColumn.column.toggleSorting(activeSortDesc);
  };

  return (
    <HStack
      grow
      className="table-head-mobile"
      justify="space-between"
      align="center"
    >
      <HStack align="center">
        <span className="text-nowrap">Sort</span>

        <HStack
          align="center"
          gap={4}
        >
          <NativeSelect
            size="sm"
            value={activeSortColumnId || "__None"}
            onChange={(e) => handleSortColumnChange(e.target.value)}
          >
            <NativeSelectOption value="__None">None</NativeSelectOption>
            {headers?.map((header: Header<TData, unknown>) => (
              <NativeSelectOption
                key={header.id}
                value={header.id}
              >
                {header.column.id}
              </NativeSelectOption>
            ))}
          </NativeSelect>

          <div
            className={`bg-gray/50 rounded-4xl p-2 ${!activeSortColumn ? "bg-inherit! text-gray cursor-not-allowed" : ""}`}
          >
            {!activeSortDesc ? (
              <ArrowUp
                size={18}
                onClick={() => {
                  // If sort is ascending, then set sort to descending.
                  activeSortColumn?.toggleSorting(true);
                }}
              />
            ) : (
              <ArrowDown
                size={18}
                onClick={() => {
                  // If sort is descending, then set sort to ascending.
                  activeSortColumn?.toggleSorting(false);
                }}
              />
            )}
          </div>
        </HStack>
      </HStack>

      <TableListSettings
        table={table}
        tableId={tableId}
        defaultOrder={defaultOrder}
        onReset={onReset}
      />
    </HStack>
  );
};

const TableListBodyMobile = <TData,>({ table }: { table: Table<TData> }) => {
  return (
    <>
      <VStack
        grow
        className="w-full"
      >
        {table.getRowModel().rows?.map((row: Row<TData>) => {
          const actionCell = row.getVisibleCells().find((cell: Cell<TData, unknown>) => cell.column.id == "Action");
          const actionCellRendered = actionCell?.column.columnDef.cell ?? (actionCell?.getValue() as ReactNode);
          return (
            row && (
              <VStack
                grow
                key={row.id}
                className="row-checker py-4"
                data-testid="table-row"
                justify="space-between"
              >
                <VStack
                  grow
                  gap={4}
                >
                  {row
                    .getVisibleCells()
                    .filter((cell) => cell.column.id !== "Action")
                    .map((cell: Cell<TData, unknown>) => {
                      const isString = usesPlainCell(cell);
                      // Cells render through the column definition, so columns can bring their own
                      // renderer. Columns without one fall back to their raw value.
                      const rendered = cell.column.columnDef.cell ?? (cell.getValue() as ReactNode);
                      return (
                        <HStack key={cell.column.id}>
                          <VStack className="header-item-mobile ps-4">{cell.column.id}</VStack>
                          <HStack
                            wrap
                            gap={4}
                            className="h-fit overflow-x-hidden! pe-2"
                            data-testid={`cell-${cell.column.id}`}
                          >
                            {isString ? (
                              <div className="w-full bg-inherit">
                                <div className="truncate">{flexRender(rendered, cell.getContext())}</div>
                              </div>
                            ) : (
                              <>{flexRender(rendered, cell.getContext())}</>
                            )}
                          </HStack>
                        </HStack>
                      );
                    })}
                </VStack>
                {actionCell && (
                  <VStack
                    grow
                    className="px-4"
                    data-testid="cell-Action"
                  >
                    {flexRender(actionCellRendered, actionCell.getContext())}
                  </VStack>
                )}
              </VStack>
            )
          );
        })}
      </VStack>
    </>
  );
};

/**
Whether a cell should use the plain text styling. String values default to the plain styling,
but columns with a custom renderer can opt out through `meta.plainCell`.
 */
const usesPlainCell = <TData,>(cell: Cell<TData, unknown>): boolean => {
  const meta = cell.column.columnDef.meta as { plainCell?: boolean } | undefined;
  return meta?.plainCell ?? typeof cell.getValue() === "string";
};

/**
The multi-value column filter. It keeps rows whose value is one of the selected filter values,
and passes everything when no values are selected.
 */
const multiFilter = <TData,>(row: Row<TData>, id: string, filterValues: string[]): boolean => {
  if (filterValues.length === 0) {
    return true;
  }
  return filterValues.includes(row.getValue(id as keyof Row<TData>) as string);
};

/**
The smart sort function handles dates and alphanumeric strings.
 */
const smartSort = <TData,>(rowA: Row<TData>, rowB: Row<TData>, columnId: string): number => {
  const a = rowA.getValue(columnId) as string | number | Date | null | undefined;
  const b = rowB.getValue(columnId) as string | number | Date | null | undefined;

  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;

  const dateA = new Date(a);
  const dateB = new Date(b);

  if (isNaN(Number(a)) && isNaN(Number(b)) && !isNaN(dateA.getTime()) && !isNaN(dateB.getTime())) {
    return dateA.getTime() - dateB.getTime();
  }

  if (typeof a === "string" && typeof b === "string") {
    return a.localeCompare(b, undefined, { numeric: true });
  }

  // Compare remaining values (numbers and dates) numerically.
  const aNumber = a instanceof Date ? a.getTime() : Number(a);
  const bNumber = b instanceof Date ? b.getTime() : Number(b);

  return aNumber > bNumber ? 1 : -1;
};

const TableList = <TData, TValue>({
  columns,
  data,
  id,
  defaultCols,
  globalTerm,
  onReset
}: {
  columns?: ColumnDef<TData, TValue>[];
  data?: TData[];
  id: string;
  defaultCols?: string[];
  globalTerm?: string;
  onReset?: () => void;
}) => {
  const isMobile = useIsMobile();
  const tableScrollContext = useContext(ScrollMemoryContext);

  // Track which table id has had its stored state applied. Defaults and saves are skipped until
  // then, so mounting cannot overwrite the stored state with the default one.
  const [loadedStateId, setLoadedStateId] = useState<string | undefined>();
  const isStateLoaded = loadedStateId === id;

  // Ref to the table scroll element. We use this to set the table height from memory on load.
  const scrollRef = useRef<HTMLDivElement>(null);

  // Save scroll position.
  // The browser has no scroll-end event, so we debounce saving until scrolling pauses briefly.
  const scrollSaveTimeoutRef = useRef<number | null>(null);
  const updateHeight = () => {
    if (!scrollRef.current || !data) {
      return;
    }
    if (scrollSaveTimeoutRef.current !== null) {
      clearTimeout(scrollSaveTimeoutRef.current);
    }
    scrollSaveTimeoutRef.current = window.setTimeout(() => {
      if (scrollRef.current) {
        const syncTableAcrossRoles = storageGet(SYNC_TABLE_KEY);
        const scrollId = syncTableAcrossRoles ? "shared" : id;

        tableScrollContext.setScrollTop(id, scrollRef.current.scrollTop);
        tableScrollContext.setScrollLeft(scrollId, scrollRef.current.scrollLeft);
      }
    }, 150);
  };

  // Clear the pending save timer when the table unmounts.
  useEffect(() => {
    return () => {
      if (scrollSaveTimeoutRef.current !== null) {
        clearTimeout(scrollSaveTimeoutRef.current);
      }
    };
  }, []);

  // Calculate the visible columns based on defaultCols.
  const defaultVisibleColumns = columns?.reduce<VisibilityState>((acc, col) => {
    // Custom accessor columns identify themselves by id instead of by accessor key.
    const key = (col as { accessorKey?: string }).accessorKey ?? col.id;
    if (!defaultCols || !key) {
      return acc;
    }
    return { ...acc, [key]: defaultCols.includes(key) };
  }, {});

  // Define multi-value column filter.
  const visibleGlobalFilter = (row: Row<TData>, id: string, filterValue: string): boolean => {
    if (!filterValue) {
      return true;
    }
    return table
      .getVisibleFlatColumns()
      .filter((col) => col.id == id)
      .some((col) => {
        const cellValue = row.getValue(col.id as keyof Row<TData>) as string;
        return cellValue?.toString().toLowerCase().includes(filterValue.toLowerCase());
      });
  };

  // Attach the shared filter and sort functions to copies of the columns, so the caller's
  // definitions are never mutated.
  const preparedColumns = useMemo(() => {
    return columns
      ?.map((col) => ({
        ...col,
        // Columns can bring their own filter function, which the shared one otherwise replaces.
        filterFn: (col.filterFn ?? multiFilter) as FilterFn<TData>,
        sortingFn: (col.sortingFn ?? smartSort) as SortingFn<TData>
      }))
      .filter((c) => !c.header?.toString().startsWith("__"));
  }, [columns]);

  const table = useReactTable({
    data: data || [],
    columns: preparedColumns || [],
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn: visibleGlobalFilter,
    state: {
      globalFilter: globalTerm,
      columnPinning: {
        right: ["Action"]
      }
    }
  });

  // Load stored state before applying defaults or saving, so restored visibility is not reset.
  useEffect(() => {
    const newState = storageGet<TableState>(tableStateKey(id));
    if (newState) {
      table.setState(newState);
    } else {
      table.reset();
    }

    setLoadedStateId(id);
  }, [id]);

  // Initialize the column visibility (and ordering) from the defaults when the table has no state,
  // and fill in columns missing from a restored state. Missing columns otherwise default to visible,
  // which leaks non-default columns when state is shared across roles with different column sets.
  // Use useEffect to prevent state updates that cause infinite loops.
  useEffect(() => {
    if (!isStateLoaded) {
      return;
    }

    if (!defaultCols || !defaultVisibleColumns || Object.keys(defaultVisibleColumns).length === 0) {
      return;
    }

    const currentVisibility = table.getState().columnVisibility;

    if (Object.keys(currentVisibility).length === 0) {
      table.setColumnVisibility(defaultVisibleColumns);
      table.setColumnOrder(defaultCols);
      return;
    }

    if (Object.keys(defaultVisibleColumns).some((key) => !(key in currentVisibility))) {
      table.setColumnVisibility({ ...defaultVisibleColumns, ...currentVisibility });
    }
  }, [isStateLoaded, defaultVisibleColumns, defaultCols, table]);

  // Load scroll state.
  useEffect(() => {
    if (!scrollRef.current) {
      return;
    }
    const syncTableAcrossRoles = storageGet(SYNC_TABLE_KEY);
    const scrollId = syncTableAcrossRoles ? "shared" : id;

    scrollRef.current.scrollTop = tableScrollContext.getScrollTop(id);
    scrollRef.current.scrollLeft = tableScrollContext.getScrollLeft(scrollId);
  }, [scrollRef.current, data]);

  // Save state to localstorage once the stored state has been applied.
  useEffect(() => {
    if (!isStateLoaded) {
      return;
    }

    storageSet(tableStateKey(id), table.getState());
  }, [isStateLoaded, id, table.getState()]);

  return (
    <div
      className="table-container shadow-lg border-border border"
      data-testid="table"
      data-table-id={id}
    >
      <div
        className="table-scroll"
        ref={scrollRef}
        onScroll={updateHeight}
      >
        <Skeleton
          deps={[columns, data, isStateLoaded]}
          width="100%"
          height={300}
          loadChildren={false}
        >
          {(data || []).length > 0 &&
            (!isMobile ? (
              <div
                className="table-inner"
                role="table"
              >
                <TableListHeader
                  table={table}
                  tableId={id}
                  defaultOrder={defaultCols}
                  onReset={onReset}
                />
                <TableListBody table={table} />
              </div>
            ) : (
              <>
                <TableListHeaderMobile
                  table={table}
                  tableId={id}
                  defaultOrder={defaultCols}
                  onReset={onReset}
                />
                <TableListBodyMobile table={table} />
              </>
            ))}
        </Skeleton>
      </div>

      {!!data && (
        <div className="py-2 bg-background-solid">
          <HStack
            align="center"
            gap={4}
            className="ms-4"
          >
            <List size={12} />
            {table.getPreFilteredRowModel().rows.length != table.getRowCount() ? (
              <small>
                Displaying {table.getRowCount()} results of {table.getPreFilteredRowModel().rows.length}
                <span
                  className="ms-2 text-accent-dark cursor-pointer"
                  onClick={() => {
                    // TODO: Add a confirm prompt here.
                    table.resetColumnFilters();
                    onReset?.();
                  }}
                >
                  Clear filters
                </span>
              </small>
            ) : (
              <small>Found {table.getRowCount()} results</small>
            )}
          </HStack>
        </div>
      )}
    </div>
  );
};

const TableListFilterable = <TData, TValue>({
  columns,
  data,
  id,
  defaultCols,
  placeholder
}: {
  columns?: ColumnDef<TData, TValue>[];
  data?: TData[];
  id: string;
  defaultCols?: string[];
  placeholder?: string;
}) => {
  const [searchTerm, setSearchTerm] = useState("");

  return (
    <>
      <VStack
        grow
        className="min-h-0"
      >
        <InputPlus
          placeholder={placeholder || "Search Results..."}
          testId="table-search-input"
          onChange={(e) => setSearchTerm(e.target.value)}
          value={searchTerm}
        >
          <Search size={18} />
        </InputPlus>
        <TableList
          columns={columns}
          data={data}
          id={id}
          defaultCols={defaultCols}
          globalTerm={searchTerm}
          onReset={() => setSearchTerm("")}
        />
      </VStack>
    </>
  );
};

export { TableList, TableListFilterable };
