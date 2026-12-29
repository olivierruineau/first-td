extends Node2D
class_name Level

@export var level_id: int = 1
@export var initial_lives: int = 20
@export var initial_gold: int = 100
@export var tower_cost: int = 20
@export var tower_evolve_cost: int = 30
@export var tower_evolve_cost_2: int = 55
@export var tower_damage: float = 5.0
@export var tower_range: float = 100.0
@export var tower_fire_rate: float = 1.0
@export var projectile_speed: float = 300.0

## Bonus de dégâts par niveau d'amélioration permanente (achetée en diamants, §6.2).
const TOWER_UPGRADE_DAMAGE_BONUS := 0.15

const ELEMENT_IDS := ["ice", "fire", "electric"]

## Chaque entrée : {"count", "interval", "delay", "hp", "speed", "gold", "lives_cost",
## "type": "standard"|"fast",
## "boss": {"hp", "speed", "gold", "lives_cost", "diamonds", "delay_after"}}
## "type" est optionnel (défaut "standard") ; "boss" est optionnel et fait apparaître
## un mini-boss une fois la vague spawnée (§7).
@export var waves: Array[Dictionary] = []

## Alternative à `waves` écrit à la main : si `waves` est vide et que ce
## dictionnaire ne l'est pas, la table de vagues est générée par
## WaveTable.generate() à partir de ces quelques paramètres (§ factorisation
## création de niveau — cf. scripts/wave_table.gd pour les clés reconnues).
## Pratique pour un nouveau niveau ; les niveaux 1-5 gardent leur `waves`
## écrit à la main, déjà équilibré.
@export var wave_generator_params: Dictionary = {}

@onready var enemy_path: Path2D = $Level/EnemyPath
@onready var background_sprite: Sprite2D = $Background
@onready var tower_spots: Node2D = $TowerSpots
@onready var towers_container: Node2D = $Towers
@onready var enemies_container: Node2D = $Enemies
@onready var projectiles_container: Node2D = $Projectiles

@onready var hud: Control = $UI/HUD

@onready var gold_label: Label = $UI/HUD/TopBar/GoldLabel
@onready var lives_label: Label = $UI/HUD/TopBar/LivesLabel
@onready var wave_label: Label = $UI/HUD/TopBar/WaveLabel
@onready var next_wave_button: Button = $UI/HUD/NextWaveButton

@onready var tower_popup: PopupPanel = $UI/HUD/TowerPopup
@onready var tower_cost_label: Label = $UI/HUD/TowerPopup/Box/TowerCostLabel
@onready var tower_confirm_button: Button = $UI/HUD/TowerPopup/Box/ConfirmButton
@onready var tower_cancel_button: Button = $UI/HUD/TowerPopup/Box/CancelButton

@onready var tower_menu_popup: PopupPanel = $UI/HUD/TowerMenuPopup
@onready var tower_menu_box: VBoxContainer = $UI/HUD/TowerMenuPopup/Box

@onready var end_screen: Control = $UI/HUD/EndScreen
@onready var end_label: Label = $UI/HUD/EndScreen/EndLabel
@onready var retry_button: Button = $UI/HUD/EndScreen/RetryButton
@onready var map_button: Button = $UI/HUD/EndScreen/MapButton

var enemy_scene: PackedScene = preload("res://scenes/Enemy.tscn")
var tower_scene: PackedScene = preload("res://scenes/Tower.tscn")
const PATH_TILE_TEXTURE: Texture2D = preload("res://assets/sprites/path/path_tile.png")

