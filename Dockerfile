FROM golang:1.25-bookworm AS build
WORKDIR /src
ENV GOMAXPROCS=1 GOMEMLIMIT=240MiB GOFLAGS=-p=1 CGO_ENABLED=0
COPY go.mod main.go accounts.go management.go ai.go main_test.go engine.js packs.json ./
COPY web web
RUN go mod tidy && gofmt -w main.go main_test.go && go test ./... && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /app .
FROM debian:bookworm-slim
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=build /app /app
USER 10001:10001
ENV GOMEMLIMIT=160MiB GOMAXPROCS=1
ENTRYPOINT ["/app"]
