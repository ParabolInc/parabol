#!/usr/bin/env bash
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
