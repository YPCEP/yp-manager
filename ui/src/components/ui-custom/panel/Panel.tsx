import { HStack, VStack } from "@/components/ui-custom/Flex";
import { sidePanelWidthKey, storageGet, storageSet } from "@/lib/storage";
import { ReactNode, useEffect, useRef, useState } from "react";
import "./Panel.css";

const Panel = ({ children, fill = false }: { children: ReactNode; fill?: boolean }) => {
  return (
    <>
      <VStack
        gap={12}
        className={`panel shadow ${fill ? " panel-fill" : ""}`}
      >
        {children}
      </VStack>
    </>
  );
};

const PopupPanel = ({
  children,
  x,
  y,
  width,
  show,
  onClickOut
}: {
  children: ReactNode;
  x: number;
  y: number;
  width?: number;
  show: boolean;
  onClickOut: () => void;
}) => {
  const popupRef = useRef<HTMLDivElement>(null);

  const [left, setLeft] = useState<number>();
  const [top, setTop] = useState<number>();
  const [actuallyShow, setActuallyShow] = useState<boolean>(false);

  const handleClickOut = (e: MouseEvent) => {
    if (e.target instanceof Node && !popupRef.current?.contains(e.target)) {
      onClickOut();
    }
  };

  useEffect(() => {
    if (!popupRef.current) {
      return;
    }

    // Clamp the panel so it stays on the screen.
    let clampedLeft = Math.max(x, 10);
    let clampedTop = Math.max(y, 10);

    if (x + popupRef.current.clientWidth > window.innerWidth) {
      clampedLeft = window.innerWidth - popupRef.current.clientWidth - 10;
    }
    if (y + popupRef.current.clientHeight > window.innerHeight) {
      clampedTop = window.innerHeight - popupRef.current.clientHeight - 10;
    }

    setLeft(clampedLeft);
    setTop(clampedTop);
    setActuallyShow(show);

    window.addEventListener("mousedown", handleClickOut);

    return () => window.removeEventListener("mousedown", handleClickOut);
  }, [show, x, y]);

  return (
    <>
      <VStack
        gap={12}
        className="panel panel-popup shadow overflow-hidden"
        style={{
          left: left,
          top: top,
          visibility: actuallyShow ? "visible" : "hidden",
          minWidth: width,
          zIndex: 10
        }}
        ref={popupRef}
      >
        <div className="overflow-y-auto pe-2">{children}</div>
      </VStack>
    </>
  );
};

const SidePanel = ({
  children,
  width = 400,
  resizable = false,
  resizableId,
  minWidth = 300
}: {
  children: ReactNode;
  width?: number;
  resizable?: boolean;
  resizableId?: string;
  minWidth?: number;
}) => {
  const [activeWidth, setActiveWidth] = useState(width);
  const isDragging = useRef(false);

  // Check for width saved in localstorage
  useEffect(() => {
    if (!resizable) {
      return;
    }
    const existingWidth = storageGet<number>(sidePanelWidthKey(resizableId ?? ""));
    if (!existingWidth) {
      return;
    }

    setActiveWidth(existingWidth);
  }, []);

  // Update localstorage on resize
  useEffect(() => {
    if (!resizable) {
      return;
    }
    storageSet(sidePanelWidthKey(resizableId ?? ""), activeWidth);
  }, [activeWidth]);

  useEffect(() => {
    if (!resizable) {
      return;
    }
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) {
        return;
      }
      e.preventDefault();

      setActiveWidth((previousWidth) => {
        const newWidth = previousWidth - e.movementX;

        // Limit width. We clip to bounds instead of returning previousWidth in case the user resizes their screen
        // and gets stuck.
        const maxWidth = (window.innerWidth * 2) / 3;

        if (newWidth > maxWidth || e.clientX < window.innerWidth - maxWidth) {
          return maxWidth;
        }
        if (newWidth < minWidth || e.clientX > window.innerWidth - minWidth) {
          return minWidth;
        }

        return newWidth;
      });
    };

    // End the drag when the mouse is released anywhere.
    const handleMouseUp = () => {
      isDragging.current = false;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [resizable, minWidth]);

  // Prevent selection and hover when dragging
  useEffect(() => {
    if (!resizable) {
      return;
    }
    const preventDefault = (e: Event) => {
      if (!isDragging.current) {
        return;
      }
      e.preventDefault();
    };

    window.addEventListener("selectstart", preventDefault);
    window.addEventListener("mouseover", preventDefault);

    return () => {
      window.removeEventListener("selectstart", preventDefault);
      window.removeEventListener("mouseover", preventDefault);
    };
  }, [resizable]);

  return (
    <div
      style={{
        width: activeWidth
      }}
    >
      <div
        className="panel side-panel shadow"
        style={{
          width: activeWidth
        }}
      >
        <HStack
          gap={0}
          height="100%"
        >
          {resizable && (
            <div
              className="side-panel-resizer"
              onMouseDown={() => (isDragging.current = true)}
            />
          )}
          <HStack
            grow
            scrollY
            className="side-panel-content"
          >
            {children}
          </HStack>
        </HStack>
      </div>
    </div>
  );
};

export { Panel, PopupPanel, SidePanel };
