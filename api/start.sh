export PYTHONPATH=/app

if [ "$SEED_DB" == "true" ]
then
  python scripts/seed.py
fi

if [ "$SEED_DB_TEST" == "true" ]
then
  python scripts/seed_test.py
fi

python -u app/cron_worker.py &  # Needs unbuffered for some reason
exec uvicorn app.main:app --host 0.0.0.0 --port 80 --proxy-headers --forwarded-allow-ips "*" --workers "${WORKERS}"
