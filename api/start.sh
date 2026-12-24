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

# Trust the forwarded-for header only from the proxy that sets it, so a
# client cannot spoof its own address and defeat address-based rate limits.
# The default trusts loopback only. A deployment behind a proxy or load
# balancer must set FORWARDED_ALLOW_IPS to that peer's address or network.
exec uvicorn app.main:app --host 0.0.0.0 --port 80 --proxy-headers --forwarded-allow-ips "${FORWARDED_ALLOW_IPS:-127.0.0.1}" --workers "${WORKERS}"
