FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit

FROM dependencies AS build
ENV NG_CLI_ANALYTICS=false NG_BUILD_MAX_WORKERS=2
COPY . .
RUN npm run build

FROM nginx:1.30.9-alpine
COPY --chmod=0644 nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist/semanticshelf/browser /usr/share/nginx/html
RUN chmod -R a+rX /usr/share/nginx/html
USER 101:101
EXPOSE 3000
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