## Décors procéduraux (§ décor de niveau) : piochés au hasard (seed = level_id,
## donc stable d'une partie à l'autre) en évitant le chemin et les spots de
## tours. Les arbres sont volontairement plus fréquents que les ruines.
## Pool par défaut, utilisé par tout niveau qui ne définit pas `decor_texture_paths`
## (cf. Level1.tscn pour l'ambiance "bois / sous-bois" du monde 1).
const DEFAULT_DECOR_TEXTURES: Array[Texture2D] = [
	preload("res://assets/sprites/decor/tree_a.png"),
	preload("res://assets/sprites/decor/tree_b.png"),
	preload("res://assets/sprites/decor/tree_c.png"),
	preload("res://assets/sprites/decor/tree_a.png"),
	preload("res://assets/sprites/decor/tree_b.png"),
	preload("res://assets/sprites/decor/tree_c.png"),
	preload("res://assets/sprites/decor/rock_a.png"),
	preload("res://assets/sprites/decor/rock_b.png"),
	preload("res://assets/sprites/decor/rock_c.png"),
	preload("res://assets/sprites/decor/ruin_a.png"),
	preload("res://assets/sprites/decor/ruin_b.png"),
]

## Optionnel : liste de chemins de textures pour remplacer `DEFAULT_DECOR_TEXTURES`
## sur ce niveau précis (ambiance dédiée). Vide = pool par défaut.
@export var decor_texture_paths: Array[String] = []
const DECOR_ATTEMPTS := 60
const DECOR_MAX_COUNT := 20
const DECOR_PATH_CLEARANCE := 40.0
const DECOR_SPOT_CLEARANCE := 46.0
const DECOR_MIN_SPACING := 50.0
const DECOR_SCALE_RANGE := Vector2(0.28, 0.42)

var decor_textures: Array[Texture2D] = []

var gold: int = 0
var lives: int = 0
var current_wave_index: int = -1
var enemies_alive: int = 0
var waves_finished_spawning: bool = false
var level_ended: bool = false
var _pending_spot: TowerSpot = null
var _is_waiting_for_next_wave: bool = false
var _menu_tower: Tower = null
var _wave_gap_token: int = 0
var debug_immortal: bool = false

const DEBUG_GOLD_GRANT := 100
const DEBUG_DIAMONDS_GRANT := 50
const DEBUG_SPEEDS := [1.0, 2.0, 4.0]

signal _wave_gap_done


func _ready() -> void:
	gold = initial_gold
	lives = initial_lives

	if waves.is_empty() and not wave_generator_params.is_empty():
		waves = WaveTable.generate(wave_generator_params, level_id)

	tower_confirm_button.pressed.connect(_on_tower_confirm)
	tower_cancel_button.pressed.connect(_on_tower_cancel)
	retry_button.pressed.connect(_on_retry)
	map_button.pressed.connect(_on_return_to_map)
	next_wave_button.pressed.connect(_on_next_wave_pressed)
	tower_menu_popup.popup_hide.connect(_on_tower_menu_closed)

	for spot in tower_spots.get_children():
		spot.tapped.connect(_on_spot_tapped)

	decor_textures = DEFAULT_DECOR_TEXTURES
	if not decor_texture_paths.is_empty():
		decor_textures = []
		for path in decor_texture_paths:
			decor_textures.append(load(path))

	end_screen.visible = false
	_draw_enemy_path()
	_scatter_decor()
	_build_debug_panel()
	_update_hud()
	_update_next_wave_button()
	_start_waves()


