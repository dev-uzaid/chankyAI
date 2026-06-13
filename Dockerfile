# ==========================================
# STAGE 1: Build the React/Vite Frontend
# ==========================================
FROM node:20-alpine AS frontend-builder
WORKDIR /app

# Copy package configs and install dependencies
COPY package*.json ./
RUN npm ci

# Copy frontend codebase
COPY . .

# Run production compilation (creates ./dist directory)
ENV VITE_BASE44_APP_ID=696b2e650733af80dcc58a0e
RUN npm run build

# ==========================================
# STAGE 2: Host the Node/Express Backend
# ==========================================
FROM node:20-alpine AS runner
WORKDIR /app

# Create upload directories
RUN mkdir -p backend/uploads

# Install backend dependencies
COPY backend/package*.json ./backend/
RUN cd backend && npm install --omit=dev

# Copy backend codebase
COPY backend/ ./backend/

# Copy built frontend assets from builder stage
COPY --from=frontend-builder /app/dist ./dist

# Set production context
ENV NODE_ENV=production
ENV PORT=5000

# Expose server port
EXPOSE 5000

# Start server directly
CMD ["node", "backend/server.js"]
