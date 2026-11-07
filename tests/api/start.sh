export PYTHONPATH=/app/api

python api/scripts/seed.py
python api/scripts/seed_test.py

pytest tests/api/tests