## Panneau de debug (§ debug) : accélérer/ralentir le temps, immortalité,
## ajout d'or/diamants. Construit entièrement en code pour ne pas dupliquer
## de nœuds dans les 5 scènes de niveau.
func _build_debug_panel() -> void:
	var debug_button := Button.new()
	debug_button.text = "Debug"
	debug_button.anchor_left = 1.0
	debug_button.anchor_right = 1.0
	debug_button.offset_left = -86.0
	debug_button.offset_top = 12.0
	debug_button.offset_right = -16.0
	debug_button.offset_bottom = 44.0
	debug_button.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	hud.add_child(debug_button)

	var popup := PopupPanel.new()
	popup.size = Vector2i(280, 280)
	hud.add_child(popup)
	debug_button.pressed.connect(popup.popup_centered)

	var box := VBoxContainer.new()
	box.offset_left = 16.0
	box.offset_top = 16.0
	box.offset_right = 264.0
	box.offset_bottom = 264.0
	box.add_theme_constant_override("separation", 10)
	popup.add_child(box)

	var title := Label.new()
	title.text = "Debug"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)

	var speed_label := Label.new()
	speed_label.text = "Vitesse du jeu"
	box.add_child(speed_label)

	var speed_row := HBoxContainer.new()
	speed_row.add_theme_constant_override("separation", 8)
	box.add_child(speed_row)
	for s in DEBUG_SPEEDS:
		var speed_button := Button.new()
		speed_button.text = "x%d" % int(s)
		speed_button.custom_minimum_size = Vector2(0, 36)
		speed_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		speed_button.pressed.connect(_on_debug_speed.bind(s))
		speed_row.add_child(speed_button)

	var immortal_button := CheckButton.new()
	immortal_button.text = "Immortel (vies infinies)"
	immortal_button.button_pressed = debug_immortal
	immortal_button.toggled.connect(_on_debug_immortal_toggled)
	box.add_child(immortal_button)

	var gold_button := Button.new()
	gold_button.text = "+%d or" % DEBUG_GOLD_GRANT
	gold_button.custom_minimum_size = Vector2(0, 36)
	gold_button.pressed.connect(_on_debug_add_gold)
	box.add_child(gold_button)

	var diamonds_button := Button.new()
	diamonds_button.text = "+%d diamants" % DEBUG_DIAMONDS_GRANT
	diamonds_button.custom_minimum_size = Vector2(0, 36)
	diamonds_button.pressed.connect(_on_debug_add_diamonds)
	box.add_child(diamonds_button)

	var close_button := Button.new()
	close_button.text = "Fermer"
	close_button.custom_minimum_size = Vector2(0, 36)
	close_button.pressed.connect(popup.hide)
	box.add_child(close_button)


func _on_debug_speed(speed: float) -> void:
	Engine.time_scale = speed


func _on_debug_immortal_toggled(enabled: bool) -> void:
	debug_immortal = enabled


func _on_debug_add_gold() -> void:
	gold += DEBUG_GOLD_GRANT
	_update_hud()


func _on_debug_add_diamonds() -> void:
	GameState.add_diamonds(DEBUG_DIAMONDS_GRANT)


func _draw_enemy_path() -> void:
	var points := enemy_path.curve.get_baked_points()
	if points.is_empty():
		return

	var line := Line2D.new()
	line.points = points
	line.width = 28.0
	line.default_color = Color(1, 1, 1, 0.95)
	line.texture = PATH_TILE_TEXTURE
	line.texture_mode = Line2D.LINE_TEXTURE_TILE
	line.joint_mode = Line2D.LINE_JOINT_ROUND
	line.begin_cap_mode = Line2D.LINE_CAP_ROUND
	line.end_cap_mode = Line2D.LINE_CAP_ROUND
	line.z_index = -1
	enemy_path.add_child(line)

	_add_spawn_marker(points[0])
	_add_goal_marker(points[points.size() - 1])


func _circle_points(center: Vector2, radius: float, segments: int = 32) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for i in segments:
		var angle := TAU * i / float(segments)
		pts.append(center + Vector2(cos(angle), sin(angle)) * radius)
	return pts


## Anneau vert creux : là où les ennemis apparaissent.
func _add_spawn_marker(local_pos: Vector2) -> void:
	var color := Color(0.35, 0.9, 0.45, 0.95)
	var ring := Line2D.new()
	var pts := _circle_points(local_pos, 18.0)
	pts.append(pts[0])
	ring.points = pts
	ring.width = 4.0
	ring.default_color = color
	ring.z_index = -1
	enemy_path.add_child(ring)
	_add_marker_label(local_pos, "Départ", color)


## Disque rouge plein : là où les ennemis arrivent et coûtent des vies.
func _add_goal_marker(local_pos: Vector2) -> void:
	var color := Color(0.95, 0.3, 0.25, 0.95)
	var disc := Polygon2D.new()
	disc.polygon = _circle_points(local_pos, 14.0)
	disc.color = Color(color.r, color.g, color.b, 0.35)
	disc.z_index = -1
	enemy_path.add_child(disc)

	var ring := Line2D.new()
	var pts := _circle_points(local_pos, 18.0)
	pts.append(pts[0])
	ring.points = pts
	ring.width = 4.0
	ring.default_color = color
	ring.z_index = -1
	enemy_path.add_child(ring)
	_add_marker_label(local_pos, "Arrivée", color)


