# Use Node.js as base image
FROM node:18

# Install Python
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files and install Node dependencies
COPY package*.json ./
RUN npm install

# Copy everything from current directory to /app in container
COPY . .

# Ensure Python files are executable
RUN chmod +x *.py
RUN chmod +x bib_detection/*.py
RUN chmod +x utils/*.py

# Environment variables
ENV NODE_ENV=production
ENV PORT=3001

# Expose the port
EXPOSE 3001

# Start the application
CMD ["npm", "start"]