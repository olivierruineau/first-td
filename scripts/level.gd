extends Node2D
class_name Level

@export var level_id: int = 1
@export var initial_lives: int = 20
@export var initial_gold: int = 100
@export var tower_cost: int = 20
@export var tower_evolve_cost: int = 30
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

@onready var enemy_path: Path2D = $Level/EnemyPath
@onready var tower_spots: Node2D = $TowerSpots
@onready var towers_container: Node2D = $Towers
@onready var enemies_container: Node2D = $Enemies
@onready var projectiles_container: Node2D = $Projectiles

@onready var gold_label: Label = $UI/HUD/TopBar/GoldLabel
@onready var lives_label: Label = $UI/HUD/TopBar/LivesLabel
@onready var wave_label: Label = $UI/HUD/TopBar/WaveLabel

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

var gold: int = 0
var lives: int = 0
var current_wave_index: int = -1
var enemies_alive: int = 0
var waves_finished_spawning: bool = false
var level_ended: bool = false
var _pending_spot: TowerSpot = null


func _ready() -> void:
	gold = initial_gold
	lives = initial_lives

	tower_confirm_button.pressed.connect(_on_tower_confirm)
	tower_cancel_button.pressed.connect(_on_tower_cancel)
	retry_button.pressed.connect(_on_retry)
	map_button.pressed.connect(_on_return_to_map)

	for spot in tower_spots.get_children():
		spot.tapped.connect(_on_spot_tapped)

	end_screen.visible = false
	_update_hud()
	_start_waves()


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
		_open_tower_menu(spot.tower)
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

	if not tower.evolved:
		var evolve_button := Button.new()
		evolve_button.text = "Évoluer (%d or)" % tower_evolve_cost
		evolve_button.custom_minimum_size = Vector2(0, 40)
		evolve_button.disabled = gold < tower_evolve_cost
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


func _on_evolve_tower(tower: Tower) -> void:
	if tower.evolved or gold < tower_evolve_cost:
		return
	gold -= tower_evolve_cost
	tower.evolve()
	_update_hud()
	_open_tower_menu(tower)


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


func _start_waves() -> void:
	for i in waves.size():
		current_wave_index = i
		_update_hud()
		var wave: Dictionary = waves[i]
		await get_tree().create_timer(wave.get("delay", 1.0)).timeout
		for _n in range(wave.get("count", 1)):
			_spawn_enemy(wave)
			await get_tree().create_timer(wave.get("interval", 1.0)).timeout
		if wave.has("boss"):
			var boss: Dictionary = wave["boss"]
			await get_tree().create_timer(boss.get("delay_after", 1.0)).timeout
			_spawn_boss(boss)
	waves_finished_spawning = true
	_check_victory()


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
	_check_victory()


func _on_enemy_reached_end(enemy: Enemy) -> void:
	if level_ended:
		return
	enemies_alive -= 1
	lives -= enemy.lives_cost
	_update_hud()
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
	get_tree().change_scene_to_file("res://scenes/WorldMap.tscn")
