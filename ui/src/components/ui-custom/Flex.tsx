import { Slot } from "@radix-ui/react-slot";
import { Property } from "csstype";
import { HTMLAttributes, Ref } from "react";
import AlignItems = Property.AlignItems;
import Width = Property.Width;
import Height = Property.Height;
import JustifyContent = Property.JustifyContent;

interface FlexProps extends HTMLAttributes<HTMLDivElement> {
  gap?: number;
  align?: AlignItems;
  justify?: JustifyContent;
  wrap?: boolean;
  width?: Width;
  height?: Height;
  grow?: boolean;
  shrink?: boolean;
  scrollX?: boolean;
  scrollY?: boolean;
  responsive?: boolean;
  asChild?: boolean;
  ref?: Ref<HTMLDivElement>;
}

const Flex = ({
  direction,
  gap = 8,
  align,
  justify,
  wrap,
  style,
  children,
  width,
  height,
  grow,
  shrink,
  scrollX,
  scrollY,
  responsive,
  className,
  asChild,
  ...props
}: FlexProps & { direction: "row" | "column" }) => {
  const Comp = asChild ? Slot : "div";
  const responsiveClass = responsive
    ? direction === "row"
      ? "flex-col sm:flex-row"
      : "flex-row sm:flex-col"
    : undefined;

  return (
    <Comp
      {...props}
      className={responsiveClass ? (className ? `${responsiveClass} ${className}` : responsiveClass) : className}
      style={{
        display: "flex",
        flexDirection: responsive ? undefined : direction,
        gap: `${gap}px`,
        alignItems: align,
        justifyContent: justify,
        flexWrap: wrap ? "wrap" : "nowrap",
        width: width,
        height: height,
        flexGrow: grow ? 1 : "unset",
        flexShrink: shrink ? 1 : "unset",
        overflowX: scrollX ? "auto" : "unset",
        overflowY: scrollY ? "auto" : "unset",
        ...style
      }}
    >
      {children}
    </Comp>
  );
};

const HStack = (props: FlexProps) => (
  <Flex
    {...props}
    direction="row"
  />
);

const VStack = (props: FlexProps) => (
  <Flex
    {...props}
    direction="column"
  />
);

export { HStack, VStack };
