# syntax=docker/dockerfile:1
# Imagen del frontend para producción. La arma GitHub (workflow "Imagen Docker") al llegar algo a main;
# el servidor solo la descarga. También se puede armar a mano: docker build -t pccoca-frontend .

# ─── 1. Dependencias ───
FROM node:22-alpine AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts: las librerías no corren scripts propios al instalarse (el build no los necesita).
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts

# ─── 2. Compilar (versión standalone) ───
FROM node:22-alpine AS compilar
WORKDIR /app
COPY --from=dependencias /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 \
	STANDALONE=1
RUN npm run build

# ─── 3. Imagen final: solo lo necesario, con un usuario sin permisos de administrador ───
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
	NEXT_TELEMETRY_DISABLED=1 \
	PORT=3000 \
	HOSTNAME=0.0.0.0
RUN addgroup -S pccoca && adduser -S -G pccoca pccoca
COPY --from=compilar --chown=pccoca:pccoca /app/public ./public
COPY --from=compilar --chown=pccoca:pccoca /app/.next/standalone ./
COPY --from=compilar --chown=pccoca:pccoca /app/.next/static ./.next/static
USER pccoca
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
	CMD wget -qO- http://127.0.0.1:3000/login/empleado > /dev/null || exit 1
CMD ["node", "server.js"]
