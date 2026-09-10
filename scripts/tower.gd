extends Node2D
class_name Tower

var damage: float = 5.0
var range_radius: float = 100.0
var fire_rate: float = 1.0
var projectile_speed: float = 300.0
var projectile_parent: Node2D
var evolved: bool = false
var element: String = ""

const EVOLVE_DAMAGE_MULT := 1.5
const EVOLVE_RANGE_MULT := 1.2
const EVOLVE_FIRE_RATE_MULT := 1.3

var _enemies_in_range: Array = []
var _cooldown: float = 0.0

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


func set_element(p_element: String) -> void:
	if not evolved or element != "":
		return
	element = p_element
	modulate = ELEMENT_COLORS.get(p_element, Color(1, 1, 1, 1))


func evolve() -> void:
	if evolved:
		return
	evolved = true
	damage *= EVOLVE_DAMAGE_MULT
	fire_rate *= EVOLVE_FIRE_RATE_MULT
	_set_range(range_radius * EVOLVE_RANGE_MULT)
	scale = Vector2(1.25, 1.25)


func get_status_text() -> String:
	if not evolved:
		return "Tour simple"
	if element == "":
		return "Tour évoluée"
	return "Tour évoluée — %s" % _element_label(element)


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
	var best: Enemy = null
	var best_progress := -1.0
	for e in _enemies_in_range:
		if e.progress > best_progress:
			best_progress = e.progress
			best = e
	return best


func _fire(target: Enemy) -> void:
	var proj: Projectile = projectile_scene.instantiate()
	projectile_parent.add_child(proj)
	proj.global_position = global_position
	proj.setup(target, projectile_speed, damage, element, ELEMENT_PARAMS.get(element, {}))
	Sfx.play("shoot")
