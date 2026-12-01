#!/bin/sh
# Runs at container start (official nginx image hook). Reloads Nginx every 6 hours in the
# background so certificates renewed by the certbot service are picked up without downtime.
(while :; do sleep 21600; nginx -s reload; done) &
