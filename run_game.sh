#!/usr/bin/env bash
# Lance le jeu (pas l'éditeur) — utile pour tester sans ouvrir Godot.
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
flatpak run org.godotengine.Godot --path "$DIR"
