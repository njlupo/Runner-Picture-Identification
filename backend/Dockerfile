# Use Node.js as base image
FROM node:18

# Install Python and required system dependencies
RUN apt-get update && apt-get install -y \
    python3-full \
    python3-pip \
    python3-venv \
    libgl1-mesa-glx \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgomp1 \
    ffmpeg \
    libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

# Create and activate virtual environment
ENV VIRTUAL_ENV=/opt/venv
RUN python3 -m venv $VIRTUAL_ENV
ENV PATH="$VIRTUAL_ENV/bin:$PATH"

# Install Python packages in the virtual environment
RUN pip3 install --upgrade pip && \
    pip3 install --no-cache-dir \
    paddlepaddle \
    "paddleocr>=2.0.0" \
    opencv-python-headless \
    numpy \
    "Pillow>=9.0.0" \
    scipy \
    scikit-image \
    shapely \
    pyclipper \
    imgaug

WORKDIR /app

# Copy package files and install Node dependencies
COPY package*.json ./
RUN npm ci

# Copy everything from current directory to /app in container
COPY . .

# Ensure Python files are executable
RUN chmod +x *.py || true
RUN chmod +x bib_detection/*.py || true
RUN chmod +x utils/*.py || true

# Create temp directory for bib detection
RUN mkdir -p /tmp/bib_detection \
    && chmod -R 777 /tmp/bib_detection

# Environment variables
ENV NODE_ENV=production
ENV PYTHONUNBUFFERED=1
ENV PYTHONPATH="/app/bib_detection:$PYTHONPATH"

# Let Cloud Run set the PORT
EXPOSE 8080

# Start the application
CMD ["npm", "start"]