func _add_marker_label(local_pos: Vector2, text: String, color: Color) -> void:
	var label := Label.new()
	label.text = text
	label.add_theme_color_override("font_color", color)
	label.add_theme_font_size_override("font_size", 16)
	label.position = local_pos + Vector2(-40, -46)
	label.size = Vector2(80, 20)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	label.z_index = -1
	enemy_path.add_child(label)


## Parsème des décors (arbres/rochers/ruines) sur le fond, en évitant le
## chemin et les spots de tours — seed = level_id pour un placement stable
## d'une partie à l'autre plutôt qu'aléatoire à chaque lancement.
func _scatter_decor() -> void:
	var path_points := enemy_path.curve.get_baked_points()
	if path_points.is_empty():
		return

	var spot_positions: Array[Vector2] = []
	for spot in tower_spots.get_children():
		spot_positions.append(spot.position)

	var area_size: Vector2 = background_sprite.region_rect.size
	var area_center: Vector2 = background_sprite.position
	var half := area_size * 0.5

	var rng := RandomNumberGenerator.new()
	rng.seed = level_id

	var decor_container := Node2D.new()
	decor_container.name = "Decor"
	decor_container.z_index = -5
	add_child(decor_container)

	var placed: Array[Vector2] = []
	for _i in DECOR_ATTEMPTS:
		if placed.size() >= DECOR_MAX_COUNT:
			break
		var candidate := area_center + Vector2(
			rng.randf_range(-half.x, half.x),
			rng.randf_range(-half.y, half.y)
		)
		if _distance_to_polyline(candidate, path_points) < DECOR_PATH_CLEARANCE:
			continue
		if spot_positions.any(func(p): return candidate.distance_to(p) < DECOR_SPOT_CLEARANCE):
			continue
		if placed.any(func(p): return candidate.distance_to(p) < DECOR_MIN_SPACING):
			continue

		var sprite := Sprite2D.new()
		sprite.texture = decor_textures[rng.randi_range(0, decor_textures.size() - 1)]
		var scale_factor: float = rng.randf_range(DECOR_SCALE_RANGE.x, DECOR_SCALE_RANGE.y)
		sprite.scale = Vector2(scale_factor, scale_factor)
		sprite.flip_h = rng.randf() < 0.5
		sprite.position = candidate
		decor_container.add_child(sprite)
		placed.append(candidate)


func _distance_to_polyline(point: Vector2, points: PackedVector2Array) -> float:
	var best := INF
	for i in points.size() - 1:
		var d := _distance_to_segment(point, points[i], points[i + 1])
		best = minf(best, d)
	return best


func _distance_to_segment(point: Vector2, a: Vector2, b: Vector2) -> float:
	var ab := b - a
	var len_sq := ab.length_squared()
	if len_sq == 0.0:
		return point.distance_to(a)
	var t: float = clamp((point - a).dot(ab) / len_sq, 0.0, 1.0)
	return point.distance_to(a + ab * t)


func _update_hud() -> void:
	gold_label.text = "Or : %d" % gold
	lives_label.text = "Vies : %d" % lives
	var total_waves := waves.size()
	var shown_wave: int = clamp(current_wave_index + 1, 0, total_waves)
	wave_label.text = "Vague : %d/%d" % [shown_wave, total_waves]


func _on_spot_tapped(spot: TowerSpot) -> void:
	if level_ended:
		return
	if spot.built:
		_menu_tower = spot.tower
		_menu_tower.set_range_visible(true)
		_open_tower_menu(spot.tower)
		tower_menu_popup.popup_centered()
		return
	_pending_spot = spot
	tower_cost_label.text = "Poser une tour (%d or)" % tower_cost
	tower_confirm_button.disabled = gold < tower_cost
	tower_popup.popup_centered()


