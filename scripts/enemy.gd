extends Area2D
class_name Enemy

signal died(enemy)
signal reached_end(enemy)

var path: Path2D
var progress: float = 0.0
var max_hp: float = 10.0
var hp: float = 10.0
var speed: float = 80.0
var gold_reward: int = 5
var lives_cost: int = 1
var diamond_reward: int = 0
var is_boss: bool = false
var enemy_type: String = "standard"

var slow_multiplier: float = 1.0
var slow_time_remaining: float = 0.0

var dot_dps: float = 0.0
var dot_time_remaining: float = 0.0


func setup(p_path: Path2D, p_max_hp: float, p_speed: float, p_gold_reward: int, p_lives_cost: int = 1, p_diamond_reward: int = 0, p_is_boss: bool = false, p_enemy_type: String = "standard") -> void:
	path = p_path
	max_hp = p_max_hp
	hp = p_max_hp
	speed = p_speed
	gold_reward = p_gold_reward
	lives_cost = p_lives_cost
	diamond_reward = p_diamond_reward
	is_boss = p_is_boss
	enemy_type = p_enemy_type
	progress = 0.0
	global_position = path.to_global(path.curve.sample_baked(0.0))
	if is_boss:
		# Mini-boss visuellement distinct (§7) : plus gros et de couleur différente.
		modulate = Color(0.6, 0.1, 0.8, 1)
		scale = Vector2(1.8, 1.8)
	elif enemy_type == "fast":
		# Second type du bestiaire (§7) : plus rapide, moins résistant, teinte distincte.
		modulate = Color(1.0, 0.85, 0.2, 1)
		scale = Vector2(0.8, 0.8)


func _physics_process(delta: float) -> void:
	if path == null:
		return
	if slow_time_remaining > 0.0:
		slow_time_remaining -= delta
		if slow_time_remaining <= 0.0:
			slow_multiplier = 1.0
	if dot_time_remaining > 0.0:
		dot_time_remaining -= delta
		take_damage(dot_dps * delta)
		if hp <= 0.0:
			return
		if dot_time_remaining <= 0.0:
			dot_dps = 0.0
	progress += speed * slow_multiplier * delta
	var length := path.curve.get_baked_length()
	if progress >= length:
		reached_end.emit(self)
		queue_free()
		return
	global_position = path.to_global(path.curve.sample_baked(progress))


func apply_slow(multiplier: float, duration: float) -> void:
	slow_multiplier = multiplier
	slow_time_remaining = duration


func apply_dot(dps: float, duration: float) -> void:
	dot_dps = dps
	dot_time_remaining = duration


func take_damage(amount: float) -> void:
	hp -= amount
	if hp <= 0.0:
		died.emit(self)
		queue_free()
