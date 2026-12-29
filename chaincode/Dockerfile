FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
RUN CGO_ENABLED=0 go build -o /chaincode .

FROM alpine:3
COPY --from=build /chaincode /chaincode
USER nobody
ENTRYPOINT ["/chaincode"]
