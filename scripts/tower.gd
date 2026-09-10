extends Node2D
class_name Tower

var damage: float = 5.0
var range_radius: float = 100.0
var fire_rate: float = 1.0
var projectile_speed: float = 300.0
var projectile_parent: Node2D
var evolution_level: int = 0
var element: String = ""

## Nombre de paliers d'évolution "standard" (payés en or, un par un sur la
## carte) avant de pouvoir choisir une spécialisation élémentaire (débloquée
## globalement avec des diamants, cf. TowerUpgrades).
const MAX_STANDARD_EVOLUTION := 2

const EVOLVE_DAMAGE_MULT := 1.5
const EVOLVE_RANGE_MULT := 1.2
const EVOLVE_FIRE_RATE_MULT := 1.3

## Une tour élémentaire perd un peu de dégâts "directs" : c'est compensé par
## son effet (ralentissement, dégâts continus, éclats — cf. ELEMENT_PARAMS).
const ELEMENT_DAMAGE_MULT := 0.85

var _enemies_in_range: Array = []
var _cooldown: float = 0.0
var _show_range: bool = false

var projectile_scene: PackedScene = preload("res://scenes/Projectile.tscn")

@onready var range_area: Area2D = $Range


func _ready() -> void:
	range_area.area_entered.connect(_on_area_entered)
	range_area.area_exited.connect(_on_area_exited)


func setup(p_damage: float, p_range: float, p_fire_rate: float, p_projectile_speed: float, p_projectile_parent: Node2D) -> void:
	damage = p_damage
	fire_rate = p_fire_rate
	projectile_speed = p_projectile_speed
	projectile_parent = p_projectile_parent
	_set_range(p_range)


func _set_range(p_range: float) -> void:
	range_radius = p_range
	var shape := range_area.get_node("CollisionShape2D") as CollisionShape2D
	if shape.shape is CircleShape2D:
		(shape.shape as CircleShape2D).radius = p_range
	queue_redraw()


func set_range_visible(p_visible: bool) -> void:
	_show_range = p_visible
	queue_redraw()


## Design distinct par palier (§ design tours) : chaque niveau standard ajoute
## un contour supplémentaire autour du corps carré ; une tour élémentaire garde
## la silhouette du niveau max mais se recolore entièrement selon son élément.
const LEVEL_COLORS := {
	0: Color(0.1, 0.3, 0.9, 1),
	1: Color(0.25, 0.55, 0.95, 1),
	2: Color(0.85, 0.87, 0.95, 1),
}
const LEVEL_BODY_HALF_SIZES := {
	0: 12.0,
	1: 14.0,
	2: 16.0,
}

const ELEMENT_COLORS := {
	"ice": Color(0.4, 0.8, 1.0, 1),
	"fire": Color(1.0, 0.4, 0.15, 1),
	"electric": Color(1.0, 0.9, 0.2, 1),
}

## Paramètres passés au projectile pour l'effet de chaque élément (§6.1).
const ELEMENT_PARAMS := {
	"ice": {"multiplier": 0.5, "duration": 1.5},
	"fire": {"dps": 4.0, "duration": 3.0},
	"electric": {"radius": 70.0, "splash_ratio": 0.5},
}


func _draw() -> void:
	_draw_body()
	if _show_range:
		draw_circle(Vector2.ZERO, range_radius, Color(1, 1, 1, 0.08))
		draw_arc(Vector2.ZERO, range_radius, 0.0, TAU, 48, Color(1, 1, 1, 0.7), 2.0)


func _draw_body() -> void:
	var half: float = LEVEL_BODY_HALF_SIZES.get(evolution_level, 12.0)
	var body_color: Color = ELEMENT_COLORS.get(element, LEVEL_COLORS.get(evolution_level, Color.WHITE))
	if element != "":
		draw_circle(Vector2.ZERO, half * 1.9, Color(body_color.r, body_color.g, body_color.b, 0.2))
	draw_rect(Rect2(Vector2(-half, -half), Vector2(half, half) * 2.0), body_color)
	if evolution_level >= 1:
		var diamond := PackedVector2Array([
			Vector2(0, -half * 1.35), Vector2(half * 1.35, 0),
			Vector2(0, half * 1.35), Vector2(-half * 1.35, 0), Vector2(0, -half * 1.35),
		])
		draw_polyline(diamond, Color(1, 1, 1, 0.85), 2.0)
	if evolution_level >= 2:
		draw_arc(Vector2.ZERO, half * 1.7, 0.0, TAU, 32, Color(1, 1, 1, 0.9), 2.0)


func set_element(p_element: String) -> void:
	if evolution_level < MAX_STANDARD_EVOLUTION or element != "":
		return
	element = p_element
	damage *= ELEMENT_DAMAGE_MULT
	queue_redraw()


func can_evolve() -> bool:
	return evolution_level < MAX_STANDARD_EVOLUTION


func evolve() -> void:
	if not can_evolve():
		return
	evolution_level += 1
	damage *= EVOLVE_DAMAGE_MULT
	fire_rate *= EVOLVE_FIRE_RATE_MULT
	_set_range(range_radius * EVOLVE_RANGE_MULT)


func get_status_text() -> String:
	if element != "":
		return "Tour élémentaire — %s" % _element_label(element)
	match evolution_level:
		0:
			return "Tour simple"
		1:
			return "Tour évoluée (niveau 1/%d)" % MAX_STANDARD_EVOLUTION
		_:
			return "Tour évoluée (niveau %d/%d)" % [evolution_level, MAX_STANDARD_EVOLUTION]


static func _element_label(id: String) -> String:
	match id:
		"ice":
			return "Glace"
		"fire":
			return "Feu"
		"electric":
			return "Électricité"
		_:
			return id


func _on_area_entered(area: Area2D) -> void:
	if area is Enemy:
		_enemies_in_range.append(area)


func _on_area_exited(area: Area2D) -> void:
	_enemies_in_range.erase(area)


func _physics_process(delta: float) -> void:
	_enemies_in_range = _enemies_in_range.filter(func(e): return is_instance_valid(e))
	_cooldown -= delta
	if _cooldown <= 0.0:
		var target := _pick_target()
		if target:
			_fire(target)
			_cooldown = 1.0 / fire_rate


func _pick_target() -> Enemy:
	if element == "ice":
		return _pick_fastest_target()
	return _pick_most_advanced_target()


func _pick_most_advanced_target() -> Enemy:
	var best: Enemy = null
	var best_progress := -1.0
	for e in _enemies_in_range:
		if e.progress > best_progress:
			best_progress = e.progress
			best = e
	return best


## Tour de glace : vise l'ennemi le plus rapide en ce moment (vitesse
## effective, ralentissement déjà appliqué compris) ; à égalité, le plus
## avancé sur le chemin.
func _pick_fastest_target() -> Enemy:
	var best: Enemy = null
	var best_speed := -1.0
	var best_progress := -1.0
	for e in _enemies_in_range:
		var effective_speed: float = e.speed * e.slow_multiplier
		if effective_speed > best_speed or (effective_speed == best_speed and e.progress > best_progress):
			best_speed = effective_speed
			best_progress = e.progress
			best = e
	return best


func _fire(target: Enemy) -> void:
	var proj: Projectile = projectile_scene.instantiate()
	projectile_parent.add_child(proj)
	proj.global_position = global_position
	proj.setup(target, projectile_speed, damage, element, ELEMENT_PARAMS.get(element, {}))
	Sfx.play("shoot")
