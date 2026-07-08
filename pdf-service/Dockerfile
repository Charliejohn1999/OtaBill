FROM python:3.12-slim

# Dépendances système WeasyPrint (Pango / Cairo / GDK-PixBuf / FFI)
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    libcairo2 \
    libgdk-pixbuf-2.0-0 \
    libffi8 \
    libharfbuzz0b \
    fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Tous les modules Python : une liste énumérée avait déjà oublié un fichier
# (qr_section.py), ce qui crashait le service au démarrage.
COPY *.py ./
COPY templates ./templates

EXPOSE 8000

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
