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


func setup(p_path: Path2D, p_max_hp: float, p_speed: float, p_gold_reward: int, p_lives_cost: int = 1, p_diamond_reward: int = 0, p_is_boss: bool = false) -> void:
	path = p_path
	max_hp = p_max_hp
	hp = p_max_hp
	speed = p_speed
	gold_reward = p_gold_reward
	lives_cost = p_lives_cost
	diamond_reward = p_diamond_reward
	is_boss = p_is_boss
	progress = 0.0
	global_position = path.to_global(path.curve.sample_baked(0.0))
	if is_boss:
		# Mini-boss visuellement distinct (§7) : plus gros et de couleur différente.
		modulate = Color(0.6, 0.1, 0.8, 1)
		scale = Vector2(1.8, 1.8)


func _physics_process(delta: float) -> void:
	if path == null:
		return
	progress += speed * delta
	var length := path.curve.get_baked_length()
	if progress >= length:
		reached_end.emit(self)
		queue_free()
		return
	global_position = path.to_global(path.curve.sample_baked(progress))


func take_damage(amount: float) -> void:
	hp -= amount
	if hp <= 0.0:
		died.emit(self)
		queue_free()
