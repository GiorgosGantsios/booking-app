# syntax=docker/dockerfile:1

# Frontend: build the CRA bundle, then serve it from nginx.
FROM node:22-alpine AS build

WORKDIR /build

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# create-react-app inlines REACT_APP_* at build time. The default points at the
# /api path that nginx (below) reverse-proxies to the backend, so the bundle
# carries no hostname and the same image works in any environment.
ARG REACT_APP_API_BASE_URL=/api
ENV REACT_APP_API_BASE_URL=$REACT_APP_API_BASE_URL

# CRA treats warnings as errors when CI is set, which some hosts set for us.
ENV CI=false
RUN npm run build


FROM nginx:1.27-alpine AS runtime

COPY --from=build /build/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/security-headers.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
