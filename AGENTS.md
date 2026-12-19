# AGENTS.md

This is a file for AI agents to reference. 
If you are an LLM or agent, please read it carefully and adhere strictly to the rules.
If you ever need to go against a guideline here, make sure the user is aware.
Ask for conformation for significant exceptions.

## GitHub agent instructions
If you were mentioned in a GitHub issue or PR, or invoked with @assistant, you **MUST** follow these rules (in addition to the others below).

If mentioned with little or no instructions, use the existing conversation to begin work. 
For example, if you were mentioned in an issue, begin implementing the described fix. 
If no solution is proposed, search for the potential cause of the issue and draft a fix.

**DO NOT** *push* a new branch or PR until instructed to do so. However, you should can create a branch within your sandbox and create commits. Inform the commenter/user if you believe your branch is ready to push.

All created branches should follow this format:
`agent/[type]/[name]`
where `type` and `name` follow conventional commit instructions. For example:
`agent/fix/limit-homepage-overflow`.
PRs must **always** target `staging`.

If you are working on a PR with an existing branch, leave it as-is.

After creating commits, suggest changes to the PR or issue description, if applicable. DO NOT change these yourself unless approved by the user.

If you have insufficient information, ask the user for clarification.
Be concise with your comments and explanations, and do not clutter the comment threads.

## Guidelines

Read the code style guides in `CODE_STYLE.md` and follow it closely.
**VERY IMPORTANT**: If are an AI agent, use a tool call to read this file before starting any other part of the the user's task.

Also follow these general guidelines:

- Consult existing code if a guideline is missing here, and prompt the user to document it. Whenever in doubt, and unable to find the answer, ask the user. **Be efficient**, and **avoid** spending too much time sorting through code.
- Do not change existing features unless the user tells you to.
- Be very careful when changing API definitions, database tables, or defined data structures/models. The user should always be aware when these are changed.
- If the user asks to to complete a task with an anti-pattern, hack, or otherwise non-best practice, then respectfully inform them of a better way and ask if you may implement it.
- If you notice a security issue, alert the user.

### Safety

Some of these are enforced technologically, but be certain to follow these rules to prevent catastrophic damage to the code and development environment.

- **NEVER** run git write operation (other than commit) without confirmation from the user. You may use diffs, logs, and other read-only commands.
- **ALWAYS** use built-in tools for interacting with files. If the read tool makes you paginate, and you are unable to specify a larger limit, use terminal commands to get the content.
- Do not execute write queries to the Postgres database, s3 store, or any other data store. You **must not** execute alembic migration scripts, even if you are developing them. Ask the user to do this manually.
- Do not use terminal commands to run scripts without the express approval from the user. This includes scripts that exist in the repo. If you want to run a custom script, explain its functionality to the user and justify why a built-in tool call isn't sufficient.
- Do not run docker stacks or tests, unless asked to by the user. If your current task is to develop tests, you may run the one you're working on (and dependencies). If your test changes data, even within the dev/local database, you should confirm with the user first.
- You may read the logs from docker containers or compose stacks to debug the automated tests or other deployment issues.
- **NEVER, EVER** operate outside the project/repo root. If something needs to be operated on externally, tell the user how to do it, but do not run anything yourself.
- When changing authorization/permission logic, ask the user for permission and justify your reason for changing it. This applies to anything security related, including login, tokens, etc.

### UI Guidelines

The following Tailwind guidelines are **CRITICAL** to avoid messy code:

Tailwind classes should NOT be used outside the components in /ui/src/components.
There may be a few edge cases where custom width, font size, etc are required, but use those as a last resort.
Some existing code does not follow this guideline. 
If you are working on a component that doesn't comply with this guideline, you should update it.

There are styles attached to the standard headings (h1, h2, etc.) and other elements like <small> and so forth. 
See `/ui/src/app/globals.css` for their definitions.
There are also flex utitities such as `VStack` and `HStack`. Use those when possible.

ShadCN/Radix components should be used whenever possible. 
If custom styles need to be applied to a component, create a variant definition inside the component.
If you're creating a new variant for a single component instance, consider whether the variant may be useful in the future.
If it's not, then try to find a way to use what exists/is reusable.

## Project structure:

This is the general project structure. 
Use this as a starting point when looking for files.

Not all directories are documented, so you may have to search for config files such as `tsconfig.json`.

The repository root has docker-compose configurations and other global files.

### API

- `/api`: API code.
- `/api/scripts`: Scripts for database migrations and other tasks.
- `/api/app/config.py`: Application settings, loaded once from environment variables.
- `/api/app/cron`: Background worker tasks.
- `/api/app/db`: Database models, repositories, and utilities.
- `/api/app/exceptions.py`: Domain exceptions raised by the data layer, translated to HTTP responses at the edges.
- `/api/app/gql`: GraphQL queries, mutations, types, and resolvers.
- `/api/app/hooks`: Hooks to be called during application events. These can be called from anywhere.
- `/api/app/res`: API resource files. These include email templates and AI prompts.
- `/api/app/routers`: FastAPI routers. These define the REST endpoints and should stay thin.
- `/api/app/services`: Individual modules/features on the API side. They are classes and can inherit from each other.
- `/api/app/shared`: Shared clients and engines such as Database, Email, S3, etc. to be reused across the application.

### Docs
- `/docs`: Documentation for the project. This uses Sphinx and reStructuredText.

### Tests
- `/tests/api`: API test code (currently just authorization checks).
- `/tests/e2e`: E2E test code

### UI
- `/ui`: UI code. This uses React and Next.js.
- `/ui/public`: Public assets.
- `/ui/src/`: UI source code.
- `/ui/src/app`: Application router for Next.js. Also contains some global files (like CSS).
- `/ui/src/components`: Reusable UI elements. Most are from ShadCN, but some are custom and utilities.
- `/ui/src/features`: Components for entire app feautures. This could be a page or a view. Similar structure to router.
- `/ui/src/lib`: API/utlility functions. Most of these are plain TypeScript.

## Test Commands

For major changes, you should run tests.

Find details in `DEVELOPMENT.md`.

## Other instructions

Use your built in tools if possible, instead of running arbitrary terminal commands.

Read general information in `README.md`.