func _open_tower_menu(tower: Tower) -> void:
	for child in tower_menu_box.get_children():
		child.queue_free()

	var status := Label.new()
	status.text = tower.get_status_text()
	status.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tower_menu_box.add_child(status)

	if tower.can_evolve():
		var cost := _evolve_cost_for(tower.evolution_level)
		var evolve_button := Button.new()
		evolve_button.text = "Évoluer (%d or)" % cost
		evolve_button.custom_minimum_size = Vector2(0, 40)
		evolve_button.disabled = gold < cost
		evolve_button.pressed.connect(_on_evolve_tower.bind(tower))
		tower_menu_box.add_child(evolve_button)
	elif tower.element == "":
		var unlocked_elements: Array = ELEMENT_IDS.filter(func(id): return GameState.is_element_unlocked(id))
		if unlocked_elements.is_empty():
			var info := Label.new()
			info.text = "Aucun élément débloqué.\nVa les débloquer avec des diamants\ndepuis la carte du monde."
			info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			info.autowrap_mode = TextServer.AUTOWRAP_WORD
			tower_menu_box.add_child(info)
		else:
			for id in unlocked_elements:
				var elem_button := Button.new()
				elem_button.text = "Choisir %s" % Tower._element_label(id)
				elem_button.custom_minimum_size = Vector2(0, 40)
				elem_button.pressed.connect(_on_choose_element.bind(tower, id))
				tower_menu_box.add_child(elem_button)

	var close_button := Button.new()
	close_button.text = "Fermer"
	close_button.custom_minimum_size = Vector2(0, 40)
	close_button.pressed.connect(tower_menu_popup.hide)
	tower_menu_box.add_child(close_button)


func _on_choose_element(tower: Tower, element_id: String) -> void:
	if not GameState.is_element_unlocked(element_id):
		return
	tower.set_element(element_id)
	_open_tower_menu(tower)

	tower_menu_popup.popup_centered()


func _evolve_cost_for(evolution_level: int) -> int:
	return tower_evolve_cost if evolution_level == 0 else tower_evolve_cost_2


func _on_evolve_tower(tower: Tower) -> void:
	if not tower.can_evolve():
		return
	var cost := _evolve_cost_for(tower.evolution_level)
	if gold < cost:
		return
	gold -= cost
	tower.evolve()
	_update_hud()
	_open_tower_menu(tower)


func _on_tower_menu_closed() -> void:
	if is_instance_valid(_menu_tower):
		_menu_tower.set_range_visible(false)
	_menu_tower = null


func _on_tower_cancel() -> void:
	tower_popup.hide()
	_pending_spot = null


func _on_tower_confirm() -> void:
	tower_popup.hide()
	if _pending_spot == null or gold < tower_cost:
		_pending_spot = null
		return
	gold -= tower_cost
	var tower: Tower = tower_scene.instantiate()
	towers_container.add_child(tower)
	tower.global_position = _pending_spot.global_position
	var upgrade_level: int = GameState.get_tower_upgrade_level("simple")
	var effective_damage: float = tower_damage * (1.0 + TOWER_UPGRADE_DAMAGE_BONUS * upgrade_level)
	tower.setup(effective_damage, tower_range, tower_fire_rate, projectile_speed, projectiles_container)
	_pending_spot.mark_built(tower)
	_pending_spot = null
	_update_hud()
	_flash_tower_range(tower)


func _flash_tower_range(tower: Tower) -> void:
	tower.set_range_visible(true)
	await get_tree().create_timer(2.0).timeout
	if is_instance_valid(tower) and tower != _menu_tower:
		tower.set_range_visible(false)


func _start_waves() -> void:
	for i in waves.size():
		current_wave_index = i
		_update_hud()
		var wave: Dictionary = waves[i]
		await _wait_or_skip(wave.get("delay", 1.0))
		for _n in range(wave.get("count", 1)):
			_spawn_enemy(wave)
			await get_tree().create_timer(wave.get("interval", 1.0)).timeout
		if wave.has("boss"):
			var boss: Dictionary = wave["boss"]
			await get_tree().create_timer(boss.get("delay_after", 1.0)).timeout
			_spawn_boss(boss)
	waves_finished_spawning = true
	_update_next_wave_button()
	_check_victory()


