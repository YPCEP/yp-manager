import { HStack, VStack } from "@/components/ui-custom/Flex";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@/components/ui/breadcrumb";
import { PopoverAnchor } from "@/components/ui/popover";
import { useSidebar } from "@/components/ui/sidebar";
import { UniversalSearch } from "@/features/navbar/UniversalSearch";
import { useIsMobile } from "@/hooks/use-mobile";
import { Menu, Search } from "lucide-react";
import Link from "next/link";
import { createContext, ReactNode, useEffect, useState } from "react";

interface NameUrlMap {
  name: string;
  url?: string;
  action?: React.ReactNode;
}

interface TopbarContextData {
  paths: NameUrlMap[];
  setPaths: (paths: NameUrlMap[]) => void;
}

const TopbarContext = createContext<TopbarContextData>({
  paths: [],
  setPaths: () => undefined
});

const TopbarProvider = ({ children }: { children: ReactNode }) => {
  const isMobile = useIsMobile();
  const sidebar = useSidebar();

  const [paths, setPaths] = useState<NameUrlMap[]>([]);

  const value = {
    paths,
    setPaths
  };

  useEffect(() => {
    document.title = (paths.at(-1)?.name || "App") + " - YP Manager";
  }, [paths]);

  return (
    <>
      <TopbarContext value={value}>
        <Breadcrumb>
          <BreadcrumbList>
            <HStack
              grow
              justify="space-between"
              className="max-w-full"
            >
              <HStack
                align="center"
                className="shrink min-w-0"
              >
                <div hidden={!isMobile}>
                  <Menu
                    className="me-2 text-foreground hover:cursor-pointer"
                    size={20}
                    onClick={() => sidebar.setOpenMobile(true)}
                  />
                </div>
                {paths.map((path: NameUrlMap, i) =>
                  i < paths.length - 1 && path.url ? (
                    <HStack key={path.name}>
                      <BreadcrumbItem>
                        <Link href={path.url}>
                          {
                            // Remove vowels if mobile to save space.
                            isMobile ? path.name.replace(/[aeiouy]/g, "") : path.name
                          }
                        </Link>
                      </BreadcrumbItem>

                      {i !== paths.length - 1 && <BreadcrumbSeparator className="my-auto" />}
                    </HStack>
                  ) : (
                    <BreadcrumbPage key={path.name}>
                      <HStack align="center">
                        <span>{path.name}</span>
                        {path.action}
                      </HStack>
                    </BreadcrumbPage>
                  )
                )}
              </HStack>
              <VStack
                grow
                className={isMobile ? "max-w-16" : "max-w-60"}
              >
                <UniversalSearch
                  align="end"
                  anchor={
                    <div className="absolute top-0 right-2">
                      <PopoverAnchor />
                    </div>
                  }
                  buttonContent={
                    <HStack
                      align="center"
                      justify="start"
                    >
                      <Search size={16} />
                      <HStack
                        grow
                        align="center"
                        gap={4}
                        hidden={isMobile}
                      >
                        <span>Press</span>
                        <div className="py-0.5 px-1 border rounded-xs border-gray-300">/</div>
                        <span>to search</span>
                      </HStack>
                    </HStack>
                  }
                />
              </VStack>
            </HStack>
          </BreadcrumbList>
        </Breadcrumb>
        <VStack
          grow
          scrollY
          className="overflow-y-auto"
        >
          {children}
        </VStack>
      </TopbarContext>
    </>
  );
};

export { TopbarContext, TopbarProvider };
