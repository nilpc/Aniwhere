FROM postgres:17-alpine
RUN apk add --no-cache restic && addgroup -g 1000 snapshot && adduser -D -H -u 1000 -G snapshot snapshot
COPY snapshot.sh verify.sh /
USER 1000:1000
ENTRYPOINT ["sh","/snapshot.sh"]
