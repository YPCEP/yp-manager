import { ReactNode } from "react";
import "./Skeleton.css";

const Skeleton = ({
  deps = [],
  children,
  width = "100%",
  height = 400,
  margin = 0,
  loadChildren = false,
  grow = false
}: {
  deps?: unknown[];
  children?: ReactNode;
  width?: number | string;
  height?: number | string;
  margin?: number | string;
  loadChildren?: boolean;
  grow?: boolean;
}) => {
  if (deps.every((e) => e !== null && e !== undefined && e)) {
    return (
      <>
        <div
          className="skeleton-appear"
          style={{
            display: grow ? "flex" : "block",
            flexDirection: "column",
            flexGrow: grow ? 1 : "unset",
            maxHeight: grow ? "100%" : "unset"
          }}
        >
          {children}
        </div>
      </>
    );
  }

  return (
    <>
      <div style={{ width: width, height: height, padding: margin }}>
        <div className="skeleton shadow-sm" />
        {!!children && loadChildren && <div className="hidden">{children}</div>}
      </div>
    </>
  );
};

export { Skeleton };
