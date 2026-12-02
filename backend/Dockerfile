# Backend image: Node API (src/index.js) + Python OCR worker (bib_detection/)
FROM node:20-bookworm-slim

# Python + system libs needed by paddlepaddle / opencv
RUN apt-get update && apt-get install -y --no-install-recommends \
        python3 python3-venv python3-pip \
        libgomp1 libglib2.0-0 libgl1 libsm6 libxext6 libxrender1 \
    && rm -rf /var/lib/apt/lists/*

# Python deps in a venv (Debian blocks system-wide pip installs)
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHON_BIN=/opt/venv/bin/python \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Node deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# App code (secrets and local files are excluded by .dockerignore)
COPY src ./src
COPY bib_detection ./bib_detection

# Pre-download PaddleOCR's detection/classifier models at build time so
# containers don't download them on every cold start
RUN cd bib_detection && python -c "import small_image_processing as s, large_image_processing as l; s.BibNumberDetector(); l.BibNumberDetector(); print('OCR models ready')"

# Non-secret defaults; override with `gcloud run deploy --set-env-vars`
ENV NODE_ENV=production \
    PORT=8080 \
    FIREBASE_STORAGE_BUCKET=bib-identification.appspot.com

EXPOSE 8080
CMD ["node", "src/index.js"]
