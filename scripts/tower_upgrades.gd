extends Control

const TOWER_TYPES := [
	{"id": "simple", "label": "Tour simple", "max_level": 5, "base_cost": 15},
]

const ELEMENT_UNLOCKS := [
	{"id": "ice", "label": "Spécialisation Glace", "cost": 40},
	{"id": "fire", "label": "Spécialisation Feu", "cost": 40},
	{"id": "electric", "label": "Spécialisation Électricité", "cost": 40},
]

@onready var diamonds_label: Label = $VBox/DiamondsLabel
@onready var rows_container: VBoxContainer = $VBox/Rows
@onready var back_button: Button = $VBox/BackButton


func _ready() -> void:
	back_button.pressed.connect(_on_back)
	_refresh()


func _refresh() -> void:
	diamonds_label.text = "Diamants : %d" % GameState.get_diamonds()
	for child in rows_container.get_children():
		child.queue_free()
	for t in TOWER_TYPES:
		rows_container.add_child(_build_row(t))

	var separator := HSeparator.new()
	rows_container.add_child(separator)

	for e in ELEMENT_UNLOCKS:
		rows_container.add_child(_build_element_row(e))


func _build_row(t: Dictionary) -> HBoxContainer:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)

	var level: int = GameState.get_tower_upgrade_level(t.id)
	var label := Label.new()
	label.custom_minimum_size = Vector2(260, 0)
	label.text = "%s — Niveau %d/%d" % [t.label, level, t.max_level]
	row.add_child(label)

	var button := Button.new()
	button.custom_minimum_size = Vector2(200, 0)
	if level >= t.max_level:
		button.text = "Niveau maximum"
		button.disabled = true
	else:
		var cost: int = t.base_cost * (level + 1)
		button.text = "Améliorer (%d diamants)" % cost
		button.disabled = GameState.get_diamonds() < cost
		button.pressed.connect(_on_upgrade.bind(t.id, cost))
	row.add_child(button)

	return row


func _build_element_row(e: Dictionary) -> HBoxContainer:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)

	var label := Label.new()
	label.custom_minimum_size = Vector2(260, 0)
	label.text = e.label
	row.add_child(label)

	var button := Button.new()
	button.custom_minimum_size = Vector2(200, 0)
	if GameState.is_element_unlocked(e.id):
		button.text = "Débloqué"
		button.disabled = true
	else:
		button.text = "Débloquer (%d diamants)" % e.cost
		button.disabled = GameState.get_diamonds() < e.cost
		button.pressed.connect(_on_unlock_element.bind(e.id, e.cost))
	row.add_child(button)

	return row


func _on_unlock_element(element_id: String, cost: int) -> void:
	if not GameState.spend_diamonds(cost):
		return
	GameState.unlock_element(element_id)
	_refresh()


func _on_upgrade(type_id: String, cost: int) -> void:
	if not GameState.spend_diamonds(cost):
		return
	GameState.set_tower_upgrade_level(type_id, GameState.get_tower_upgrade_level(type_id) + 1)
	_refresh()


func _on_back() -> void:
	get_tree().change_scene_to_file("res://scenes/WorldMap.tscn")
