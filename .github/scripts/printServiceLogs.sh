#!/usr/bin/env bash
# Prints what the Postgres and Valkey containers logged, which the setup action's docker run redirects never capture, and the runner's load
for service in postgres valkey; do
  echo "::group::$service logs"
  docker logs "$service" 2>&1 || true
  echo '::endgroup::'
done

echo '::group::Runner load'
uptime
free -m
grep . /proc/pressure/* 2> /dev/null || true
echo '::endgroup::'
