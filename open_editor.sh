#!/usr/bin/env bash
# Ouvre ce projet dans l'éditeur Godot (installé via flatpak).
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
flatpak run org.godotengine.Godot --path "$DIR" -e
