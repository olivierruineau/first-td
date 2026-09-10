extends Area2D
class_name LevelNode

signal tapped(level_id)

@export var level_id: int = 1

var locked: bool = true

@onready var color_rect: ColorRect = $ColorRect
@onready var number_label: Label = $Label


func _ready() -> void:
	input_event.connect(_on_input_event)
	number_label.text = str(level_id)
	_refresh(false)


func set_state(p_locked: bool, completed: bool) -> void:
	locked = p_locked
	_refresh(completed)


func _refresh(completed: bool) -> void:
	if locked:
		color_rect.color = Color(0.4, 0.4, 0.4, 1)
	elif completed:
		color_rect.color = Color(0.2, 0.7, 0.3, 1)
	else:
		color_rect.color = Color(0.9, 0.7, 0.1, 1)


func _on_input_event(_viewport: Node, event: InputEvent, _shape_idx: int) -> void:
	if locked:
		return
	var is_click: bool = event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT
	var is_touch: bool = event is InputEventScreenTouch and event.pressed
	if is_click or is_touch:
		tapped.emit(level_id)
