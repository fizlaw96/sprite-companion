FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
RUN mkdir data && chown node:node data
USER node
ENV HOST=0.0.0.0 PORT=3000 DATA_FILE=/app/data/brain.json
EXPOSE 3000
CMD ["node", "src/server.js"]
