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
	return _normalize_ints(parsed)


## JSON.parse_string() renvoie tous les nombres en float (ex: 1 -> 1.0), ce qui
## casse les comparaisons `in` sur completed_levels (1 in [1.0] est faux).
## On reconvertit ici les champs qui doivent rester des int.
func _normalize_ints(data: Dictionary) -> Dictionary:
	var completed: Array = data.get("completed_levels", [])
	data["completed_levels"] = completed.map(func(id): return int(id))
	var upgrades: Dictionary = data.get("tower_upgrades", {})
	for key in upgrades.keys():
		upgrades[key] = int(upgrades[key])
	data["tower_upgrades"] = upgrades
	if data.has("diamonds"):
		data["diamonds"] = int(data["diamonds"])
	return data


func save_slot(slot: int, data: Dictionary) -> void:
	var file := FileAccess.open(get_save_path(slot), FileAccess.WRITE)
	file.store_string(JSON.stringify(data, "\t"))
	file.close()


func delete_slot(slot: int) -> void:
	if slot_exists(slot):
		DirAccess.remove_absolute(get_save_path(slot))
