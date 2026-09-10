extends Node2D

const DIFFICULTIES := [
	{"id": "simple", "label": "Simple"},
	{"id": "medium", "label": "Moyen"},
	{"id": "hard", "label": "Difficile"},
]

# Toutes les entrées pointent vers Level1.tscn pour l'instant : le contenu
# spécifique des niveaux 2 à 5 sera ajouté en Phase 6.
const LEVEL_SCENES := {
	1: "res://scenes/Level1.tscn",
	2: "res://scenes/Level1.tscn",
	3: "res://scenes/Level1.tscn",
	4: "res://scenes/Level1.tscn",
	5: "res://scenes/Level1.tscn",
}

@onready var level_nodes_container: Node2D = $LevelNodes
@onready var difficulty_box: HBoxContainer = $UI/HUD/DifficultyBar
@onready var menu_button: Button = $UI/HUD/MenuButton
@onready var upgrades_button: Button = $UI/HUD/UpgradesButton


func _ready() -> void:
	menu_button.pressed.connect(_on_menu_pressed)
	upgrades_button.pressed.connect(_on_upgrades_pressed)
	for node in level_nodes_container.get_children():
		node.tapped.connect(_on_level_tapped)
	_build_difficulty_buttons()
	_refresh_levels()


func _build_difficulty_buttons() -> void:
	for d in DIFFICULTIES:
		var b := Button.new()
		b.text = d.label
		b.toggle_mode = true
		b.custom_minimum_size = Vector2(100, 40)
		b.pressed.connect(_on_difficulty_pressed.bind(d.id))
		difficulty_box.add_child(b)
	_refresh_difficulty_buttons()


func _refresh_difficulty_buttons() -> void:
	var current := GameState.get_difficulty()
	for i in DIFFICULTIES.size():
		var b: Button = difficulty_box.get_child(i)
		b.button_pressed = (DIFFICULTIES[i].id == current)


func _on_difficulty_pressed(difficulty_id: String) -> void:
	GameState.set_difficulty(difficulty_id)
	_refresh_difficulty_buttons()


func _refresh_levels() -> void:
	var completed: Array = GameState.get_completed_levels()
	for node in level_nodes_container.get_children():
		var lid: int = node.level_id
		var locked := not GameState.is_level_unlocked(lid)
		node.set_state(locked, lid in completed)


func _on_level_tapped(level_id: int) -> void:
	var path: String = LEVEL_SCENES.get(level_id, "res://scenes/Level1.tscn")
	get_tree().change_scene_to_file(path)


func _on_menu_pressed() -> void:
	get_tree().change_scene_to_file("res://scenes/MainMenu.tscn")


func _on_upgrades_pressed() -> void:
	get_tree().change_scene_to_file("res://scenes/TowerUpgrades.tscn")
