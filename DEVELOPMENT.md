## Development

Local development requires Node.js and Python to be installed.
We currently use Python 3.12 for both development and production.

You will also need the GNU `make` utility.

You will also need docker to run the local Postgres database.

Once you have those installed, you follow these steps:

### Install packages

This will check your dependencies (python, nodejs, etc.) and install packages:

`make setup`

### Create and seed database

This will create a Postgres database using Docker. Only run this once:

`make database`

This will seed the database. Only run this once, after doing the above:

`make seed`

If you get a connection error, you may have to wait for the database to finish starting up.

### GraphQL code generation

The frontend uses generated GraphQL types. After changing anything in the API schema, export
the schema and regenerate the frontend types:

`docker exec ypcep-api python /app/scripts/export_schema.py`
`npm run codegen --prefix ui`

The generated files live in `ui/src/gql` and are committed.

### Create S3

If you want to develop with s3 features, you need to create a local s3-compatible storage container.
You can easily do this using the make target:

`make s3`

This will create a [versity](https://github.com/versity/versitygw) container.

We use versity since it's Apache 2.0 (as opposed to many other AGPL projects).
It is also simple and lightweight, and has a web ui.

The default login is:

User: `devs3user`

Password: `devs3password`

Due to versity's ACL limitations, you will need to make the entire bucket public on your machine if you want to read files.

To do this, visit http://localhost:7071 and set the manager-storage bucket's policy to:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": [
        "s3:GetObject"
      ],
      "Resource": [
        "arn:aws:s3:::manager-storage/*"
      ]
    }
  ]
}
```

## Environmental variables

`example.dev.env` should have been copied to `.env` by `make setup`. If not, copy it manually.

You need to set `DEV_UID` to your user account ID. Then, you can authenticate using the developer endpoint.

If you are using AI features, you need to set a Gemini API key. 
See full `example.env` for advanced options including OpenAi-compatible local models.

### Authentication

When running in the dev environment, you can authenticate using the developer endpoint:

http://localhost:3000/api/auth/callback/dev?token=devauthtoken

You can bookmark this if desired for easy use.

If you really need to test OAuth, see full `example.env`.

## Testing

You can use native playwright and pytest for automated testing, but it's recommended to use the docker compose stack.

API Tests:

`docker compose -f docker-compose.tests.yaml -p ypcep-manager --profile api-test up --renew-anon-volumes -d --build`

E2E Tests:

`docker compose -f docker-compose.tests.yaml -p ypcep-manager --profile e2e-test up --renew-anon-volumes -d --build`

## CI/CD

Continuous integration and deployment run through GitHub Actions, defined in `.github/workflows/`.
Checks must pass before a pull request merges into `main`.

### Tests

The `tests.yml` workflow runs on every pull request targeting `main`. It has four jobs:

- `e2e` runs the Playwright end-to-end suite against the `e2e-test` profile of `docker-compose.tests.yaml`.
- `api` runs the API tests against the `api-test` profile of the same compose file.
- `codegen_check` runs `python api/codegen.py` and fails if the committed files in `ui/src/gql` change.
- `db_schema_check` seeds a database from the base branch's schema, then runs `alembic upgrade head` and `alembic check`
  to confirm migrations apply cleanly and are complete.

These mirror the local commands in [Testing](#testing) and [GraphQL code generation](#graphql-code-generation).

### Documentation

The `docs.yml` workflow runs on pushes to `main`.
It builds the Sphinx documentation with `sphinx-build docs/source _build` and uploads the result as a `docs` artifact.

### Deployment

Deployment is managed by Terraform, kept in the separate
[`YPCEP/tf-yp-manager`](https://github.com/YPCEP/tf-yp-manager) repository.
The `terraform.yml` workflow checks out that repository, authenticates to Google Cloud using workload identity
federation, and applies the configuration:

- A push to `main` deploys the staging environment.
- A push of a `v*` tag deploys the production environment.
- The workflow can also be run manually from the Actions UI.

Terraform provisions the Railway project (nginx, UI, API, and docs services), the custom domains, and each service's
environment variables.
Sensitive values are read from Google Cloud Secret Manager, and non-sensitive configuration from Google Cloud Parameter
Manager.
The application runs on Railway, stores uploads in a Backblaze B2 (S3-compatible) bucket, and uses a Postgres (pgvector)
database.

Deploying requires the following repository configuration, managed by the team:
the `RAILWAY_TOKEN` and `GH_PAT` secrets, the `GCP_SERVICE_ACCOUNT` and `WORKLOAD_IDENTITY_PROVIDER` variables for
authentication, and the `PROJECT_STAGING`, `ENVIRONMENT_STAGING`, `PROJECT_PROD`, and `ENVIRONMENT_PROD` variables.
Optional `DOMAIN_STAGING` and `DOMAIN_PROD` variables override the default domains.

## Documentation

We use Sphinx for documentation. 
There is a Makefile for different commands.

Live edit:

`cd docs`
`make livehtml`

Export HTML:

`make html`

## Local AI Models

You can run local AI models for development if you have a sufficient machine.
Any inference engine that supports OpenAI's API can be used.

If you want to use a local model, you can use a tool like [llama.cpp](https://github.com/ggml-org/llama.cpp)
or [LM Studio](https://lmstudio.ai/)

If you are experimenting with AI features, 
consider running locally if possible to avoid API costs in case you make a mistake that spams requests.