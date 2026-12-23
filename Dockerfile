FROM node:22-alpine AS compilar
WORKDIR /app
ENV NG_CLI_ANALYTICS=false
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY --from=compilar /app/dist ./dist
COPY compartido ./compartido
COPY servidor ./servidor
USER node
EXPOSE 4321
CMD ["node", "servidor/servidor.js"]
