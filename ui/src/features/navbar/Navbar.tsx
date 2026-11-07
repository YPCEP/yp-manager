import { HStack, VStack } from "@/components/ui-custom/Flex";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar
} from "@/components/ui/sidebar";
import ShowByFeature from "@/components/utils/ShowByFeature";
import { NavRolesQueryDocument, ProxyAsRoleDocument } from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { RoleData } from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import {
  Book,
  ChartColumnIncreasing,
  Cog,
  Columns3Cog,
  FileChartColumn,
  FileChartLine,
  Key,
  LogOut,
  Network,
  Stars,
  TriangleAlert
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useContext, useEffect, useRef, useState } from "react";

const SidebarItem = ({ children, href }: { children: ReactNode; href: string }) => {
  const sidebar = useSidebar();

  const pathname = usePathname();
  const isActive = pathname.startsWith(href);

  return (
    <>
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          isActive={isActive}
        >
          <HStack
            asChild
            gap={16}
          >
            <Link
              href={href}
              onClick={() => sidebar.setOpenMobile(false)}
            >
              {children}
            </Link>
          </HStack>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </>
  );
};

const ProxySelect = ({ collapsed }: { collapsed: boolean }) => {
  const userContext = useContext(UserContext);
  const self = userContext.self;
  const showProxySelect = userContext.self?.trueRole.features.includes("proxy");

  const [roles, setRoles] = useState<RoleData[] | undefined>();

  const syncData = async () => {
    const roles = (await execQuery(NavRolesQueryDocument))?.roles as RoleData[] | undefined;
    setRoles(roles);
  };

  useEffect(() => {
    syncData();
  }, []);

  const proxyDropdownRef = useRef<HTMLSelectElement>(null);

  const handleProxySelect = async () => {
    const newRoleId = proxyDropdownRef.current?.value;
    if (!newRoleId) {
      return;
    }

    await execMutation(ProxyAsRoleDocument, { role: newRoleId });

    window.location.reload();
  };

  return (
    !collapsed &&
    showProxySelect && (
      <small>
        {/* User name dropdown. */}
        <select
          hidden={false}
          value={self?.role?.id}
          ref={proxyDropdownRef}
          onChange={handleProxySelect}
          onClick={(e) => e.stopPropagation()}
        >
          {roles
            ?.toSorted((a, b) => a.name.localeCompare(b.name))
            ?.map((role: RoleData) => {
              return (
                <option
                  key={role.id}
                  value={role.id}
                >
                  {role.name}
                </option>
              );
            })}
        </select>
      </small>
    )
  );
};

const Navbar = () => {
  return (
    <>
      <Sidebar
        data-testid="sidebar"
        className="sidebar"
      >
        <SidebarHeader>
          <HStack asChild>
            <Link href="/dashboard">
              <Image
                src="/assets/images/YPCEP_LOGO.png"
                alt="YPCEP Logo"
                width={40}
                height={40}
                priority
              />
              <VStack
                justify="center"
                gap={0}
              >
                <small>
                  <b>YP Manager</b>
                </small>
                <small>BYUMS Mentoring</small>
              </VStack>
            </Link>
          </HStack>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarItem href="/dashboard">
                <ChartColumnIncreasing size={20} />
                Dashboard
              </SidebarItem>

              <SidebarItem href="/progress">
                <FileChartLine size={20} />
                Progress
              </SidebarItem>

              <ShowByFeature feature="connect">
                <SidebarItem href="/connect">
                  <Network size={20} />
                  Connect
                </SidebarItem>
              </ShowByFeature>

              <ShowByFeature feature="reports">
                <SidebarItem href="/reports">
                  <FileChartColumn size={20} />
                  Reports
                </SidebarItem>
              </ShowByFeature>

              <ShowByFeature feature="managepanel">
                <SidebarItem href="/manage">
                  <Columns3Cog size={20} />
                  Management
                </SidebarItem>
              </ShowByFeature>

              <ShowByFeature feature="assistant">
                <SidebarItem href="/assistant">
                  <Stars size={20} />
                  Assistant
                </SidebarItem>
              </ShowByFeature>

              <ShowByFeature feature="adminpanel">
                <SidebarItem href="/admin">
                  <Key size={20} />
                  Admin
                </SidebarItem>
              </ShowByFeature>

              <SidebarItem href="/preferences">
                <Cog size={20} />
                Preferences
              </SidebarItem>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter>
          <ProxySelect collapsed={false} />
          <VStack className="m-2">
            <Link
              href="/logout"
              className="link"
            >
              <HStack align="center">
                <LogOut size={12} />
                <small>Log Out</small>
              </HStack>
            </Link>
            <HStack
              className="link flex"
              id="feedbackBtn" // Trigger PostHog survey.
              align="center"
            >
              <TriangleAlert size={12} />
              <small>Report Issue</small>
            </HStack>
            <Link
              href="https://docs.ypcep.org"
              className="link"
            >
              <HStack align="center">
                <Book size={12} />
                <small>User Guide</small>
              </HStack>
            </Link>
          </VStack>
        </SidebarFooter>
      </Sidebar>
    </>
  );
};

export { Navbar };
