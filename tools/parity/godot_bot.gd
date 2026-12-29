# Autoload injected into a throwaway copy of godot-final by run-godot.sh.
# Same strategy as tests/support/bot.js: keep both in step.
extends Node

const MAX_FRAMES := 60 * 900

var kills := 0
var leaks := 0
var frame := 0
var first_spawn := -1
var _dead := {}
var double_deaths := 0
var _level: Level

func _ready() -> void:
	_run.call_deferred()

func _arg(name: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with(name + "="):
			return a.substr(name.length() + 1)
	return ""

func _run() -> void:
	var config: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(_arg("runs")))
	var level := int(_arg("level"))
	var results := {}
	for diff in config.difficulties:
		for name in config.strategies:
			results["%d/%s/%s" % [level, diff, name]] = await _play(level, diff, config.strategies[name])
	FileAccess.open(_arg("out"), FileAccess.WRITE).store_string(JSON.stringify(results))
	get_tree().quit()

func _on_enemy(enemy: Node) -> void:
	if first_spawn < 0:
		first_spawn = frame
	enemy.died.connect(func(e):
		# The level ignores what happens after its end, so the count does too.
		if _level.level_ended:
			return
		kills += 1
		if _dead.has(e.get_instance_id()):
			double_deaths += 1
		_dead[e.get_instance_id()] = true)
	enemy.reached_end.connect(func(_e): leaks += int(not _level.level_ended))

func _coverage(lv: Level, spot: Node2D) -> float:
	var curve: Curve2D = lv.enemy_path.curve
	var d := 0.0
	var total := 0.0
	while d < curve.get_baked_length():
		if curve.sample_baked(d).distance_to(spot.position) <= lv.tower_range + 0.5:
			total += 4.0
		d += 4.0
	return total

func _act(lv: Level, spots: Array, strategy: Dictionary) -> void:
	var built := spots.filter(func(s): return s.built)
	var free := spots.filter(func(s): return not s.built)
	var wants_build: bool = not free.is_empty() and built.size() < strategy.get("maxTowers", 99)
	if wants_build and lv.gold >= lv.tower_cost:
		lv._pending_spot = free[0]
		lv._on_tower_confirm()
		return
	if wants_build or not strategy.get("evolve", true):
		return
	var elements: Array = strategy.get("elements", [])
	if not elements.is_empty():
		for i in built.size():
			built[i].tower.set_element(elements[i % elements.size()])
	for s in built:
		if s.tower.can_evolve():
			lv._on_evolve_tower(s.tower)
			return

func _play(level: int, diff: String, strategy: Dictionary) -> Dictionary:
	GameState.create_slot(level, diff)
	GameState.data["tower_upgrades"] = {"simple": int(strategy.get("upgrade", 0))}
	GameState.data["unlocked_elements"] = strategy.get("elements", []).duplicate()
	get_tree().change_scene_to_file("res://scenes/Level%d.tscn" % level)
	await get_tree().process_frame
	await get_tree().process_frame
	var lv: Level = get_tree().current_scene
	kills = 0
	leaks = 0
	frame = 0
	first_spawn = -1
	_dead = {}
	double_deaths = 0
	_level = lv
	lv.enemies_container.child_entered_tree.connect(_on_enemy)

	var spots: Array = lv.tower_spots.get_children()
	var ranked := []
	for i in spots.size():
		ranked.append([-_coverage(lv, spots[i]), i])
	ranked.sort()
	spots = ranked.map(func(r): return spots[r[1]])

	var waves := []
	var wave := -1
	# Acting on physics_frame means the previous frame, timers included, is over.
	await get_tree().physics_frame
	while not lv.level_ended and frame < MAX_FRAMES:
		_act(lv, spots, strategy)
		if lv.enemies_alive == 0 and strategy.get("skip", false):
			lv._on_next_wave_pressed()
		await get_tree().physics_frame
		if lv.current_wave_index != wave:
			wave = lv.current_wave_index
			waves.append([0 if first_spawn < 0 else frame - first_spawn, lv.gold, lv.lives])
		frame += 1

	var towers := spots.filter(func(s): return s.built)
	return {
		"win": lv.lives > 0, "lives": lv.lives, "gold": lv.gold, "wave": lv.current_wave_index + 1,
		"towers": towers.size(), "maxed": towers.filter(func(s): return not s.tower.can_evolve()).size(),
		"kills": kills, "leaks": leaks, "diamonds": GameState.get_diamonds(),
		"duration": frame - first_spawn, "waves": waves, "doubleDeaths": double_deaths,
		"pathLength": lv.enemy_path.curve.get_baked_length(),
	}
