import nextPlugin from "@next/eslint-plugin-next";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const eslintConfig = [
    ...tseslint.configs.recommended,
    {
        plugins: {
            "@next/next": nextPlugin,
            "react-hooks": reactHooks
        },
        rules: {
            ...nextPlugin.configs.recommended.rules,
            ...nextPlugin.configs["core-web-vitals"].rules,

            // Only the classic hooks rules. The newer compiler-era rules flag existing patterns that
            // are tracked for a dedicated refactor.
            "react-hooks/rules-of-hooks": "error",
            "react-hooks/exhaustive-deps": "warn"
        }
    },

    // Global ignores. node_modules/ and .git/ are ignored by default.
    // The animate-ui and ai-elements directories contain vendored third-party code.
    {
        ignores: [
            ".next/**",
            "out/**",
            "build/**",
            "next-env.d.ts",
            "src/components/animate-ui/**",
            "src/components/ai-elements/**"
        ]
    }
];

export default eslintConfig;
