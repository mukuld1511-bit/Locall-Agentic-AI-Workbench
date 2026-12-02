#!/usr/bin/env bash
# ==============================================================================
# Sovereign Industrial AI Workbench - Electron Desktop Launcher
# Wrapper pointing to master unified start script
# ==============================================================================
set -e
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec "$PROJECT_ROOT/start_workbench.sh" "$@"
