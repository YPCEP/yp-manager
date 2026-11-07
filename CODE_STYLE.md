# Code Style

We have some specific styling guidelines for things the formatter can't handle.

To run formatting, run the following command from the repository root:

`make format`

This uses black for Python formatting, and prettier for TypeScript formatting.

Some existing code doesn't follow these formatting guidelines.
If you are working within a function that has incorrect styles, please fix it.
If you are making large formatting changes, please make it an independent commit.

## Comments

All comments should be full sentences, start capitalized, and end with a period.

Use logic grouping and spacing.

```python
...

# Comment for a block of code.
x=3
func1()
func2()

# Comment for groups of code.

func1()
func2()

func3()
func4()

x = y.split(x)  # Comment for a single line.

```

These examples are in Python, but apply to all languages.

### Code Structure

App router files for Next.js should not have significant logic or code in them.
They should mainly have a single reference to a component in the `/ui/src/features` directory.

This directory should be kept clean and organized, with each feature having its own file.
Large features can be split into different files.

### GraphQL Queries

All GraphQL operations live in `ui/src/graphql/operations.graphql`.
Each operation must have a unique name, and shared fields should be extracted into fragments.

After editing an operation, regenerate the typed documents:

1. Export the API schema from the running API container:
   `docker exec ypcep-api python /app/scripts/export_schema.py`
2. Run codegen from the `ui` directory:
   `npm run codegen`

This generates `ui/src/gql/`, which should be committed.
Call sites import the generated `*Document` constants from `@/gql/graphql` instead of writing inline `gql` templates.
Passing a generated document to `execQuery` or `execMutation` gives fully inferred, typed results.

## Documentation

Documentation uses Sphinx and reStructuredText (RST).

Keep line lengths below 120 characters.
Each sentence should get its own line, or wrapped after a comma or other logical break.

Italicize text that appears on UI buttons or labels.

Use code blocks for URLs or similar data.

## Other

Some specific styles are not yet documented.
If you see something that isn't here, do your best to follow the style of existing code.
