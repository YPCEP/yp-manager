import { StepProgress } from "@/components/ui-custom/DashboardWidgets";
import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TopbarContext } from "@/features/navbar/Topbar";
import { ReportsRegistrationsQueryDocument } from "@/graphql";
import {
  ActivityTimelineData,
  ContactedPersonData,
  ContactedStatusReportData,
  GeneralStatusReportData,
  getActivityTimeline,
  getContactedStatus,
  getGeneralStatus
} from "@/lib/api/reports";
import { execQuery } from "@/lib/graphql/client";
import { RegistrationData } from "@/lib/graphql/schema";
import Link from "next/link";
import { useContext, useEffect, useMemo, useState } from "react";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  XAxis,
  YAxis
} from "recharts";

const GroupsProgress = ({ registrations }: { registrations: RegistrationData[] | undefined }) => {
  const progressItems = useMemo(() => {
    const combinedProgress: Record<string, { name: string; completed: number; total: number }> = {};

    registrations?.forEach((registration) => {
      const groupName = registration.groups.at(0)?.name || "Unknown";

      if (!combinedProgress[groupName]) {
        combinedProgress[groupName] = { name: groupName, completed: 0, total: 0 };
      }

      combinedProgress[groupName].name = groupName;
      combinedProgress[groupName].total += registration.tasks.length;
      combinedProgress[groupName].completed += registration.activities.length;
    });

    return Object.values(combinedProgress).toSorted((a, b) => {
      return b.completed / b.total - a.completed / a.total;
    });
  }, [registrations]);

  return (
    <Card
      align="left"
      className="h-100 grow min-w-1/2"
    >
      <CardHeader>
        <CardTitle className="text-xl">Progress by Group</CardTitle>
      </CardHeader>
      <CardContent className="overflow-y-auto">
        <Skeleton
          deps={[registrations, progressItems]}
          width="100%"
          height={400}
        >
          <VStack>
            {progressItems.map((item) => (
              <StepProgress
                trackVariant="light"
                completionVariant="incompleteDark"
                key={item.name}
                label={item.name}
                completed={item.completed}
                total={item.total}
              />
            ))}
          </VStack>
        </Skeleton>
      </CardContent>
    </Card>
  );
};

const GroupsAssignments = ({ registrations }: { registrations: RegistrationData[] | undefined }) => {
  const progressItems = useMemo(() => {
    const combinedProgress: Record<string, { name: string; completed: number; total: number }> = {};

    registrations
      ?.filter((registration) => registration.role.flags.includes("assignment_child"))
      ?.forEach((registration) => {
        const groupName = registration.groups.at(0)?.name || "Unknown";

        if (!combinedProgress[groupName]) {
          combinedProgress[groupName] = { name: groupName, completed: 0, total: 0 };
        }

        combinedProgress[groupName].name = groupName;
        combinedProgress[groupName].total += 1;

        if (registration.assignments.length > 0) {
          combinedProgress[groupName].completed += 1;
        }
      });

    return Object.values(combinedProgress).toSorted((a, b) => {
      return b.completed / b.total - a.completed / a.total;
    });
  }, [registrations]);

  return (
    <Card
      align="left"
      className="h-100 grow min-w-1/2"
    >
      <CardHeader>
        <CardTitle className="text-xl">Assigned by Group</CardTitle>
      </CardHeader>
      <CardContent className="overflow-y-auto mb-2">
        <Skeleton
          deps={[registrations, progressItems]}
          width="100%"
          height={400}
        >
          <VStack>
            {progressItems.map((item) => (
              <StepProgress
                trackVariant="light"
                completionVariant="incompleteDark"
                key={item.name}
                label={item.name}
                completed={item.completed}
                total={item.total}
              />
            ))}
          </VStack>
        </Skeleton>
      </CardContent>
    </Card>
  );
};

