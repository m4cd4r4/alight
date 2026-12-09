#!/bin/sh
# Canonical run command for the Alight ChordMini backend on the VPS.
# Bound to localhost only (nginx fronts it with the bearer-token gate) and
# resource-capped so it can't starve the VPS's production services.
set -e
PORT=$(cat /opt/chordmini-recon/.alight_port)

docker rm -f chordmini-alight 2>/dev/null || true
docker run -d --name chordmini-alight --restart unless-stopped \
  -p 127.0.0.1:"$PORT":8080 \
  --memory=4g --memory-swap=4g --cpus=2 \
  -v /opt/chordmini-recon/python_backend/alight_ingest.py:/app/alight_ingest.py:ro \
  -v /opt/chordmini-recon/python_backend/alight_app.py:/app/alight_app.py:ro \
  chordmini-lean:latest
