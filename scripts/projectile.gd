extends Area2D
class_name Projectile

var target: Enemy
var speed: float = 300.0
var damage: float = 5.0


func setup(p_target: Enemy, p_speed: float, p_damage: float) -> void:
	target = p_target
	speed = p_speed
	damage = p_damage


func _physics_process(delta: float) -> void:
	if target == null or not is_instance_valid(target):
		queue_free()
		return
	var to_target: Vector2 = target.global_position - global_position
	var distance := to_target.length()
	var step := speed * delta
	if distance <= step:
		target.take_damage(damage)
		queue_free()
		return
	global_position += to_target.normalized() * step
