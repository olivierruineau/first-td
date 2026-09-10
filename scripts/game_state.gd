extends Node

const DIFFICULTY_HP_MULTIPLIERS := {
	"simple": 0.75,
	"medium": 1.0,
	"hard": 1.5,
}

signal data_changed

var active_slot: int = -1
var data: Dictionary = {}


func has_active_slot() -> bool:
	return active_slot != -1


func create_slot(slot: int, difficulty: String) -> void:
	active_slot = slot
	data = SaveManager.default_data(difficulty)
	_save()


func load_slot(slot: int) -> void:
	active_slot = slot
	data = SaveManager.load_slot(slot)
	data_changed.emit()


func delete_slot(slot: int) -> void:
	SaveManager.delete_slot(slot)
	if active_slot == slot:
		active_slot = -1
		data = {}


func _save() -> void:
	if active_slot != -1:
		SaveManager.save_slot(active_slot, data)
	data_changed.emit()


func get_difficulty() -> String:
	return data.get("difficulty", "medium")


func set_difficulty(difficulty: String) -> void:
	data["difficulty"] = difficulty
	_save()


func get_difficulty_hp_multiplier() -> float:
	return DIFFICULTY_HP_MULTIPLIERS.get(get_difficulty(), 1.0)


func get_diamonds() -> int:
	return data.get("diamonds", 0)


func add_diamonds(amount: int) -> void:
	data["diamonds"] = get_diamonds() + amount
	_save()


func spend_diamonds(amount: int) -> bool:
	if get_diamonds() < amount:
		return false
	data["diamonds"] = get_diamonds() - amount
	_save()
	return true


func get_completed_levels() -> Array:
	return data.get("completed_levels", [])


func complete_level(level_id: int) -> void:
	var levels: Array = get_completed_levels()
	if level_id not in levels:
		levels.append(level_id)
	data["completed_levels"] = levels
	_save()


func is_level_unlocked(level_id: int) -> bool:
	if level_id <= 1:
		return true
	return (level_id - 1) in get_completed_levels()


func get_tower_upgrade_level(tower_type: String) -> int:
	return data.get("tower_upgrades", {}).get(tower_type, 0)


func set_tower_upgrade_level(tower_type: String, level: int) -> void:
	var upgrades: Dictionary = data.get("tower_upgrades", {})
	upgrades[tower_type] = level
	data["tower_upgrades"] = upgrades
	_save()


func is_element_unlocked(element: String) -> bool:
	return element in data.get("unlocked_elements", [])


func unlock_element(element: String) -> void:
	var unlocked: Array = data.get("unlocked_elements", [])
	if element not in unlocked:
		unlocked.append(element)
	data["unlocked_elements"] = unlocked
	_save()
