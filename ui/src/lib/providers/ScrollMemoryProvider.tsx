import { createContext, ReactNode, useCallback, useMemo, useState } from "react";

interface ScrollMemoryData {
  getScrollTop: (id: string) => number;
  setScrollTop: (id: string, top: number) => void;
  getScrollLeft: (id: string) => number;
  setScrollLeft: (id: string, left: number) => void;
}

export const ScrollMemoryContext = createContext<ScrollMemoryData>({
  getScrollTop: () => 0,
  setScrollTop: () => undefined,
  getScrollLeft: () => 0,
  setScrollLeft: () => undefined
});

/**
 * Context provider for memorizing the scroll position of an element.
 * This should be used in the app root component.
 */
const ScrollMemoryProvider = ({ children }: { children: ReactNode }) => {
  const [scrollTops, setScrollTops] = useState<Record<string, number>>({});
  const [scrollLefts, setScrollLefts] = useState<Record<string, number>>({});

  const getScrollTop = useCallback((id: string) => scrollTops[id] ?? 0, [scrollTops]);
  const setScrollTop = useCallback((id: string, top: number) => {
    setScrollTops((previous) => (previous[id] === top ? previous : { ...previous, [id]: top }));
  }, []);

  const getScrollLeft = useCallback((id: string) => scrollLefts[id] ?? 0, [scrollLefts]);
  const setScrollLeft = useCallback((id: string, left: number) => {
    setScrollLefts((previous) => (previous[id] === left ? previous : { ...previous, [id]: left }));
  }, []);

  const value = useMemo(
    () => ({
      getScrollTop: getScrollTop,
      setScrollTop: setScrollTop,
      getScrollLeft: getScrollLeft,
      setScrollLeft: setScrollLeft
    }),
    [getScrollTop, setScrollTop, getScrollLeft, setScrollLeft]
  );

  return <ScrollMemoryContext value={value}>{children}</ScrollMemoryContext>;
};
export { ScrollMemoryProvider };
