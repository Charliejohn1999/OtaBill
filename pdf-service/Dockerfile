FROM python:3.14.6-slim-bookworm AS base

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    libcairo2 \
    libgdk-pixbuf-2.0-0 \
    libffi8 \
    libharfbuzz0b \
    fonts-liberation \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 otabill \
    && useradd --system --uid 10001 --gid otabill --home-dir /app --shell /usr/sbin/nologin otabill \
    && mkdir -p /app \
    && chown otabill:otabill /app

WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=otabill:otabill *.py ./
COPY --chown=otabill:otabill templates ./templates

FROM base AS test
RUN pip install --no-cache-dir pytest==8.3.5
COPY --chown=otabill:otabill tests ./tests
USER otabill
CMD ["pytest", "-q"]

FROM base AS runtime
USER otabill
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
