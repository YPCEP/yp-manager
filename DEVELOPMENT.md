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

The bucket is expected to stay private.
Files are uploaded and downloaded through short-lived pre-signed URLs, so no
public bucket policy is needed.

Uploads and downloads go straight between the browser and storage, so the
bucket needs a CORS policy that allows `PUT` and `GET` from the UI origin. The
`PUT` also needs the `Content-Type` request header. If a transfer fails with a
CORS error in the browser console, check those settings. Production storage
(Backblaze B2) needs the same policy.

Downloads do not use response-header overrides, such as
`response-content-disposition`, because Backblaze B2 rejects them on anonymous
pre-signed GETs. The UI saves the file under the `name` from the file row
instead.

Every stored object is tagged with an `attachment` content disposition at
upload time, so opening a file's pre-signed URL downloads it instead of
rendering it in the browser, whatever its content type. Nothing in the
CORS policy needs to change for this, because the disposition is applied
with a server-side copy.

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
It ensures that:
- Pushes to `main` deploy the production environment.
- Pushes to `staging` deploy the staging environment.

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