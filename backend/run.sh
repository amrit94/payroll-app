#!/bin/bash
set -e

# Resolve current script directory
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"

VENV_DIR="$HOME/.virtualenvs/prmenv"
if [ ! -d "$VENV_DIR" ]; then
    echo "Setting up Python virtual environment..."
    mkdir -p "$HOME/.virtualenvs"
    /usr/bin/python3.12 -m venv "$VENV_DIR"
fi

echo "Activating virtual environment..."
source "$VENV_DIR/bin/activate"

echo "Installing requirements..."
pip install --upgrade pip
pip install -r "$DIR/requirements.txt"

echo "Starting FastAPI backend server..."
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# kill -9 $(lsof -t -i:8000)