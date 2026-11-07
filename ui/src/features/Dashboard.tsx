import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TopbarContext } from "@/features/navbar/Topbar";
import { AITask, getTasks, setTaskCompletion } from "@/lib/api/ai";
import { UserContext } from "@/lib/providers/UserProvider";
import { ChevronDown, ChevronUp, CircleQuestionMark, Mail, MailOpen, Search, Stars, User } from "lucide-react";
import { ChangeEvent, useContext, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { PopoverAnchor } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { UniversalSearch } from "@/features/navbar/UniversalSearch";
import { motion } from "motion/react";
import Link from "next/link";

const NextStepItem = ({
  task,
  onOptimisticUpdate
}: {
  task: AITask;
  onOptimisticUpdate: (id: string, completed: boolean) => void;
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleComplete = async (e: ChangeEvent<HTMLInputElement>) => {
    const isChecked = e.target.checked;

    // Optimistically update the parent list so it can sort and animate immediately.
    onOptimisticUpdate(task.id, isChecked);

    const success = await setTaskCompletion(task.id, isChecked);
    if (!success) {
      // Revert if it fails.
      onOptimisticUpdate(task.id, !isChecked);
    }
  };

  const task_date = new Date(task.created_date);
  const task_age = Math.floor((Date.now() - task_date.getTime()) / (1000 * 60 * 60 * 24));

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <VStack>
        <Card align="left">
          <CardHeader>
            <HStack
              responsive
              align="center"
              justify="space-between"
              gap={12}
            >
              <VStack
                grow
                gap={4}
                className={task.completed ? "opacity-40" : ""}
              >
                <HStack
                  wrap
                  align="center"
                  gap={8}
                >
                  <small className="font-light text-muted-foreground">
                    {task_age > 14
                      ? task_date.toLocaleDateString()
                      : task_age > 1
                        ? `${task_age} days ago`
                        : `${Math.floor((Date.now() - task_date.getTime()) / (1000 * 60 * 60))} hours ago`}
                  </small>
                  <h4 className="font-medium">{task.name}</h4>
                </HStack>
                <small className="text-muted-foreground">
                  {task.description}
                  {task.resource_content && (
                    <Tooltip delayDuration={400}>
                      <TooltipTrigger asChild>
                        <Button
                          variant="invisible"
                          size="compact"
                          className="translate-y-0.5 px-2 py-0.5 mx-2 bg-foreground/60 text-white"
                          onClick={() => setIsExpanded(!isExpanded)}
                        >
                          <HStack
                            gap={4}
                            align="center"
                          >
                            {task.resource_type == "email" ? (
                              isExpanded ? (
                                <MailOpen size={12} />
                              ) : (
                                <Mail size={12} />
                              )
                            ) : isExpanded ? (
                              <ChevronUp size={14} />
                            ) : (
                              <ChevronDown size={14} />
                            )}{" "}
                            <span className="text-xs">1</span>
                          </HStack>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">View source</TooltipContent>
                    </Tooltip>
                  )}
                </small>
              </VStack>
              <HStack
                align="center"
                justify="space-between"
                className="w-full sm:w-auto"
                gap={16}
              >
                <Button
                  asChild
                  size="sm"
                  disabled={task.completed}
                  className="w-full sm:w-auto"
                >
                  <Link href={`/assistant/?taskId=${task.id}`}>
                    <HStack>
                      <Stars size={14} />
                      Get Started
                    </HStack>
                  </Link>
                </Button>
                <VStack align="center">
                  <input
                    checked={task.completed}
                    onChange={handleComplete}
                    type="checkbox"
                    className="w-6 h-6 accent-accent-dark disabled:opacity-50"
                  />
                </VStack>
              </HStack>
            </HStack>
            <motion.div layout>
              {task.resource_content && isExpanded && (
                <VStack
                  className="bg-background p-3 rounded-md"
                  gap={16}
                >
                  {task.resource_author && (
                    <HStack
                      align="center"
                      gap={4}
                    >
                      <User size={18} />
                      {task.resource_type == "email" ? (
                        <b>
                          <a
                            href={`mailto:${task.resource_author},communications@${process.env.NEXT_PUBLIC_EMAIL_DOMAIN}`}
                            target="_blank"
                            className="underline"
                          >
                            {task.resource_author}
                          </a>
                        </b>
                      ) : (
                        <b>{task.resource_author}</b>
                      )}
                    </HStack>
                  )}
                  <div className="ps-3 border-l border-l-muted-foreground/50 leading-4 overflow-x-auto">
                    <small className="whitespace-pre-wrap break-words">{task.resource_content}</small>
                  </div>
                </VStack>
              )}
            </motion.div>
          </CardHeader>
        </Card>
      </VStack>
    </motion.div>
  );
};

const NextSteps = () => {
  const [tasks, setTasks] = useState<AITask[] | undefined>();
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);

  const syncData = async () => {
    const tasks = await getTasks();
    setTasks(tasks);
  };

  useEffect(() => {
    syncData();
  }, []);

  const handleOptimisticUpdate = (id: string, completed: boolean) => {
    setTasks((prev) => {
      if (!prev) return prev;
      return prev.map((t) => (t.id === id ? { ...t, completed } : t));
    });
  };

  const sortedTasks = tasks
    ? [...tasks].sort((a, b) => {
        if (a.completed === b.completed) return 0;
        return a.completed ? 1 : -1;
      })
    : undefined;

  return (
    <>
      <Card
        align="left"
        className="grow overflow-auto"
      >
        <CardHeader className="bg-accent-dark text-white">
          <CardTitle>
            <HStack justify="space-between">
              <HStack align="center">
                To-dos
                <Badge
                  variant="outline"
                  className="bg-background-solid"
                >
                  {tasks?.length ?? 0}
                </Badge>
              </HStack>
              <Tooltip
                open={isTooltipOpen}
                onOpenChange={setIsTooltipOpen}
                delayDuration={400}
              >
                <TooltipTrigger
                  asChild
                  onClick={(e) => {
                    // Toggle tooltip explicitly on click/tap for touch devices.
                    e.preventDefault();
                    setIsTooltipOpen(true);
                  }}
                >
                  <Button
                    variant="inline"
                    size="iconRound"
                    aria-label="How tasks are generated"
                  >
                    <CircleQuestionMark />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left">
                  Copy communications@{process.env.NEXT_PUBLIC_EMAIL_DOMAIN} on your emails to generate tasks.
                </TooltipContent>
              </Tooltip>
            </HStack>
          </CardTitle>
        </CardHeader>
        <CardContent className="grow overflow-y-auto">
          <Skeleton
            grow
            deps={[tasks]}
            width="100%"
            height="100%"
          >
            <VStack scrollY>
              {sortedTasks?.map((task) => (
                <NextStepItem
                  key={task.id}
                  task={task}
                  onOptimisticUpdate={handleOptimisticUpdate}
                />
              ))}
            </VStack>
          </Skeleton>
        </CardContent>
      </Card>
    </>
  );
};

const Dashboard = () => {
  const self = useContext(UserContext).self;
  const topbar = useContext(TopbarContext);

  useEffect(() => {
    topbar.setPaths([{ name: "Dashboard", url: "/dashboard" }]);
  }, []);

  return (
    <>
      <div className="main-content">
        <VStack
          grow
          className="max-w-5xl w-full mx-auto"
          scrollY
        >
          <div>
            <Skeleton
              width={320}
              height={40}
              deps={[self]}
            >
              <h1>👋 Hello, {self?.firstName}!</h1>
            </Skeleton>
          </div>

          <VStack
            grow
            gap={8}
            scrollY
          >
            <VStack className="max-w-196">
              <UniversalSearch
                anchor={
                  <div className="relative -top-16 right-2">
                    <PopoverAnchor />
                  </div>
                }
                align="start"
                buttonContent={
                  <HStack
                    align="center"
                    className="h-12"
                    grow
                  >
                    <Search size={16} />
                    <div>Search anything...</div>
                  </HStack>
                }
              />
            </VStack>

            <NextSteps />
          </VStack>
        </VStack>
      </div>
    </>
  );
};

export { Dashboard };
