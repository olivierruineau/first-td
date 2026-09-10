extends Area2D
class_name Projectile

var target: Enemy
var speed: float = 300.0
var damage: float = 5.0
var element: String = ""
var element_params: Dictionary = {}


func setup(p_target: Enemy, p_speed: float, p_damage: float, p_element: String = "", p_element_params: Dictionary = {}) -> void:
	target = p_target
	speed = p_speed
	damage = p_damage
	element = p_element
	element_params = p_element_params


func _physics_process(delta: float) -> void:
	if target == null or not is_instance_valid(target):
		queue_free()
		return
	var to_target: Vector2 = target.global_position - global_position
	var distance := to_target.length()
	var step := speed * delta
	if distance <= step:
		_impact()
		queue_free()
		return
	global_position += to_target.normalized() * step


func _impact() -> void:
	target.take_damage(damage)
	match element:
		"ice":
			target.apply_slow(element_params.get("multiplier", 0.5), element_params.get("duration", 1.5))
		"fire":
			target.apply_dot(element_params.get("dps", 4.0), element_params.get("duration", 3.0))