const GroupMetricsDashboard = ({
  generalStatusData,
  contactedData
}: {
  generalStatusData: GeneralStatusReportData[] | undefined;
  contactedData: ContactedStatusReportData[] | undefined;
}) => {
  const CONTACTED_COLORS = ["#10b981", "#f43f5e"];
  const GENERAL_COLORS = ["#f59e0b", "#3b82f6", "#10b981", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4", "#64748b"];

  // One merged row per group, combining general statuses with contacted breakdowns.
  interface MergedGroupData {
    groupName: string;
    generalStatuses: { name: string; value: number }[];
    contacted: ContactedPersonData[];
    nonContacted: ContactedPersonData[];
  }

  const mergedData = useMemo(() => {
    if (!generalStatusData && !contactedData) return [];

    const groupMap = new Map<string, MergedGroupData>();

    generalStatusData?.forEach((g) => {
      groupMap.set(g.groupName, {
        groupName: g.groupName,
        generalStatuses: g.statuses,
        contacted: [],
        nonContacted: []
      });
    });

    contactedData?.forEach((g) => {
      const existing = groupMap.get(g.groupName) || {
        groupName: g.groupName,
        generalStatuses: [],
        contacted: [],
        nonContacted: []
      };
      existing.contacted = g.contacted;
      existing.nonContacted = g.nonContacted;
      groupMap.set(g.groupName, existing);
    });

    return Array.from(groupMap.values());
  }, [generalStatusData, contactedData]);

  return (
    <Card align="left">
      <CardHeader>
        <CardTitle className="text-xl">Group Metrics</CardTitle>
      </CardHeader>
      <CardContent>
        <Skeleton
          deps={[generalStatusData, contactedData]}
          width="100%"
          height={400}
        >
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {mergedData.map((group) => {
              const contactedChartData = [
                { name: "Contacted", value: group.contacted.length },
                { name: "Non-Contacted", value: group.nonContacted.length }
              ];

              return (
                <VStack
                  key={group.groupName}
                  className="border rounded-xl py-4"
                >
                  <h3 className="text-center text-lg">
                    <b>{group.groupName}</b>
                  </h3>

                  <HStack className="h-64">
                    {/* General Status Pie */}
                    <VStack
                      align="center"
                      className="w-1/2"
                    >
                      <h4>Status</h4>
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie
                            data={group.generalStatuses.map((entry, index: number) => ({
                              ...entry,
                              fill: GENERAL_COLORS[index % GENERAL_COLORS.length]
                            }))}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={60}
                            isAnimationActive={false}
                            label
                          />
                          <RechartsTooltip />
                        </PieChart>
                      </ResponsiveContainer>
                      <HStack justify="center">
                        {group.generalStatuses.map((status, index: number) => (
                          <div
                            key={status.name}
                            style={{ color: GENERAL_COLORS[index % GENERAL_COLORS.length] }}
                          >
                            <b>
                              {status.name.slice(0, 1).toUpperCase()}
                              {status.name.slice(1)}
                            </b>{" "}
                            <b>({status.value})</b>
                          </div>
                        ))}
                      </HStack>
                    </VStack>

                    {/* Contacted Pie */}
                    <VStack
                      align="center"
                      className="w-1/2"
                    >
                      <h4>Contacted</h4>
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie
                            data={contactedChartData.map((entry, index) => ({
                              ...entry,
                              fill: CONTACTED_COLORS[index % CONTACTED_COLORS.length]
                            }))}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={60}
                            isAnimationActive={false}
                            label
                          />
                          <RechartsTooltip />
                        </PieChart>
                      </ResponsiveContainer>
                      <HStack justify="center">
                        <Popover>
                          <PopoverTrigger className="font-semibold text-emerald-600 hover:underline cursor-pointer">
                            Contacted ({group.contacted.length})
                          </PopoverTrigger>
                          <PopoverContent className="max-h-64 overflow-y-auto">
                            <VStack>
                              {group.contacted.map((p: ContactedPersonData) => (
                                <Link
                                  key={p.id}
                                  href={`/manage/registrations/view/${p.id}`}
                                  className="hover:underline opacity-80 hover:opacity-100"
                                >
                                  <small>
                                    {p.firstName} {p.lastName}
                                  </small>
                                </Link>
                              ))}
                            </VStack>
                          </PopoverContent>
                        </Popover>

                        <Popover>
                          <PopoverTrigger className="font-semibold text-rose-600 hover:underline cursor-pointer">
                            Non-Contacted ({group.nonContacted.length})
                          </PopoverTrigger>
                          <PopoverContent className="max-h-64 overflow-y-auto">
                            <VStack>
                              {group.nonContacted.map((p: ContactedPersonData) => (
                                <Link
                                  key={p.id}
                                  href={`/manage/registrations/view/${p.id}`}
                                  className="hover:underline opacity-80 hover:opacity-100"
                                >
                                  <small>
                                    {p.firstName} {p.lastName}
                                  </small>
                                </Link>
                              ))}
                            </VStack>
                          </PopoverContent>
                        </Popover>
                      </HStack>
                    </VStack>
                  </HStack>
                </VStack>
              );
            })}
          </div>
        </Skeleton>
      </CardContent>
    </Card>
  );
};

const ActivityTimelineDashboard = ({ data }: { data: ActivityTimelineData[] | undefined }) => {
  // We need to pivot data so that each date is a row, and each group is a column.
  const chartData = useMemo(() => {
    if (!data) return { data: [], groups: [] };

    // One row per date, with a column per group holding the activity count.
    interface PivotedRow {
      date: string;
      [groupName: string]: string | number;
    }

    const pivoted: Record<string, PivotedRow> = {};
    const groupNames = new Set<string>();

    data.forEach((item) => {
      if (!pivoted[item.date]) {
        pivoted[item.date] = { date: item.date };
      }
      pivoted[item.date][item.groupName] = item.activityCount;
      groupNames.add(item.groupName);
    });

    return {
      data: Object.values(pivoted).sort((a, b) => a.date.localeCompare(b.date)),
      groups: Array.from(groupNames)
    };
  }, [data]);

  const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4"];

  return (
    <Card align="left">
      <CardHeader>
        <CardTitle className="text-xl">User Activity Over Time</CardTitle>
      </CardHeader>
      <CardContent className="mb-2">
        <Skeleton
          deps={[data]}
          width="100%"
          height={400}
        >
          <div className="h-96 w-full mt-4">
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <LineChart data={chartData.data}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  opacity={0.2}
                />
                <XAxis
                  dataKey="date"
                  stroke="#888"
                  tickFormatter={(v) => v.slice(5)}
                />
                <YAxis
                  stroke="#888"
                  scale="log"
                  domain={["auto", "auto"]}
                />
                <RechartsTooltip
                  contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "8px" }}
                />
                <Legend />
                {chartData.groups.map((group, index) => (
                  <Line
                    key={group}
                    type="linear"
                    dataKey={group}
                    stroke={COLORS[index % COLORS.length]}
                    strokeWidth={3}
                    dot={{ r: 3 }}
                    activeDot={{ r: 6 }}
                    isAnimationActive={false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Skeleton>
      </CardContent>
    </Card>
  );
};

const ReportsDashboard = () => {
  const topbar = useContext(TopbarContext);

  const [registrations, setRegistrations] = useState<RegistrationData[] | undefined>();
  const [contactedData, setContactedData] = useState<ContactedStatusReportData[] | undefined>();
  const [timelineData, setTimelineData] = useState<ActivityTimelineData[] | undefined>();
  const [generalStatusData, setGeneralStatusData] = useState<GeneralStatusReportData[] | undefined>();

  const syncData = async () => {
    const newRegistrations = (await execQuery(ReportsRegistrationsQueryDocument, {}))?.registrations as
      | RegistrationData[]
      | undefined;
    setRegistrations(newRegistrations);
  };

  const syncReports = async () => {
    const contacted = await getContactedStatus();
    setContactedData(contacted);

    const timeline = await getActivityTimeline();
    setTimelineData(timeline);

    const generalStatus = await getGeneralStatus();
    setGeneralStatusData(generalStatus);
  };

  useEffect(() => {
    topbar.setPaths([{ name: "Reports" }]);
    syncData();
    syncReports();
  }, []);

  return (
    <div className="main-content">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row gap-4">
          <GroupsProgress registrations={registrations} />
          <GroupsAssignments registrations={registrations} />
        </div>
        <ActivityTimelineDashboard data={timelineData} />
        <GroupMetricsDashboard
          generalStatusData={generalStatusData}
          contactedData={contactedData}
        />
      </div>
    </div>
  );
};

export default ReportsDashboard;
