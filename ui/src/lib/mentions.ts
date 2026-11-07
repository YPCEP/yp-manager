/**
Helpers for the @-mention autocomplete in chat inputs.
The mention token is the trailing word fragment before the cursor, and completing a mention
replaces that fragment with the full name.
 */

// The pattern of a mention token. It matches the word characters allowed in names used for matching.
const MENTION_TOKEN_PATTERN = /([a-zA-Z0-9_-]+)$/;

/**
Returns the partial mention token directly before the cursor, or null when there is none.
A single-character token is ignored, so it does not match ordinary single-letter words.
 */
const getMentionQuery = (text: string, cursorPosition: number): string | null => {
    const textBeforeCursor = text.substring(0, cursorPosition);
    const match = textBeforeCursor.match(MENTION_TOKEN_PATTERN);

    if (match && match[1].length > 1) {
        return match[1];
    }
    return null;
};

/**
Replaces the partial mention token before the cursor with the completed name.
It returns the new text and the cursor position after the inserted name, or undefined when
there is no partial token to replace.
 */
const applyMention = (
    value: string,
    cursorPosition: number,
    name: string
): { text: string; cursor: number } | undefined => {
    const textBeforeCursor = value.substring(0, cursorPosition);
    const textAfterCursor = value.substring(cursorPosition);

    // Build a pattern that optionally matches the leading name parts, so completing a mention
    // after a partial surname does not duplicate them. For example, inserting "John Doe" after
    // "John D" replaces the whole "John D" instead of producing "John DJohn Doe".
    const nameParts = name.split(" ");
    let optionalPrefix = "";
    if (nameParts.length > 1) {
        const prefixes = nameParts.slice(0, -1).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        optionalPrefix = prefixes.reduceRight((acc, part) => `(?:${part}\\s+${acc})?`, "");
    }
    const endRegex = new RegExp("\\b" + optionalPrefix + "([a-zA-Z0-9_-]+)$", "i");
    const match = textBeforeCursor.match(endRegex);

    if (!match || match.index === undefined) {
        return undefined;
    }

    const newText = textBeforeCursor.substring(0, match.index) + name + textAfterCursor;
    return { text: newText, cursor: match.index + name.length };
};

export { applyMention, getMentionQuery };
