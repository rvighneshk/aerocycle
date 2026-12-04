# AeroCycle — development image (all JS tooling runs inside this container).
FROM node:22-alpine

WORKDIR /app

# Install dependencies first to maximise layer caching.
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Source is normally bind-mounted over /app by docker-compose; copying it here
# keeps the image usable on its own (e.g. `docker run aerocycle-dev npm test`).
COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]
