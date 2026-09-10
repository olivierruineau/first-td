extends Control

const TOWER_TYPES := [
	{"id": "simple", "label": "Tour simple", "max_level": 5, "base_cost": 15},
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


func _on_upgrade(type_id: String, cost: int) -> void:
	if not GameState.spend_diamonds(cost):
		return
	GameState.set_tower_upgrade_level(type_id, GameState.get_tower_upgrade_level(type_id) + 1)
	_refresh()


func _on_back() -> void:
	get_tree().change_scene_to_file("res://scenes/WorldMap.tscn")
