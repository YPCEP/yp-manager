"""
Exports the GraphQL schema SDL for the frontend code generator.
"""

from pathlib import Path

from app.gql.schemas import schema

# The output path is relative to the api directory.
output_path = Path(__file__).parents[1] / "ui" / "src" / "graphql" / "schema.graphql"
output_path.write_text(
    schema.as_str() + "\n", encoding="utf-8"
)  # Make sure to add newline ending.

print(f"Schema written to {output_path}")