## Attend `delay` secondes, ou moins si le joueur clique sur "Vague suivante"
## alors que le plateau est vide (§ bouton vague suivante).
## `_wave_gap_token` évite qu'un minuteur d'une attente déjà sautée ne vienne
## résoudre par erreur l'attente suivante (elles partagent le même signal).
func _wait_or_skip(delay: float) -> void:
	_wave_gap_token += 1
	var token := _wave_gap_token
	_is_waiting_for_next_wave = true
	_update_next_wave_button()
	var timer := get_tree().create_timer(delay)
	timer.timeout.connect(_on_wave_gap_timeout.bind(token))
	await _wave_gap_done
	_is_waiting_for_next_wave = false
	_update_next_wave_button()


func _on_wave_gap_timeout(token: int) -> void:
	if token == _wave_gap_token:
		_wave_gap_done.emit()


func _on_next_wave_pressed() -> void:
	if not _is_waiting_for_next_wave or enemies_alive > 0:
		return
	_wave_gap_token += 1
	_wave_gap_done.emit()


func _update_next_wave_button() -> void:
	next_wave_button.visible = _is_waiting_for_next_wave and enemies_alive <= 0 and not level_ended


func _spawn_enemy(wave: Dictionary) -> void:
	var enemy: Enemy = enemy_scene.instantiate()
	enemies_container.add_child(enemy)
	var hp: float = wave.get("hp", 10.0) * GameState.get_difficulty_hp_multiplier()
	enemy.setup(enemy_path, hp, wave.get("speed", 80.0), wave.get("gold", 5), wave.get("lives_cost", 1), 0, false, wave.get("type", "standard"))
	enemy.died.connect(_on_enemy_died)
	enemy.reached_end.connect(_on_enemy_reached_end)
	enemies_alive += 1


func _spawn_boss(boss: Dictionary) -> void:
	var enemy: Enemy = enemy_scene.instantiate()
	enemies_container.add_child(enemy)
	var hp: float = boss.get("hp", 80.0) * GameState.get_difficulty_hp_multiplier()
	enemy.setup(enemy_path, hp, boss.get("speed", 60.0), boss.get("gold", 10), boss.get("lives_cost", 2), boss.get("diamonds", 10), true)
	enemy.died.connect(_on_enemy_died)
	enemy.reached_end.connect(_on_enemy_reached_end)
	enemies_alive += 1


func _on_enemy_died(enemy: Enemy) -> void:
	if level_ended:
		return
	enemies_alive -= 1
	gold += enemy.gold_reward
	if enemy.diamond_reward > 0:
		GameState.add_diamonds(enemy.diamond_reward)
	_update_hud()
	_update_next_wave_button()
	_check_victory()


func _on_enemy_reached_end(enemy: Enemy) -> void:
	if level_ended:
		return
	enemies_alive -= 1
	if not debug_immortal:
		lives -= enemy.lives_cost
	_update_hud()
	_update_next_wave_button()
	if lives <= 0:
		_end_level(false)
	else:
		_check_victory()


func _check_victory() -> void:
	if level_ended:
		return
	if waves_finished_spawning and enemies_alive <= 0:
		_end_level(true)


func _end_level(victory: bool) -> void:
	level_ended = true
	_update_next_wave_button()
	if victory:
		end_label.text = "Victoire !"
		GameState.complete_level(level_id)
		Sfx.play("victory")
	else:
		end_label.text = "Défaite..."
		Sfx.play("defeat")
	end_screen.visible = true


func _on_retry() -> void:
	get_tree().reload_current_scene()


func _on_return_to_map() -> void:
	Engine.time_scale = 1.0
	get_tree().change_scene_to_file("res://scenes/WorldMap.tscn")
