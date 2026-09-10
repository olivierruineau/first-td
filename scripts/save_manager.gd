extends Node

const SLOT_COUNT := 3
const SAVE_PATH_FORMAT := "user://save_%d.json"


func get_save_path(slot: int) -> String:
	return SAVE_PATH_FORMAT % slot


func slot_exists(slot: int) -> bool:
	return FileAccess.file_exists(get_save_path(slot))


func default_data(difficulty: String = "medium") -> Dictionary:
	return {
		"difficulty": difficulty,
		"diamonds": 0,
		"completed_levels": [],
		"tower_upgrades": {},
		"unlocked_elements": [],
	}


func load_slot(slot: int) -> Dictionary:
	if not slot_exists(slot):
		return {}
	var file := FileAccess.open(get_save_path(slot), FileAccess.READ)
	var text := file.get_as_text()
	file.close()
	var parsed = JSON.parse_string(text)
	if typeof(parsed) != TYPE_DICTIONARY:
		return {}
	return parsed


func save_slot(slot: int, data: Dictionary) -> void:
	var file := FileAccess.open(get_save_path(slot), FileAccess.WRITE)
	file.store_string(JSON.stringify(data, "\t"))
	file.close()


func delete_slot(slot: int) -> void:
	if slot_exists(slot):
		DirAccess.remove_absolute(get_save_path(slot))
