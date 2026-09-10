extends Control

const DIFFICULTIES := [
	{"id": "simple", "label": "Simple"},
	{"id": "medium", "label": "Moyen"},
	{"id": "hard", "label": "Difficile"},
]

@onready var slots_container: VBoxContainer = $SlotsContainer
@onready var difficulty_popup: PopupPanel = $DifficultyPopup
@onready var difficulty_box: VBoxContainer = $DifficultyPopup/DifficultyBox
@onready var delete_confirm: ConfirmationDialog = $DeleteConfirm

var _pending_slot: int = -1
var _pending_delete_slot: int = -1


func _ready() -> void:
	delete_confirm.confirmed.connect(_on_delete_confirmed)
	_build_difficulty_popup()
	_refresh_slots()


func _refresh_slots() -> void:
	for child in slots_container.get_children():
		child.queue_free()
	for slot in range(1, SaveManager.SLOT_COUNT + 1):
		slots_container.add_child(_build_slot_row(slot))


func _build_slot_row(slot: int) -> HBoxContainer:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)

	var main_button := Button.new()
	main_button.custom_minimum_size = Vector2(340, 56)
	if SaveManager.slot_exists(slot):
		var data := SaveManager.load_slot(slot)
		var completed: Array = data.get("completed_levels", [])
		var difficulty_label := _difficulty_label(data.get("difficulty", "medium"))
		main_button.text = "Emplacement %d — %d niveau(x) — %s" % [slot, completed.size(), difficulty_label]
		main_button.pressed.connect(_on_load_slot.bind(slot))
	else:
		main_button.text = "Emplacement %d — Vide" % slot
		main_button.pressed.connect(_on_new_slot.bind(slot))
	row.add_child(main_button)

	if SaveManager.slot_exists(slot):
		var delete_button := Button.new()
		delete_button.text = "Supprimer"
		delete_button.pressed.connect(_on_delete_slot.bind(slot))
		row.add_child(delete_button)

	return row


func _difficulty_label(id: String) -> String:
	for d in DIFFICULTIES:
		if d.id == id:
			return d.label
	return id


func _on_load_slot(slot: int) -> void:
	GameState.load_slot(slot)
	get_tree().change_scene_to_file("res://scenes/WorldMap.tscn")


func _on_new_slot(slot: int) -> void:
	_pending_slot = slot
	difficulty_popup.popup_centered()


func _build_difficulty_popup() -> void:
	var label := Label.new()
	label.text = "Choisis la difficulté :"
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	difficulty_box.add_child(label)
	for d in DIFFICULTIES:
		var button := Button.new()
		button.text = d.label
		button.custom_minimum_size = Vector2(0, 44)
		button.pressed.connect(_on_difficulty_chosen.bind(d.id))
		difficulty_box.add_child(button)


func _on_difficulty_chosen(difficulty_id: String) -> void:
	difficulty_popup.hide()
	GameState.create_slot(_pending_slot, difficulty_id)
	get_tree().change_scene_to_file("res://scenes/WorldMap.tscn")


func _on_delete_slot(slot: int) -> void:
	_pending_delete_slot = slot
	delete_confirm.popup_centered()


func _on_delete_confirmed() -> void:
	GameState.delete_slot(_pending_delete_slot)
	_refresh_slots()
