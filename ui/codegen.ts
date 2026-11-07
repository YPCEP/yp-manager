import type { CodegenConfig } from "@graphql-codegen/cli";

const config: CodegenConfig = {
    // The schema is exported from the API by api/codegen.py.
    schema: "src/graphql/schema.graphql",

    // All operations and fragments live in one document file.
    documents: "src/graphql/operations.graphql",
    generates: {
        "src/graphql/generated/": {
            preset: "client",
            presetConfig: {
                // Fragment fields are inlined into the query types, so inferred results stay
                // plain objects that the callers can use directly.
                fragmentMasking: false
            },
            config: {
                documentMode: "graphQLTag",
                scalars: {
                    // DateTime values arrive as ISO strings.
                    DateTime: {
                        input: "string",
                        output: "string"
                    }
                }
            }
        }
    }
};

export default config;
