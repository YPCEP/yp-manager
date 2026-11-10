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

# TODO: --forwarded-allow-ips "*" trusts the X-Forwarded-For header from any
# peer. The API is only reachable through the nginx proxy in docker-compose,
# but if the API port is ever published directly an attacker could spoof their
# client IP and bypass the rate limiter. Restrict this to the proxy address.
exec uvicorn app.main:app --host 0.0.0.0 --port 80 --proxy-headers --forwarded-allow-ips "*" --workers "${WORKERS}"
