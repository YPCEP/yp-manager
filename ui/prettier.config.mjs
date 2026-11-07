const config = {
    endOfLine: "lf",
    tabWidth: 4,
    useTabs: false,
    printWidth: 120,
    semi: true,
    singleQuote: false,
    quoteProps: "as-needed",
    jsxSingleQuote: false,
    trailingComma: "none",
    bracketSpacing: true,
    objectWrap: "preserve",
    bracketSameLine: false,
    arrowParens: "always",
    singleAttributePerLine: true,
    overrides: [
        {
            files: "*.tsx",
            options: {
                tabWidth: 2
            }
        }
    ],
    plugins: ["prettier-plugin-tailwindcss", "prettier-plugin-organize-imports"]
};

export default config;
