/**
Centralized local storage access.
All persisted keys go through these helpers, so reads are JSON-safe and the key formats live
in one place. The helpers are SSR-safe and swallow storage errors, since a full quota or a
private browsing mode should never crash a page.
 */

const storageGet = <T>(key: string): T | undefined => {
    if (typeof window === "undefined") {
        return undefined;
    }

    try {
        const raw = window.localStorage.getItem(key);
        if (raw === null) {
            return undefined;
        }
        return JSON.parse(raw) as T;
    } catch (error) {
        console.error(`Failed to read "${key}" from local storage.`, error);
        return undefined;
    }
};

const storageSet = (key: string, value: unknown): void => {
    if (typeof window === "undefined") {
        return;
    }

    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.error(`Failed to write "${key}" to local storage.`, error);
    }
};

const storageRemove = (key: string): void => {
    if (typeof window === "undefined") {
        return;
    }

    window.localStorage.removeItem(key);
};

// Key builders, so the key formats are defined once.
const tableStateKey = (tableId: string): string => `tableState_${tableId}`;
const sidePanelWidthKey = (panelId: string): string => `sidepanel-width-${panelId}`;

export { sidePanelWidthKey, storageGet, storageRemove, storageSet, tableStateKey };
