import { createContext, ReactNode, useCallback, useMemo, useState } from "react";

interface ScrollMemoryData {
  getScrollHeight: (id: string) => number;
  setScrollHeight: (id: string, height: number) => void;
}

export const ScrollMemoryContext = createContext<ScrollMemoryData>({
  getScrollHeight: () => 0,
  setScrollHeight: () => undefined
});

/**
 * Context provider for memorizing the scroll position of an element.
 * This should be used in the app root component.
 */
const ScrollMemoryProvider = ({ children }: { children: ReactNode }) => {
  const [scrollPositions, setScrollPositions] = useState<Record<string, number>>({});

  const getScrollHeight = useCallback(
    (id: string) => {
      return scrollPositions[id] ?? 0;
    },
    [scrollPositions]
  );

  const setScrollHeight = useCallback((id: string, height: number) => {
    setScrollPositions((previous) => ({ ...previous, [id]: height }));
  }, []);

  const value = useMemo(
    () => ({
      getScrollHeight: getScrollHeight,
      setScrollHeight: setScrollHeight
    }),
    [getScrollHeight, setScrollHeight]
  );

  return <ScrollMemoryContext value={value}>{children}</ScrollMemoryContext>;
};
export { ScrollMemoryProvider };
