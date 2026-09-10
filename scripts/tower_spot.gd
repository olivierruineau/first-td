extends Area2D
class_name TowerSpot

signal tapped(spot)

var built: bool = false
var tower: Tower = null

@onready var visual: ColorRect = $ColorRect


func _ready() -> void:
	input_event.connect(_on_input_event)


func _on_input_event(_viewport: Node, event: InputEvent, _shape_idx: int) -> void:
	var is_click: bool = event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT
	var is_touch: bool = event is InputEventScreenTouch and event.pressed
	if is_click or is_touch:
		tapped.emit(self)


func mark_built(p_tower: Tower) -> void:
	built = true
	tower = p_tower
	visual.color = Color(1, 1, 1, 0.15)
