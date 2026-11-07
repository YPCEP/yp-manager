# Setup variables.
ifeq ($(OS), Windows_NT)
    EXPORT_CMD = set
    COPY_CMD = echo n | copy /-y >NUL
    MKDIR = cmd /c if not exist $(1) mkdir $(1)
else
    EXPORT_CMD = export
    COPY_CMD = cp -n
    MKDIR = mkdir -p $(1)
endif

help:
	@echo Read DEVELOPMENT.md for instructions.

# Check Dependencies.
.SILENT:
checkdeps:
	@echo Checking Python...
	python --version || (echo ERROR: Python is not installed. Please install Python. && exit 1)
	echo Checking pip...
	pip --version || (echo ERROR: pip is not installed. Please install pip. && exit 1)
	echo Checking Node.js...
	node --version || (echo ERROR: Node.js is not installed. Please install Node.js. && exit 1)
	echo Checking npm...
	npm --version || (echo ERROR: npm is not installed. Please install npm. && exit 1)
	echo Checking Docker...
	docker --version || (echo ERROR: Docker is not installed. Please install Docker. && exit 1)

# Setup project.
setup: checkdeps
	@echo Installing dependencies...
	pip install -r api/requirements.txt -r api/requirements.dev.txt -r tests/api/requirements.txt -r docs/requirements.txt
	cd ui && npm install
	cd tests/e2e && npm install

	@echo Creating .env...
	$(COPY_CMD) example.dev.env .env

	@echo Installing hooks...
	pre-commit install

	make codegen

# Database.
database:
	@echo Initializing database...
	docker rm -f ypmanager-db
	docker run --name ypmanager-db -e POSTGRES_PASSWORD=devdbpassword --mount source=ypmanager-dbdata,target=/var/lib/postgresql -p 5000:5432 -d pgvector/pgvector:pg18

# S3.
s3:
	@echo Initializing s3...
	$(call MKDIR,dev_data/s3)
	$(call MKDIR,dev_data/s3/manager-storage)
	docker rm -f ypmanager-s3
	docker run -p 7070:7070 -p 7071:7071 --name ypmanager-s3 -v ./dev_data/s3:/data -e ROOT_ACCESS_KEY=devs3user -e ROOT_SECRET_KEY=devs3password -d versity/versitygw --webui :7071 posix /data

# Seed database.
seed:
	@echo Seeding database...
	$(EXPORT_CMD) PYTHONPATH=$(CURDIR)/api && cd api/scripts && python seed.py

# Tests.
test:
	@echo Running tests...
	docker compose -f docker-compose.tests.yaml -p ypcep-manager --profile api-test up --renew-anon-volumes -d --build
	docker compose -f docker-compose.tests.yaml -p ypcep-manager --profile e2e-test up --renew-anon-volumes -d --build


# Code formatting.
format:
	isort api docs tests/api --extend-skip alembic --profile black --trailing-comma --use-parentheses
	black api docs tests/api --extend-exclude alembic
	npm run format --prefix ui
	npm run format --prefix tests/e2e

# Lint.
lint:
	ruff check api docs tests/api

# GQL code generation.
codegen:
	@echo Running codegen...
	python api/codegen.py
	npm run codegen --prefix ui
